const { PrismaClient } = require('@prisma/client');
const { initiatePayment, initiateDisbursement, validateWebhookSignature } = require('../services/mynita.service');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

const MIN_WITHDRAWAL   = 1000;   // FCFA
const MAX_WITHDRAWAL   = 50000;  // FCFA par transaction
const DAILY_LIMIT      = 100000; // FCFA par jour

const getWallet = async (req, res, next) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.user.id },
      include: {
        transactions: { orderBy: { createdAt: 'desc' }, take: 30 },
      },
    });
    if (!wallet) return res.status(404).json({ success: false, message: 'Wallet non trouvé' });
    res.json({ success: true, data: wallet });
  } catch (err) { next(err); }
};

const requestWithdrawal = async (req, res, next) => {
  try {
    const { amount, phone } = req.body;
    if (!amount || !phone) return res.status(400).json({ success: false, message: 'Montant et téléphone requis' });
    if (amount < MIN_WITHDRAWAL) return res.status(400).json({ success: false, message: `Minimum ${MIN_WITHDRAWAL.toLocaleString()} FCFA` });
    if (amount > MAX_WITHDRAWAL) return res.status(400).json({ success: false, message: `Maximum ${MAX_WITHDRAWAL.toLocaleString()} FCFA par retrait` });

    const wallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
    if (!wallet) return res.status(404).json({ success: false, message: 'Wallet non trouvé' });

    // Plafond journalier
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayWithdrawals = await prisma.walletTransaction.aggregate({
      where: { walletId: wallet.id, type: { in: ['WITHDRAWAL', 'WITHDRAWAL_PENDING'] }, createdAt: { gte: todayStart } },
      _sum: { amount: true },
    });
    const withdrawnToday = Math.abs(todayWithdrawals._sum.amount || 0);
    if (withdrawnToday + amount > DAILY_LIMIT) {
      return res.status(400).json({ success: false, message: `Plafond journalier de ${DAILY_LIMIT.toLocaleString()} FCFA atteint (déjà ${withdrawnToday.toLocaleString()} FCFA aujourd'hui)` });
    }

    const orderId = `WD-${req.user.id.slice(0, 8)}-${Date.now()}`;

    // Contrôle "pas de retrait en cours" + débit atomique dans une même transaction :
    // le débit n'a lieu que si le solde est encore suffisant au moment de l'écriture,
    // ce qui empêche un découvert en cas de doubles requêtes concurrentes.
    let tx;
    try {
      tx = await prisma.$transaction(async (t) => {
        const pendingWithdrawal = await t.walletTransaction.findFirst({
          where: { walletId: wallet.id, type: 'WITHDRAWAL_PENDING' },
        });
        if (pendingWithdrawal) {
          throw Object.assign(new Error('Un retrait est déjà en cours'), { code: 'PENDING_EXISTS' });
        }

        const debited = await t.wallet.updateMany({
          where: { userId: req.user.id, balance: { gte: amount } },
          data: { balance: { decrement: amount } },
        });
        if (debited.count === 0) {
          throw Object.assign(new Error('Solde insuffisant'), { code: 'INSUFFICIENT_BALANCE' });
        }

        return t.walletTransaction.create({
          data: {
            walletId: wallet.id,
            amount: -amount,
            type: 'WITHDRAWAL_PENDING',
            label: `Retrait ${amount.toLocaleString()} FCFA vers ${phone}`,
          },
        });
      });
    } catch (err) {
      if (err.code === 'PENDING_EXISTS') return res.status(409).json({ success: false, message: err.message });
      if (err.code === 'INSUFFICIENT_BALANCE') return res.status(400).json({ success: false, message: err.message });
      throw err;
    }

    // Initier le transfert MyNita
    const result = await initiateDisbursement({
      phone,
      amount,
      orderId,
      description: `Retrait Axon Link Drive - ${req.user.id.slice(0, 8)}`,
    });

    if (!result.success) {
      // Rembourser en cas d'échec
      await prisma.wallet.update({
        where: { userId: req.user.id },
        data: { balance: { increment: amount } },
      });
      await prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { type: 'WITHDRAWAL_FAILED', label: `Retrait échoué: ${result.error}` },
      });
      return res.status(502).json({ success: false, message: result.error || 'Erreur MyNita' });
    }

    // Mettre à jour la transaction avec la référence
    await prisma.walletTransaction.update({
      where: { id: tx.id },
      data: {
        type: process.env.NODE_ENV === 'development' ? 'WITHDRAWAL' : 'WITHDRAWAL_PENDING',
        label: `Retrait ${amount.toLocaleString()} FCFA · Réf: ${result.reference}`,
      },
    });

    res.json({
      success: true,
      message: process.env.NODE_ENV === 'development'
        ? 'Retrait simulé avec succès'
        : 'Retrait initié, vous recevrez l\'argent sous quelques minutes',
      data: { reference: result.reference, amount },
    });
  } catch (err) { next(err); }
};

const withdrawalCallback = async (req, res, next) => {
  try {
    const { reference, status, order_id } = req.body;
    const signature = req.headers['x-mynita-signature'];

    if (process.env.NODE_ENV !== 'development' && !validateWebhookSignature(req.rawBody, signature)) {
      return res.status(401).json({ success: false, message: 'Signature invalide' });
    }

    const tx = await prisma.walletTransaction.findFirst({
      where: { type: 'WITHDRAWAL_PENDING', label: { contains: reference } },
      include: { wallet: true },
    });

    if (!tx) return res.status(404).json({ success: false, message: 'Transaction non trouvée' });

    if (status === 'SUCCESS') {
      await prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { type: 'WITHDRAWAL' },
      });
      sendPush(tx.wallet.userId, '💸 Retrait confirmé !', `${Math.abs(tx.amount).toLocaleString()} FCFA envoyé sur votre Mobile Money`, { type: 'WITHDRAWAL_SUCCESS' });
    } else {
      // Rembourser
      await prisma.wallet.update({
        where: { id: tx.walletId },
        data: { balance: { increment: Math.abs(tx.amount) } },
      });
      await prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { type: 'WITHDRAWAL_FAILED', label: `Retrait échoué · Réf: ${reference}` },
      });
      sendPush(tx.wallet.userId, '❌ Retrait échoué', `${Math.abs(tx.amount).toLocaleString()} FCFA remboursé sur votre wallet`, { type: 'WITHDRAWAL_FAILED' });
    }

    res.json({ success: true });
  } catch (err) { next(err); }
};

const getEarnings = async (req, res, next) => {
  try {
    const wallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
    if (!wallet) return res.status(404).json({ success: false, message: 'Wallet non trouvé' });

    const now = new Date();
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const weekStart = new Date(now); weekStart.setDate(now.getDate() - now.getDay()); weekStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [today, week, month, totalRides] = await Promise.all([
      prisma.walletTransaction.aggregate({
        where: { walletId: wallet.id, type: 'CREDIT', createdAt: { gte: todayStart } },
        _sum: { amount: true }, _count: { id: true },
      }),
      prisma.walletTransaction.aggregate({
        where: { walletId: wallet.id, type: 'CREDIT', createdAt: { gte: weekStart } },
        _sum: { amount: true }, _count: { id: true },
      }),
      prisma.walletTransaction.aggregate({
        where: { walletId: wallet.id, type: 'CREDIT', createdAt: { gte: monthStart } },
        _sum: { amount: true }, _count: { id: true },
      }),
      prisma.walletTransaction.count({ where: { walletId: wallet.id, type: 'CREDIT' } }),
    ]);

    // 7 derniers jours
    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const start = new Date(now); start.setDate(now.getDate() - i); start.setHours(0, 0, 0, 0);
      const end = new Date(start); end.setDate(end.getDate() + 1);
      const day = await prisma.walletTransaction.aggregate({
        where: { walletId: wallet.id, type: 'CREDIT', createdAt: { gte: start, lt: end } },
        _sum: { amount: true },
      });
      daily.push({
        day: start.toLocaleDateString('fr-FR', { weekday: 'short' }),
        amount: day._sum.amount || 0,
      });
    }

    res.json({
      success: true,
      data: {
        balance: wallet.balance,
        totalEarned: wallet.totalEarned,
        today:   { amount: today._sum.amount || 0, rides: today._count.id },
        week:    { amount: week._sum.amount || 0, rides: week._count.id },
        month:   { amount: month._sum.amount || 0, rides: month._count.id },
        totalRides,
        daily,
      },
    });
  } catch (err) { next(err); }
};

/**
 * POST /wallet/topup - Recharger le wallet passager via MyNita
 */
const topupWallet = async (req, res, next) => {
  try {
    const { amount, phone } = req.body;
    if (!amount) return res.status(400).json({ success: false, message: 'Montant requis' });
    if (amount < 100)    return res.status(400).json({ success: false, message: 'Minimum 100 FCFA' });
    if (amount > 100000) return res.status(400).json({ success: false, message: 'Maximum 100 000 FCFA par recharge' });

    const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { phone: true } });
    const payPhone = phone || user?.phone;
    if (!payPhone) return res.status(400).json({ success: false, message: 'Numéro de téléphone requis' });

    const orderId = `TU-${req.user.id.slice(0, 8)}-${Date.now()}`;

    const wallet = await prisma.wallet.upsert({
      where: { userId: req.user.id },
      update: {},
      create: { userId: req.user.id },
    });

    const tx = await prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        amount,
        type: 'TOPUP_PENDING',
        label: `Recharge ${amount.toLocaleString()} FCFA depuis ${payPhone} · Réf: ${orderId}`,
      },
    });

    const result = await initiatePayment({
      phone: payPhone,
      amount,
      orderId,
      description: `Recharge Axon Link Drive #${req.user.id.slice(0, 8)}`,
    });

    if (!result.success) {
      await prisma.walletTransaction.delete({ where: { id: tx.id } });
      return res.status(502).json({ success: false, message: result.error || 'Erreur Mobile Money' });
    }

    await prisma.walletTransaction.update({
      where: { id: tx.id },
      data: { label: `Recharge ${amount.toLocaleString()} FCFA depuis ${payPhone} · Réf: ${result.reference}` },
    });

    // En dev : créditer directement (MyNita simulé renvoie SUCCESS immédiat)
    if (process.env.NODE_ENV === 'development') {
      await prisma.wallet.update({ where: { userId: req.user.id }, data: { balance: { increment: amount } } });
      await prisma.walletTransaction.update({ where: { id: tx.id }, data: { type: 'TOPUP' } });
      return res.json({ success: true, message: `${amount.toLocaleString()} FCFA crédités`, data: { amount, reference: result.reference } });
    }

    res.json({
      success: true,
      message: 'Confirmez la recharge sur votre téléphone Mobile Money',
      data: { orderId, amount, reference: result.reference },
    });
  } catch (err) { next(err); }
};

/**
 * POST /wallet/topup/callback — Confirmation MyNita d'une recharge wallet
 */
const topupCallback = async (req, res, next) => {
  try {
    const { reference, status, order_id } = req.body;
    const signature = req.headers['x-mynita-signature'];

    if (process.env.NODE_ENV !== 'development' && !validateWebhookSignature(req.rawBody, signature)) {
      return res.status(401).json({ success: false, message: 'Signature invalide' });
    }

    const tx = await prisma.walletTransaction.findFirst({
      where: { type: 'TOPUP_PENDING', label: { contains: order_id || reference } },
      include: { wallet: true },
    });
    if (!tx) return res.status(404).json({ success: false, message: 'Transaction non trouvée' });

    if (status === 'SUCCESS') {
      await prisma.wallet.update({ where: { id: tx.walletId }, data: { balance: { increment: tx.amount } } });
      await prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { type: 'TOPUP', label: `Recharge ${tx.amount.toLocaleString()} FCFA · Réf: ${reference}` },
      });
      sendPush(tx.wallet.userId, '💰 Recharge confirmée !', `${tx.amount.toLocaleString()} FCFA crédité sur votre wallet`, { type: 'TOPUP_SUCCESS' });
    } else {
      await prisma.walletTransaction.update({
        where: { id: tx.id },
        data: { type: 'TOPUP_FAILED', label: `Recharge échouée · Réf: ${reference}` },
      });
      sendPush(tx.wallet.userId, '❌ Recharge échouée', 'La recharge n\'a pas abouti. Réessayez.', { type: 'TOPUP_FAILED' });
    }

    res.json({ success: true });
  } catch (err) { next(err); }
};

/**
 * GET /wallet/balance - Solde du wallet (passager ou chauffeur)
 */
const getBalance = async (req, res, next) => {
  try {
    const wallet = await prisma.wallet.findUnique({
      where: { userId: req.user.id },
      include: { transactions: { orderBy: { createdAt: 'desc' }, take: 20 } },
    });
    res.json({ success: true, data: { balance: wallet?.balance || 0, transactions: wallet?.transactions || [] } });
  } catch (err) { next(err); }
};

module.exports = { getWallet, requestWithdrawal, withdrawalCallback, getEarnings, topupWallet, topupCallback, getBalance };
