const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

const getActiveCampaigns = async (req, res, next) => {
  try {
    const now = new Date();
    const campaigns = await prisma.bonusCampaign.findMany({
      where: { isActive: true, startDate: { lte: now }, endDate: { gte: now } },
      include: {
        achievements: { where: { driverId: req.user.id }, take: 1 },
      },
      orderBy: { endDate: 'asc' },
    });

    const enriched = campaigns.map(c => ({
      ...c,
      myProgress: c.achievements[0]?.progress || 0,
      completed:  c.achievements[0]?.completed || false,
      paid:       !!c.achievements[0]?.paidAt,
    }));

    res.json({ success: true, data: enriched });
  } catch (err) { next(err); }
};

// Appelé automatiquement après chaque course complétée
const updateProgress = async (driverId) => {
  try {
    const now = new Date();
    const campaigns = await prisma.bonusCampaign.findMany({
      where: { isActive: true, startDate: { lte: now }, endDate: { gte: now } },
    });

    for (const campaign of campaigns) {
      const achievement = await prisma.bonusAchievement.upsert({
        where:  { campaignId_driverId: { campaignId: campaign.id, driverId } },
        update: { progress: { increment: 1 } },
        create: { campaignId: campaign.id, driverId, progress: 1 },
      });

      if (!achievement.completed && achievement.progress >= campaign.targetTrips) {
        await prisma.bonusAchievement.update({
          where: { campaignId_driverId: { campaignId: campaign.id, driverId } },
          data: { completed: true },
        });
        sendPush(
          driverId,
          '🎉 Bonus débloqué !',
          `${campaign.title} — Vous avez gagné ${campaign.bonusAmount.toLocaleString()} FCFA !`,
          { type: 'BONUS_UNLOCKED', campaignId: campaign.id }
        );
      }
    }
  } catch (err) { console.error('[Bonus] updateProgress error:', err.message); }
};

// ─── ADMIN ────────────────────────────────────────────────────

const adminGetCampaigns = async (req, res, next) => {
  try {
    const campaigns = await prisma.bonusCampaign.findMany({
      include: {
        _count: { select: { achievements: true } },
        achievements: { where: { completed: true }, select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const result = campaigns.map(c => ({
      ...c,
      totalParticipants: c._count.achievements,
      totalCompleted:    c.achievements.length,
    }));
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
};

const adminCreateCampaign = async (req, res, next) => {
  try {
    const { title, description, targetTrips, bonusAmount, startDate, endDate } = req.body;
    if (!title || !targetTrips || !bonusAmount || !startDate || !endDate)
      return res.status(400).json({ success: false, message: 'Tous les champs sont requis' });

    const campaign = await prisma.bonusCampaign.create({
      data: {
        title, description: description || '',
        targetTrips: parseInt(targetTrips),
        bonusAmount: parseInt(bonusAmount),
        startDate: new Date(startDate),
        endDate:   new Date(endDate),
        createdBy: req.user.id,
      },
    });
    res.status(201).json({ success: true, data: campaign });
  } catch (err) { next(err); }
};

const adminToggleCampaign = async (req, res, next) => {
  try {
    const c = await prisma.bonusCampaign.findUnique({ where: { id: req.params.id } });
    if (!c) return res.status(404).json({ success: false, message: 'Campagne non trouvée' });
    const updated = await prisma.bonusCampaign.update({
      where: { id: req.params.id },
      data:  { isActive: !c.isActive },
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

const adminPayBonus = async (req, res, next) => {
  try {
    const { achievementId } = req.body;
    const achievement = await prisma.bonusAchievement.findUnique({
      where: { id: achievementId },
      include: { campaign: true },
    });
    if (!achievement || !achievement.completed)
      return res.status(400).json({ success: false, message: 'Bonus non éligible' });
    if (achievement.paidAt)
      return res.status(409).json({ success: false, message: 'Déjà payé' });

    await prisma.bonusAchievement.update({ where: { id: achievementId }, data: { paidAt: new Date() } });

    const wallet = await prisma.wallet.upsert({
      where:  { userId: achievement.driverId },
      update: { balance: { increment: achievement.campaign.bonusAmount }, totalEarned: { increment: achievement.campaign.bonusAmount } },
      create: { userId: achievement.driverId, balance: achievement.campaign.bonusAmount, totalEarned: achievement.campaign.bonusAmount },
    });

    await prisma.walletTransaction.create({
      data: {
        walletId: wallet.id,
        amount:   achievement.campaign.bonusAmount,
        type:     'BONUS',
        label:    `Bonus : ${achievement.campaign.title}`,
      },
    });

    sendPush(
      achievement.driverId,
      '💰 Bonus crédité !',
      `${achievement.campaign.bonusAmount.toLocaleString()} FCFA ont été ajoutés à votre wallet.`,
      { type: 'BONUS_PAID' }
    );

    res.json({ success: true, message: 'Bonus payé et wallet crédité' });
  } catch (err) { next(err); }
};

module.exports = { getActiveCampaigns, updateProgress, adminGetCampaigns, adminCreateCampaign, adminToggleCampaign, adminPayBonus };
