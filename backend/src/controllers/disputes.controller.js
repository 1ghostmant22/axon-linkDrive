const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

const TYPES = ['WRONG_ROUTE', 'PRICE_ISSUE', 'BEHAVIOR', 'ACCIDENT', 'OTHER'];

const createDispute = async (req, res, next) => {
  try {
    const { rideId, type, description } = req.body;
    if (!rideId || !type || !description)
      return res.status(400).json({ success: false, message: 'rideId, type et description requis' });
    if (!TYPES.includes(type))
      return res.status(400).json({ success: false, message: 'Type invalide' });

    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.passengerId !== req.user.id && ride.driverId !== req.user.id)
      return res.status(403).json({ success: false, message: 'Non autorisé' });

    const existing = await prisma.rideDispute.findFirst({ where: { rideId, reporterId: req.user.id } });
    if (existing) return res.status(409).json({ success: false, message: 'Vous avez déjà signalé cette course' });

    const dispute = await prisma.rideDispute.create({
      data: { rideId, reporterId: req.user.id, type, description },
    });
    res.status(201).json({ success: true, data: dispute });
  } catch (err) { next(err); }
};

const getMyDisputes = async (req, res, next) => {
  try {
    const disputes = await prisma.rideDispute.findMany({
      where: { reporterId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ success: true, data: disputes });
  } catch (err) { next(err); }
};

// ─── ADMIN ────────────────────────────────────────────────────

const adminGetDisputes = async (req, res, next) => {
  try {
    const page   = parseInt(req.query.page) || 1;
    const limit  = parseInt(req.query.limit) || 20;
    const status = req.query.status;
    const type   = req.query.type;

    const where = {
      ...(status && { status }),
      ...(type && { type }),
    };

    const [disputes, total] = await Promise.all([
      prisma.rideDispute.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.rideDispute.count({ where }),
    ]);

    const enriched = await Promise.all(disputes.map(async (d) => {
      const [reporter, ride] = await Promise.all([
        prisma.user.findUnique({ where: { id: d.reporterId }, select: { name: true, phone: true, role: true } }),
        prisma.ride.findUnique({
          where: { id: d.rideId },
          select: {
            pickupAddress: true, dropoffAddress: true, finalPrice: true, status: true,
            passenger: { select: { name: true } },
            driver:    { select: { name: true } },
          },
        }),
      ]);
      return { ...d, reporter, ride };
    }));

    const stats = await Promise.all(['OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED'].map(async (s) => ({
      status: s,
      count: await prisma.rideDispute.count({ where: { status: s } }),
    })));

    res.json({
      success: true,
      data: { disputes: enriched, pagination: { page, limit, total, pages: Math.ceil(total / limit) }, stats },
    });
  } catch (err) { next(err); }
};

const adminResolveDispute = async (req, res, next) => {
  try {
    const { status, resolution } = req.body;
    if (!['IN_REVIEW', 'RESOLVED', 'DISMISSED'].includes(status))
      return res.status(400).json({ success: false, message: 'Statut invalide' });

    const dispute = await prisma.rideDispute.update({
      where: { id: req.params.id },
      data: {
        status,
        resolution,
        resolvedBy: req.user.id,
        resolvedAt: ['RESOLVED', 'DISMISSED'].includes(status) ? new Date() : null,
      },
    });

    if (['RESOLVED', 'DISMISSED'].includes(status)) {
      sendPush(
        dispute.reporterId,
        status === 'RESOLVED' ? '✅ Litige résolu' : 'Signalement traité',
        resolution || 'Votre signalement a été traité par notre équipe.',
        { type: 'DISPUTE_RESOLVED', disputeId: dispute.id }
      );
    }

    res.json({ success: true, data: dispute });
  } catch (err) { next(err); }
};

module.exports = { createDispute, getMyDisputes, adminGetDisputes, adminResolveDispute };
