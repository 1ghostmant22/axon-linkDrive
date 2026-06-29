const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

// POST /scheduled — Programmer une course
const createScheduled = async (req, res, next) => {
  try {
    const { pickupAddress, dropoffAddress, pickupLat, pickupLng, dropoffLat, dropoffLng, passengerBudget, scheduledAt } = req.body;
    if (!pickupAddress || !dropoffAddress || !pickupLat || !dropoffLat || !scheduledAt) {
      return res.status(400).json({ success: false, message: 'Adresses, coordonnées et date requises' });
    }
    const date = new Date(scheduledAt);
    if (date <= new Date(Date.now() + 30 * 60 * 1000)) {
      return res.status(400).json({ success: false, message: 'La course doit être programmée au moins 30 minutes à l\'avance' });
    }

    const scheduled = await prisma.scheduledRide.create({
      data: {
        passengerId: req.user.id,
        pickupAddress, dropoffAddress,
        pickupLat, pickupLng, dropoffLat, dropoffLng,
        passengerBudget: parseInt(passengerBudget),
        scheduledAt: date,
      },
    });
    res.status(201).json({ success: true, data: scheduled });
  } catch (err) { next(err); }
};

// GET /scheduled — Mes courses programmées
const getMyScheduled = async (req, res, next) => {
  try {
    const rides = await prisma.scheduledRide.findMany({
      where: { passengerId: req.user.id, status: { not: 'CANCELLED' } },
      orderBy: { scheduledAt: 'asc' },
    });
    res.json({ success: true, data: rides });
  } catch (err) { next(err); }
};

// PATCH /scheduled/:id/cancel — Annuler une course programmée
const cancelScheduled = async (req, res, next) => {
  try {
    const ride = await prisma.scheduledRide.findUnique({ where: { id: req.params.id } });
    if (!ride || ride.passengerId !== req.user.id) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.status !== 'SCHEDULED') return res.status(400).json({ success: false, message: 'Impossible d\'annuler' });

    const updated = await prisma.scheduledRide.update({
      where: { id: req.params.id },
      data: { status: 'CANCELLED' },
    });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

// Service: dispatcher les courses programmées (appelé par un cron)
const dispatchScheduledRides = async () => {
  try {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + 10 * 60 * 1000);

    const pending = await prisma.scheduledRide.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { lte: windowEnd, gte: now } },
    });

    for (const s of pending) {
      const ride = await prisma.ride.create({
        data: {
          passengerId: s.passengerId,
          pickupAddress: s.pickupAddress, dropoffAddress: s.dropoffAddress,
          pickupLat: s.pickupLat, pickupLng: s.pickupLng,
          dropoffLat: s.dropoffLat, dropoffLng: s.dropoffLng,
          passengerBudget: s.passengerBudget,
        },
      });

      await prisma.scheduledRide.update({
        where: { id: s.id },
        data: { status: 'DISPATCHED', rideId: ride.id },
      });

      sendPush(s.passengerId, '⏰ Course programmée lancée', 'Votre course programmée est en cours de recherche de chauffeur', { type: 'SCHEDULED_DISPATCHED', rideId: ride.id });
    }

    return pending.length;
  } catch (err) { console.error('[Scheduled] dispatch error:', err.message); return 0; }
};

module.exports = { createScheduled, getMyScheduled, cancelScheduled, dispatchScheduledRides };
