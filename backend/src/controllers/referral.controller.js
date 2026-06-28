const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

const REFERRAL_BONUS = 500; // FCFA

function generateCode(name) {
  const base = (name || 'AXN').replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4);
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${base}${rand}`;
}

const getMyReferral = async (req, res, next) => {
  try {
    let user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { referralCode: true, name: true },
    });

    // Générer un code si pas encore créé
    if (!user.referralCode) {
      let code = generateCode(user.name);
      let attempts = 0;
      while (attempts < 5) {
        const exists = await prisma.user.findUnique({ where: { referralCode: code } });
        if (!exists) break;
        code = generateCode(user.name);
        attempts++;
      }
      user = await prisma.user.update({
        where: { id: req.user.id },
        data: { referralCode: code },
        select: { referralCode: true },
      });
    }

    const referralCount = await prisma.user.count({ where: { referredBy: req.user.id } });
    const totalBonus = referralCount * REFERRAL_BONUS;

    res.json({
      success: true,
      data: {
        code: user.referralCode,
        referralCount,
        totalBonus,
        bonusPerReferral: REFERRAL_BONUS,
        shareMessage: `Rejoins Axon Link Drive avec mon code ${user.referralCode} et gagne ${REFERRAL_BONUS} FCFA ! Télécharge l'app : https://axonlink.ne/app`,
      },
    });
  } catch (err) { next(err); }
};

const applyReferralCode = async (req, res, next) => {
  try {
    const { code } = req.body;
    if (!code) return res.status(400).json({ success: false, message: 'Code requis' });

    // Vérifier que l'utilisateur n'a pas déjà été parrainé
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (user.referredBy) return res.status(409).json({ success: false, message: 'Vous avez déjà utilisé un code de parrainage' });

    // Trouver le parrain
    const referrer = await prisma.user.findUnique({ where: { referralCode: code.toUpperCase() } });
    if (!referrer) return res.status(404).json({ success: false, message: 'Code invalide' });
    if (referrer.id === req.user.id) return res.status(400).json({ success: false, message: 'Vous ne pouvez pas utiliser votre propre code' });

    // Appliquer le parrainage
    await prisma.user.update({
      where: { id: req.user.id },
      data: { referredBy: referrer.id },
    });

    // Bonus au parrain (si chauffeur avec wallet)
    if (referrer.role === 'DRIVER') {
      const wallet = await prisma.wallet.findUnique({ where: { userId: referrer.id } });
      if (wallet) {
        await prisma.wallet.update({
          where: { userId: referrer.id },
          data: { balance: { increment: REFERRAL_BONUS } },
        });
        await prisma.walletTransaction.create({
          data: { walletId: wallet.id, amount: REFERRAL_BONUS, type: 'CREDIT', label: `Parrainage de ${user.name || user.phone}` },
        });
        sendPush(referrer.id, '🎉 Bonus parrainage !', `${REFERRAL_BONUS} FCFA crédités — ${user.name || 'Un ami'} a rejoint Axon Link Drive`, { type: 'REFERRAL_BONUS' });
      }
    }

    res.json({ success: true, message: `Code appliqué ! ${referrer.name} est votre parrain.` });
  } catch (err) { next(err); }
};

module.exports = { getMyReferral, applyReferralCode };
