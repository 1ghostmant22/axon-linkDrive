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
    const [updatedOffer] = await prisma.$transaction([
      prisma.offer.update({ where: { id }, data: { status: 'ACCEPTED' } }),
      prisma.ride.update({ where: { id: offer.rideId }, data: { status: 'ACCEPTED', driverId: offer.driverId, finalPrice: offer.price } }),
      prisma.offer.updateMany({ where: { rideId: offer.rideId, id: { not: id }, status: { in: ['PENDING', 'COUNTER_OFFERED'] } }, data: { status: 'REJECTED' } })
    ]);
    // Récupérer la course complète avec passager + chauffeur pour le socket
    const fullRide = await prisma.ride.findUnique({
      where: { id: offer.rideId },
      include: {
        passenger: { select: { id: true, name: true, phone: true, rating: true } },
        driver:    { select: { id: true, name: true, phone: true, rating: true, vehicle: true } },
      },
    });
    getIO().to(`ride:${offer.rideId}`).emit('ride:confirmed', { rideId: offer.rideId, offer: updatedOffer, ride: fullRide });
    sendPush(offer.driverId, '✅ Course acceptée !', `${offer.price.toLocaleString()} FCFA — démarrez dès que le passager monte`, { type: 'RIDE_CONFIRMED', rideId: offer.rideId });
    res.json({ success: true, data: { offer: updatedOffer, ride: fullRide } });
  } catch (err) { next(err); }
};

const rejectOffer = async (req, res, next) => {
  try {
    const existing = await prisma.offer.findUnique({ where: { id: req.params.id }, include: { ride: { select: { passengerId: true } } } });
    if (!existing) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
    // Passager rejette une offre, OU chauffeur rejette une contre-offre du passager
    if (existing.ride.passengerId !== req.user.id && existing.driverId !== req.user.id)
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    const offer = await prisma.offer.update({ where: { id: req.params.id }, data: { status: 'REJECTED' } });
    if (existing.driverId === req.user.id) {
      // Chauffeur rejette → notifier le passager via la ride room
      getIO().to(`ride:${offer.rideId}`).emit('offer:driver-rejected', { offerId: req.params.id });
    } else {
      getIO().to(`user:${offer.driverId}`).emit('offer:rejected', { offerId: req.params.id });
      sendPush(offer.driverId, '❌ Offre refusée', 'Le passager a décliné votre offre', { type: 'OFFER_REJECTED', rideId: offer.rideId });
    }
    res.json({ success: true, data: offer });
  } catch (err) { next(err); }
};

// Chauffeur accepte la contre-offre du passager
const driverAcceptCounter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const offer = await prisma.offer.findUnique({ where: { id }, include: { ride: true } });
    if (!offer) return res.status(404).json({ success: false, message: 'Offre non trouvée' });
    if (offer.driverId !== req.user.id) return res.status(403).json({ success: false, message: 'Non autorisé' });
    if (offer.status !== 'COUNTER_OFFERED') return res.status(400).json({ success: false, message: 'Aucune contre-offre à accepter' });
    const [updatedOffer] = await prisma.$transaction([
      prisma.offer.update({ where: { id }, data: { status: 'ACCEPTED' } }),
      prisma.ride.update({ where: { id: offer.rideId }, data: { status: 'ACCEPTED', driverId: offer.driverId, finalPrice: offer.price } }),
      prisma.offer.updateMany({ where: { rideId: offer.rideId, id: { not: id }, status: { in: ['PENDING', 'COUNTER_OFFERED'] } }, data: { status: 'REJECTED' } }),
    ]);
    const fullRide = await prisma.ride.findUnique({
      where: { id: offer.rideId },
      include: {
        passenger: { select: { id: true, name: true, phone: true, rating: true } },
        driver:    { select: { id: true, name: true, phone: true, rating: true, vehicle: true } },
      },
    });
    getIO().to(`ride:${offer.rideId}`).emit('ride:confirmed', { rideId: offer.rideId, offer: updatedOffer, ride: fullRide });
    sendPush(offer.ride.passengerId, '✅ Course confirmée !', `Votre chauffeur est en route — ${offer.price.toLocaleString()} FCFA`, { type: 'RIDE_CONFIRMED', rideId: offer.rideId });
    res.json({ success: true, data: { offer: updatedOffer, ride: fullRide } });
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

module.exports = { makeOffer, counterOffer, acceptOffer, rejectOffer, driverAcceptCounter, getRideOffers };
