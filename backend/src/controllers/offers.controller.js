const { PrismaClient } = require('@prisma/client');
const { getIO } = require('../socket');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

const OFFER_MIN = 100;
const OFFER_MAX = 100000;

const makeOffer = async (req, res, next) => {
  try {
    const { rideId, price, message } = req.body;
    if (!rideId || !price) return res.status(400).json({ success: false, message: 'rideId et price requis' });
    if (price < OFFER_MIN || price > OFFER_MAX) return res.status(400).json({ success: false, message: `Prix entre ${OFFER_MIN} et ${OFFER_MAX.toLocaleString()} FCFA` });
    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride || ride.status !== 'PENDING') return res.status(400).json({ success: false, message: 'Course non disponible' });
    const existing = await prisma.offer.findFirst({
      where: { rideId, driverId: req.user.id, status: { in: ['PENDING', 'COUNTER_OFFERED'] } }
    });
    if (existing) return res.status(409).json({ success: false, message: 'Offre deja en cours' });
    const offer = await prisma.offer.create({
      data: { rideId, driverId: req.user.id, price, message, expiresAt: new Date(Date.now() + 2 * 60 * 1000) },
      include: { driver: { select: { id: true, name: true, rating: true, avatar: true, vehicle: true } } }
    });
    getIO().to(`ride:${rideId}`).emit('offer:received', offer);

    // Push au passager
    sendPush(ride.passengerId, '💰 Nouvelle offre !', `${offer.driver.name} propose ${price.toLocaleString()} FCFA`, { type: 'OFFER_RECEIVED', rideId, offerId: offer.id });

    res.status(201).json({ success: true, data: offer });
  } catch (err) { next(err); }
};

const counterOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { price } = req.body;
    if (!price || price < OFFER_MIN || price > OFFER_MAX) return res.status(400).json({ success: false, message: `Prix entre ${OFFER_MIN} et ${OFFER_MAX.toLocaleString()} FCFA` });
    const offer = await prisma.offer.findUnique({ where: { id }, include: { ride: true } });
    if (!offer) return res.status(404).json({ success: false, message: 'Offre non trouvee' });
    const updated = await prisma.offer.update({
      where: { id },
      data: { price, status: 'COUNTER_OFFERED', round: offer.round + 1, expiresAt: new Date(Date.now() + 2 * 60 * 1000) }
    });
    getIO().to(`user:${offer.driverId}`).emit('offer:countered', { offerId: id, rideId: offer.rideId, newPrice: price, round: updated.round });

    // Push au chauffeur
    sendPush(offer.driverId, '🔄 Contre-offre !', `Le passager propose ${price.toLocaleString()} FCFA`, { type: 'COUNTER_OFFER', rideId: offer.rideId, offerId: id });

    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

const acceptOffer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const offer = await prisma.offer.findUnique({ where: { id }, include: { ride: { select: { passengerId: true } } } });
    if (!offer) return res.status(404).json({ success: false, message: 'Offre non trouvee' });
    if (offer.ride.passengerId !== req.user.id) return res.status(403).json({ success: false, message: 'Seul le passager peut accepter une offre' });
    const [updatedOffer, updatedRide] = await prisma.$transaction([
      prisma.offer.update({ where: { id }, data: { status: 'ACCEPTED' } }),
      prisma.ride.update({ where: { id: offer.rideId }, data: { status: 'ACCEPTED', driverId: offer.driverId, finalPrice: offer.price } }),
      prisma.offer.updateMany({ where: { rideId: offer.rideId, id: { not: id }, status: { in: ['PENDING', 'COUNTER_OFFERED'] } }, data: { status: 'REJECTED' } })
    ]);
    getIO().to(`ride:${offer.rideId}`).emit('ride:confirmed', { rideId: offer.rideId, offer: updatedOffer, ride: updatedRide });

    // Push au chauffeur
    sendPush(offer.driverId, '✅ Offre acceptée !', `Course confirmée à ${offer.price.toLocaleString()} FCFA`, { type: 'RIDE_CONFIRMED', rideId: offer.rideId });

    res.json({ success: true, data: { offer: updatedOffer, ride: updatedRide } });
  } catch (err) { next(err); }
};

const rejectOffer = async (req, res, next) => {
  try {
    const existing = await prisma.offer.findUnique({ where: { id: req.params.id }, include: { ride: { select: { passengerId: true } } } });
    if (!existing) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
    if (existing.ride.passengerId !== req.user.id) return res.status(403).json({ success: false, message: 'Seul le passager peut refuser une offre' });
    const offer = await prisma.offer.update({ where: { id: req.params.id }, data: { status: 'REJECTED' } });
    getIO().to(`user:${offer.driverId}`).emit('offer:rejected', { offerId: req.params.id });

    sendPush(offer.driverId, '❌ Offre refusée', 'Le passager a décliné votre offre', { type: 'OFFER_REJECTED', rideId: offer.rideId });

    res.json({ success: true, data: offer });
  } catch (err) { next(err); }
};

const getRideOffers = async (req, res, next) => {
  try {
    const offers = await prisma.offer.findMany({
      where: { rideId: req.params.rideId, status: { in: ['PENDING', 'COUNTER_OFFERED'] } },
      include: { driver: { select: { id: true, name: true, rating: true, avatar: true, vehicle: true } } },
      orderBy: { price: 'asc' }
    });
    res.json({ success: true, data: offers });
  } catch (err) { next(err); }
};

module.exports = { makeOffer, counterOffer, acceptOffer, rejectOffer, getRideOffers };
