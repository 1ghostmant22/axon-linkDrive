const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const { updateProgress } = require('./bonus.controller');
const { validateWebhookSignature } = require('../services/mynita.service');
const prisma = new PrismaClient();

const BUDGET_MIN = 200;   // FCFA
const BUDGET_MAX = 50000; // FCFA

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const PRICING_DEFAULTS = {
  moto:     { base: 300, perKm: 150 },
  tricycle: { base: 400, perKm: 200 },
  sedan:    { base: 500, perKm: 300 },
  suv:      { base: 600, perKm: 400 },
  minivan:  { base: 700, perKm: 450 },
};

// GET /rides/estimate
const estimateRide = async (req, res, next) => {
  try {
    const { fromLat, fromLng, toLat, toLng, vehicleType } = req.query;
    if (!fromLat || !fromLng || !toLat || !toLng) {
      return res.status(400).json({ success: false, message: 'Coordonnées requises' });
    }
    const distanceKm = Math.round(haversineKm(+fromLat, +fromLng, +toLat, +toLng) * 10) / 10;
    const settingsRows = await prisma.appSetting.findMany({ where: { category: 'vehicle_pricing' } });
    const sm = {};
    for (const row of settingsRows) sm[row.key] = parseInt(row.value);

    const allTypes = {};
    for (const [k, d] of Object.entries(PRICING_DEFAULTS)) {
      const base  = sm[`price_${k}_base`]   || d.base;
      const perKm = sm[`price_${k}_per_km`] || d.perKm;
      const price = Math.max(base, Math.round((base + distanceKm * perKm) / 50) * 50);
      allTypes[k.toUpperCase()] = { min: price, max: Math.round(price * 1.4 / 50) * 50 };
    }

    const vKey = (vehicleType || 'sedan').toLowerCase();
    const sel = allTypes[vKey.toUpperCase()] || allTypes['SEDAN'];

    res.json({ success: true, data: { distanceKm, vehicleType: vKey.toUpperCase(), ...sel, allTypes } });
  } catch (err) { next(err); }
};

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
    const { lat, lng, radius = 30 } = req.query;
    const rides = await prisma.ride.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 100 });

    if (!lat || !lng) return res.json({ success: true, data: rides.slice(0, 20) });

    const nearby = rides
      .map(r => ({ ...r, _dist: haversineKm(+lat, +lng, r.pickupLat, r.pickupLng) }))
      .filter(r => r._dist <= +radius)
      .sort((a, b) => a._dist - b._dist)
      .slice(0, 20)
      .map(({ _dist, ...r }) => r);

    res.json({ success: true, data: nearby });
  } catch (err) { next(err); }
};

const cancelRide = async (req, res, next) => {
  try {
    const existing = await prisma.ride.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (existing.passengerId !== req.user.id && existing.driverId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }
    if (['COMPLETED', 'CANCELLED'].includes(existing.status)) {
      return res.status(400).json({ success: false, message: 'Cette course ne peut plus être annulée' });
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

    let driverNet = ride.finalPrice || 0;
    let platformFee = 0;

    if (ride.driverId) {
      await prisma.user.update({ where: { id: ride.driverId }, data: { totalTrips: { increment: 1 } } });
      if (ride.finalPrice) {
        const commissionSetting = await prisma.appSetting.findFirst({ where: { key: 'commission_rate' } });
        const commissionRate = parseFloat(commissionSetting?.value || '0');
        platformFee = Math.round(ride.finalPrice * commissionRate / 100);
        driverNet = ride.finalPrice - platformFee;

        const wallet = await prisma.wallet.findUnique({ where: { userId: ride.driverId } });
        if (wallet) {
          await prisma.wallet.update({
            where: { userId: ride.driverId },
            data: { balance: { increment: driverNet }, totalEarned: { increment: driverNet } },
          });
          await prisma.walletTransaction.create({
            data: {
              walletId: wallet.id,
              amount: driverNet,
              type: 'CREDIT',
              label: `Course #${ride.id.slice(0, 8)}${platformFee > 0 ? ` (net, commission ${commissionRate}%)` : ''}`,
            },
          });
          if (platformFee > 0) {
            await prisma.ride.update({ where: { id: ride.id }, data: { platformFee } });
          }
        }
      }
    }

    sendPush(ride.passengerId, '✅ Course terminée !', `Montant : ${ride.finalPrice?.toLocaleString() || '—'} FCFA · N'oubliez pas de noter votre chauffeur`, { type: 'RIDE_COMPLETED', rideId: ride.id });
    if (ride.driverId) {
      sendPush(ride.driverId, '✅ Course terminée !', `${driverNet.toLocaleString()} FCFA net crédité sur votre wallet`, { type: 'RIDE_COMPLETED', rideId: ride.id });
      updateProgress(ride.driverId);
    }

    res.json({ success: true, data: ride });
  } catch (err) { next(err); }
};

// GET /rides/active-driver — course en cours pour le chauffeur (ACCEPTED ou STARTED)
const getActiveDriverRide = async (req, res, next) => {
  try {
    const ride = await prisma.ride.findFirst({
      where: { driverId: req.user.id, status: { in: ['ACCEPTED', 'STARTED'] } },
      include: {
        passenger: { select: { id: true, name: true, phone: true, rating: true } },
        driver:    { select: { id: true, name: true, phone: true, rating: true, vehicle: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ success: true, data: ride || null });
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

// POST /rides/:id/pay — Passager paye la course (wallet | mobile_money | cash)
const payRide = async (req, res, next) => {
  try {
    const { method, operator } = req.body;
    if (!['wallet', 'mobile_money', 'cash'].includes(method)) {
      return res.status(400).json({ success: false, message: 'Méthode invalide : wallet | mobile_money | cash' });
    }

    const ride = await prisma.ride.findUnique({
      where: { id: req.params.id },
      include: { passenger: { select: { id: true, phone: true, name: true } } },
    });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.passengerId !== req.user.id)
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    if (ride.status !== 'COMPLETED')
      return res.status(400).json({ success: false, message: 'La course doit être terminée pour payer' });
    if (ride.paymentStatus === 'PAID')
      return res.status(400).json({ success: false, message: 'Cette course a déjà été payée' });

    const amount = ride.finalPrice;
    if (!amount) return res.status(400).json({ success: false, message: 'Montant de la course non défini' });

    if (method === 'wallet') {
      const wallet = await prisma.wallet.findUnique({ where: { userId: req.user.id } });
      if (!wallet) return res.status(404).json({ success: false, message: 'Portefeuille non trouvé' });

      // Transaction atomique : le débit et le passage en PAID n'ont lieu que si le solde
      // suffit et que la course n'est pas déjà payée — empêche tout double débit en cas
      // de doubles requêtes concurrentes (double-tap, retry réseau...).
      try {
        await prisma.$transaction(async (t) => {
          const debited = await t.wallet.updateMany({
            where: { userId: req.user.id, balance: { gte: amount } },
            data: { balance: { decrement: amount } },
          });
          if (debited.count === 0) {
            throw Object.assign(new Error('Solde insuffisant'), { code: 'INSUFFICIENT_BALANCE' });
          }

          const markedPaid = await t.ride.updateMany({
            where: { id: req.params.id, paymentStatus: { not: 'PAID' } },
            data: { paymentStatus: 'PAID' },
          });
          if (markedPaid.count === 0) {
            throw Object.assign(new Error('Cette course a déjà été payée'), { code: 'ALREADY_PAID' });
          }

          await t.walletTransaction.create({
            data: {
              walletId: wallet.id,
              amount: -amount,
              type: 'DEBIT',
              label: `Paiement course #${ride.id.slice(0, 8)} — ${ride.pickupAddress?.split(',')[0] || 'trajet'}`,
            },
          });
        });
      } catch (err) {
        if (err.code === 'INSUFFICIENT_BALANCE') return res.status(400).json({ success: false, message: err.message });
        if (err.code === 'ALREADY_PAID') return res.status(400).json({ success: false, message: err.message });
        throw err;
      }

      return res.json({ success: true, message: `${amount.toLocaleString()} FCFA débités de votre portefeuille`, data: { method: 'wallet', amount } });
    }

    if (method === 'mobile_money') {
      const { initiatePayment } = require('../services/mynita.service');
      const phone = ride.passenger?.phone;
      const orderId = `RIDE-${ride.id.slice(0, 8)}-${Date.now()}`;

      const result = await initiatePayment({
        phone,
        amount,
        orderId,
        description: `Axon Link Drive — Course #${ride.id.slice(0, 8)}`,
      });

      if (!result.success) {
        return res.status(502).json({ success: false, message: result.error || 'Erreur Mobile Money' });
      }

      await prisma.ride.update({
        where: { id: req.params.id },
        data: { paymentStatus: 'MM_PENDING', paymentReference: orderId },
      });

      // En développement, marquer directement comme payé
      if (process.env.NODE_ENV === 'development') {
        await prisma.ride.update({ where: { id: req.params.id }, data: { paymentStatus: 'PAID' } });
      }

      return res.json({
        success: true,
        message: 'Notification envoyée sur votre téléphone. Confirmez le paiement.',
        data: { method: 'mobile_money', operator, reference: result.reference, amount },
      });
    }

    // Cash : accusé de réception + mise à jour statut
    await prisma.ride.update({ where: { id: req.params.id }, data: { paymentStatus: 'PAID' } });
    sendPush(
      ride.driverId,
      '💵 Paiement espèces',
      `${amount.toLocaleString()} FCFA payés en espèces pour la course #${ride.id.slice(0, 8)}`,
      { type: 'RIDE_PAID_CASH', rideId: ride.id }
    );
    return res.json({ success: true, message: 'Paiement en espèces enregistré', data: { method: 'cash', amount } });

  } catch (err) { next(err); }
};

// POST /rides/payment/callback — Confirmation MyNita d'un paiement Mobile Money
const paymentCallback = async (req, res, next) => {
  try {
    const { reference, status, order_id } = req.body;
    const signature = req.headers['x-mynita-signature'];

    if (process.env.NODE_ENV !== 'development' && !validateWebhookSignature(req.rawBody, signature)) {
      return res.status(401).json({ success: false, message: 'Signature invalide' });
    }

    const ride = await prisma.ride.findFirst({
      where: { paymentReference: order_id || reference },
    });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée pour cette référence' });

    if (status === 'SUCCESS') {
      await prisma.ride.update({ where: { id: ride.id }, data: { paymentStatus: 'PAID' } });
      sendPush(ride.passengerId, '💰 Paiement confirmé !', `${ride.finalPrice?.toLocaleString()} FCFA — paiement Mobile Money confirmé`, { type: 'PAYMENT_SUCCESS', rideId: ride.id });
      if (ride.driverId) {
        sendPush(ride.driverId, '💰 Paiement reçu !', `Course #${ride.id.slice(0, 8)} — paiement encaissé`, { type: 'PAYMENT_SUCCESS', rideId: ride.id });
      }
    } else {
      await prisma.ride.update({ where: { id: ride.id }, data: { paymentStatus: 'PAYMENT_FAILED' } });
      sendPush(ride.passengerId, '❌ Paiement échoué', 'Le paiement Mobile Money n\'a pas abouti. Réessayez.', { type: 'PAYMENT_FAILED', rideId: ride.id });
    }

    res.json({ success: true });
  } catch (err) { next(err); }
};

module.exports = { getActiveDriverRide, createRide, getRide, getNearbyRides, cancelRide, startRide, completeRide, getMyRides, getMyDriverRides, estimateRide, payRide, paymentCallback };
