const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const { updateProgress } = require('./bonus.controller');
const prisma = new PrismaClient();

const BUDGET_MIN = 200;   // FCFA
const BUDGET_MAX = 50000; // FCFA

const createRide = async (req, res, next) => {
  try {
    const { pickupAddress, dropoffAddress, pickupLat, pickupLng, dropoffLat, dropoffLng, passengerBudget, vehicleTypeNeeded } = req.body;
    if (!pickupAddress || !dropoffAddress || !pickupLat || !pickupLng || !dropoffLat || !dropoffLng) {
      return res.status(400).json({ success: false, message: 'Adresses et coordonnées requises' });
    }
    if (!passengerBudget || passengerBudget < BUDGET_MIN || passengerBudget > BUDGET_MAX) {
      return res.status(400).json({ success: false, message: `Budget entre ${BUDGET_MIN} et ${BUDGET_MAX.toLocaleString()} FCFA` });
    }
    const ride = await prisma.ride.create({
      data: { passengerId: req.user.id, pickupAddress, dropoffAddress, pickupLat, pickupLng, dropoffLat, dropoffLng, passengerBudget: parseInt(passengerBudget), vehicleTypeNeeded }
    });
    res.status(201).json({ success: true, data: ride });
  } catch (err) { next(err); }
};

const getRide = async (req, res, next) => {
  try {
    const ride = await prisma.ride.findUnique({
      where: { id: req.params.id },
      include: {
        passenger: { select: { id: true, name: true, rating: true } },
        driver: { select: { id: true, name: true, rating: true, vehicle: true } },
        offers: true,
      },
    });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvee' });

    // Exposer le téléphone uniquement aux participants de la course
    if (req.user.id === ride.passengerId || req.user.id === ride.driverId) {
      if (ride.passenger) ride.passenger.phone = (await prisma.user.findUnique({ where: { id: ride.passengerId }, select: { phone: true } })).phone;
      if (ride.driver) ride.driver.phone = (await prisma.user.findUnique({ where: { id: ride.driverId }, select: { phone: true } }))?.phone;
    }

    res.json({ success: true, data: ride });
  } catch (err) { next(err); }
};

const getNearbyRides = async (req, res, next) => {
  try {
    const rides = await prisma.ride.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 20 });
    res.json({ success: true, data: rides });
  } catch (err) { next(err); }
};

const cancelRide = async (req, res, next) => {
  try {
    const existing = await prisma.ride.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (existing.passengerId !== req.user.id && existing.driverId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }
    const ride = await prisma.ride.update({ where: { id: req.params.id }, data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: req.body.reason } });

    // Push à l'autre partie
    if (ride.driverId && req.user.id !== ride.driverId) {
      sendPush(ride.driverId, '🚫 Course annulée', 'Le passager a annulé la course', { type: 'RIDE_CANCELLED', rideId: ride.id });
    }
    if (req.user.id !== ride.passengerId) {
      sendPush(ride.passengerId, '🚫 Course annulée', 'Le chauffeur a annulé la course', { type: 'RIDE_CANCELLED', rideId: ride.id });
    }

    res.json({ success: true, data: ride });
  } catch (err) { next(err); }
};

const startRide = async (req, res, next) => {
  try {
    const existing = await prisma.ride.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (existing.driverId !== req.user.id) return res.status(403).json({ success: false, message: 'Seul le chauffeur assigné peut démarrer la course' });
    if (existing.status !== 'ACCEPTED') return res.status(400).json({ success: false, message: 'La course doit être acceptée pour démarrer' });

    const ride = await prisma.ride.update({ where: { id: req.params.id }, data: { status: 'STARTED', startedAt: new Date() } });
    sendPush(ride.passengerId, '🚀 Course démarrée !', 'Votre chauffeur a commencé le trajet', { type: 'RIDE_STARTED', rideId: ride.id });
    res.json({ success: true, data: ride });
  } catch (err) { next(err); }
};

const completeRide = async (req, res, next) => {
  try {
    const existing = await prisma.ride.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (existing.driverId !== req.user.id) return res.status(403).json({ success: false, message: 'Seul le chauffeur assigné peut terminer la course' });
    if (existing.status !== 'STARTED') return res.status(400).json({ success: false, message: 'La course doit être en cours' });

    const ride = await prisma.ride.update({ where: { id: req.params.id }, data: { status: 'COMPLETED', completedAt: new Date() } });
    await prisma.user.update({ where: { id: req.user.id }, data: { totalTrips: { increment: 1 } } });
    if (ride.driverId) {
      await prisma.user.update({ where: { id: ride.driverId }, data: { totalTrips: { increment: 1 } } });
      if (ride.finalPrice) {
        const wallet = await prisma.wallet.findUnique({ where: { userId: ride.driverId } });
        if (wallet) {
          await prisma.wallet.update({ where: { userId: ride.driverId }, data: { balance: { increment: ride.finalPrice }, totalEarned: { increment: ride.finalPrice } } });
          await prisma.walletTransaction.create({ data: { walletId: wallet.id, amount: ride.finalPrice, type: 'CREDIT', label: `Course #${ride.id.slice(0, 8)}` } });
        }
      }
    }

    // Push aux deux parties
    sendPush(ride.passengerId, '✅ Course terminée !', `Montant : ${ride.finalPrice?.toLocaleString() || '—'} FCFA · N'oubliez pas de noter votre chauffeur`, { type: 'RIDE_COMPLETED', rideId: ride.id });
    if (ride.driverId) {
      sendPush(ride.driverId, '✅ Course terminée !', `${ride.finalPrice?.toLocaleString() || '—'} FCFA crédité sur votre wallet`, { type: 'RIDE_COMPLETED', rideId: ride.id });
      updateProgress(ride.driverId);
    }

    res.json({ success: true, data: ride });
  } catch (err) { next(err); }
};

// GET /rides/my-rides (passager)
const getMyRides = async (req, res, next) => {
  try {
    const { status } = req.query;
    const rides = await prisma.ride.findMany({
      where: { passengerId: req.user.id, ...(status && { status }) },
      include: {
        driver:   { select: { name: true, rating: true, vehicle: true } },
        review:   { select: { score: true, comment: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: rides });
  } catch (err) { next(err); }
};

// GET /rides/my-driver-rides (chauffeur)
const getMyDriverRides = async (req, res, next) => {
  try {
    const { status } = req.query;
    const rides = await prisma.ride.findMany({
      where: { driverId: req.user.id, ...(status && { status }) },
      include: { passenger: { select: { name: true, rating: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: rides });
  } catch (err) { next(err); }
};

module.exports = { createRide, getRide, getNearbyRides, cancelRide, startRide, completeRide, getMyRides, getMyDriverRides };
