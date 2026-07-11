const { PrismaClient } = require('@prisma/client');
const { v4: uuidv4 } = require('uuid');
const { initiatePayment, checkPaymentStatus, SUBSCRIPTION_PRICES, validateWebhookSignature } = require('../services/mynita.service');
const { sendPush } = require('../services/push.service');
const { getIO } = require('../socket');

const prisma = new PrismaClient();

/**
 * Vérifier si un chauffeur a un abonnement actif
 */
const hasActiveSubscription = async (driverId) => {
  const sub = await prisma.subscription.findFirst({
    where: { driverId, status: 'ACTIVE', endDate: { gt: new Date() } },
  });
  return !!sub;
};

/**
 * GET /subscriptions/me - Statut abonnement du chauffeur connecté
 */
const getMySubscription = async (req, res, next) => {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { driverId: req.user.id },
      include: { payments: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { createdAt: 'desc' },
    });

    const isActive = subscription?.status === 'ACTIVE' && subscription?.endDate > new Date();
    const daysLeft = isActive
      ? Math.ceil((new Date(subscription.endDate) - new Date()) / (1000 * 60 * 60 * 24))
      : 0;

    res.json({
      success: true,
      data: {
        subscription,
        isActive,
        daysLeft,
        prices: SUBSCRIPTION_PRICES,
      },
    });
  } catch (err) { next(err); }
};

/**
 * POST /subscriptions/initiate - Démarrer un paiement d'abonnement via MyNita
 */
const initiateSubscription = async (req, res, next) => {
  try {
    const { plan, phone } = req.body;
    if (!['WEEKLY', 'MONTHLY'].includes(plan)) {
      return res.status(400).json({ success: false, message: 'Plan invalide. Choisissez WEEKLY ou MONTHLY' });
    }
    if (!phone) {
      return res.status(400).json({ success: false, message: 'Numéro Mobile Money requis' });
    }

    const amount = SUBSCRIPTION_PRICES[plan];
    const orderId = `AXD-SUB-${uuidv4().slice(0, 8).toUpperCase()}`;

    // Créer ou récupérer l'abonnement en cours
    let subscription = await prisma.subscription.findFirst({
      where: { driverId: req.user.id, status: { in: ['PENDING_PAYMENT', 'EXPIRED'] } },
    });

    if (!subscription) {
      subscription = await prisma.subscription.create({
        data: { driverId: req.user.id, plan, status: 'PENDING_PAYMENT' },
      });
    }

    // Créer l'entrée de paiement
    const payment = await prisma.subscriptionPayment.create({
      data: {
        subscriptionId: subscription.id,
        amount,
        plan,
        phone,
        myNitaOrderId: orderId,
        status: 'PENDING',
      },
    });

    // Initier le paiement MyNita
    const mynitaResult = await initiatePayment({
      phone,
      amount,
      orderId,
      description: `Abonnement Axon Link Drive - ${plan === 'WEEKLY' ? 'Hebdomadaire' : 'Mensuel'}`,
    });

    if (!mynitaResult.success) {
      await prisma.subscriptionPayment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: mynitaResult.error },
      });
      return res.status(502).json({ success: false, message: mynitaResult.error });
    }

    // Sauvegarder la référence MyNita
    await prisma.subscriptionPayment.update({
      where: { id: payment.id },
      data: { myNitaReference: mynitaResult.reference },
    });

    res.json({
      success: true,
      message: 'Confirmez le paiement sur votre téléphone',
      data: {
        paymentId: payment.id,
        orderId,
        amount,
        plan,
        reference: mynitaResult.reference,
      },
    });
  } catch (err) { next(err); }
};

/**
 * POST /payments/mynita/callback - Webhook MyNita (paiement confirmé)
 */
const myNitaCallback = async (req, res, next) => {
  try {
    const signature = req.headers['x-mynita-signature'];
    if (process.env.NODE_ENV !== 'development') {
      if (!signature) return res.status(401).json({ success: false, message: 'Signature manquante' });
      if (!validateWebhookSignature(req.rawBody, signature)) return res.status(401).json({ success: false, message: 'Signature invalide' });
    }

    const { reference, order_id, status, paid_at } = req.body;

    const payment = await prisma.subscriptionPayment.findUnique({
      where: { myNitaReference: reference },
      include: { subscription: true },
    });

    if (!payment) return res.status(404).json({ message: 'Paiement non trouvé' });

    if (status === 'SUCCESS') {
      const now = new Date(paid_at || Date.now());
      const endDate = new Date(now);
      if (payment.plan === 'WEEKLY')  endDate.setDate(endDate.getDate() + 7);
      if (payment.plan === 'MONTHLY') endDate.setMonth(endDate.getMonth() + 1);

      await prisma.$transaction([
        prisma.subscriptionPayment.update({
          where: { id: payment.id },
          data: { status: 'SUCCESS', paidAt: now },
        }),
        prisma.subscription.update({
          where: { id: payment.subscriptionId },
          data: { status: 'ACTIVE', plan: payment.plan, startDate: now, endDate },
        }),
      ]);

      // Notifier le chauffeur via Socket.IO + Push
      const planLabel = payment.plan === 'WEEKLY' ? 'hebdomadaire' : 'mensuel';
      getIO().to(`user:${payment.subscription.driverId}`).emit('subscription:activated', {
        plan: payment.plan, endDate, message: `Abonnement ${planLabel} activé !`,
      });
      sendPush(
        payment.subscription.driverId,
        '🎉 Abonnement activé !',
        `Votre abonnement ${planLabel} est actif jusqu'au ${endDate.toLocaleDateString('fr-FR')}`,
        { type: 'SUBSCRIPTION_ACTIVATED' }
      );

    } else if (status === 'FAILED') {
      await prisma.subscriptionPayment.update({
        where: { id: payment.id },
        data: { status: 'FAILED', failureReason: req.body.reason || 'Échec paiement' },
      });
    }

    res.json({ success: true });
  } catch (err) { next(err); }
};

/**
 * POST /subscriptions/verify/:paymentId - Vérifier manuellement un paiement (polling mobile)
 */
const verifyPayment = async (req, res, next) => {
  try {
    const payment = await prisma.subscriptionPayment.findUnique({
      where: { id: req.params.paymentId },
      include: { subscription: true },
    });
    if (!payment) return res.status(404).json({ success: false, message: 'Paiement non trouvé' });

    if (payment.status === 'SUCCESS') {
      return res.json({ success: true, status: 'SUCCESS', data: payment });
    }

    if (payment.myNitaReference) {
      const result = await checkPaymentStatus(payment.myNitaReference);
      if (result.status === 'SUCCESS') {
        // Déclencher la même logique que le webhook
        req.body = { reference: payment.myNitaReference, order_id: payment.myNitaOrderId, status: 'SUCCESS', paid_at: result.paidAt };
        return myNitaCallback(req, res, next);
      }
    }

    res.json({ success: true, status: payment.status, data: payment });
  } catch (err) { next(err); }
};

module.exports = { getMySubscription, initiateSubscription, myNitaCallback, verifyPayment, hasActiveSubscription };
