const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const REVIEW_TAGS = ['ponctuel', 'propre', 'sympa', 'conduite_sure', 'connait_la_ville', 'professionnel'];

/**
 * POST /reviews - Passager note le chauffeur après une course
 */
const createReview = async (req, res, next) => {
  try {
    const { rideId, score, comment, tags = [] } = req.body;

    if (!rideId || !score) return res.status(400).json({ success: false, message: 'rideId et score requis' });
    if (score < 1 || score > 5) return res.status(400).json({ success: false, message: 'Score entre 1 et 5' });

    const invalidTags = tags.filter(t => !REVIEW_TAGS.includes(t));
    if (invalidTags.length > 0) return res.status(400).json({ success: false, message: `Tags invalides: ${invalidTags.join(', ')}` });

    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.passengerId !== req.user.id) return res.status(403).json({ success: false, message: 'Non autorisé' });
    if (ride.status !== 'COMPLETED') return res.status(400).json({ success: false, message: 'La course doit être terminée' });
    if (!ride.driverId) return res.status(400).json({ success: false, message: 'Aucun chauffeur associé' });

    // Vérifier qu'il n'y a pas déjà un avis
    const existing = await prisma.driverReview.findUnique({ where: { rideId } });
    if (existing) return res.status(409).json({ success: false, message: 'Vous avez déjà noté cette course' });

    const review = await prisma.driverReview.create({
      data: { rideId, driverId: ride.driverId, passengerId: req.user.id, score, comment, tags },
    });

    // Recalculer la note moyenne du chauffeur
    const stats = await prisma.driverReview.aggregate({
      where: { driverId: ride.driverId, isVisible: true },
      _avg: { score: true },
      _count: { score: true },
    });

    const newRating = Math.round((stats._avg.score || 5.0) * 10) / 10;
    await prisma.user.update({
      where: { id: ride.driverId },
      data: { rating: newRating },
    });

    res.status(201).json({ success: true, data: review, driverNewRating: newRating });
  } catch (err) { next(err); }
};

/**
 * GET /reviews/driver/:driverId - Avis publics d'un chauffeur
 */
const getDriverReviews = async (req, res, next) => {
  try {
    const { driverId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const [reviews, total, stats] = await Promise.all([
      prisma.driverReview.findMany({
        where: { driverId, isVisible: true },
        include: { passenger: { select: { name: true, avatar: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.driverReview.count({ where: { driverId, isVisible: true } }),
      prisma.driverReview.aggregate({
        where: { driverId, isVisible: true },
        _avg: { score: true },
        _count: { score: true },
      }),
    ]);

    // Distribution des notes (1 à 5)
    const distribution = await Promise.all(
      [1, 2, 3, 4, 5].map(async (s) => ({
        score: s,
        count: await prisma.driverReview.count({ where: { driverId, score: s, isVisible: true } }),
      }))
    );

    // Top tags
    const allTags = reviews.flatMap(r => r.tags);
    const tagCounts = allTags.reduce((acc, tag) => ({ ...acc, [tag]: (acc[tag] || 0) + 1 }), {});

    res.json({
      success: true,
      data: {
        reviews,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        stats: {
          average: Math.round((stats._avg.score || 0) * 10) / 10,
          total: stats._count.score,
          distribution,
          topTags: Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 4),
        },
      },
    });
  } catch (err) { next(err); }
};

/**
 * GET /reviews/leaderboard - Classement des meilleurs chauffeurs
 */
const getLeaderboard = async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 20;

    const drivers = await prisma.user.findMany({
      where: {
        role: 'DRIVER',
        isActive: true,
        totalTrips: { gte: 5 }, // Minimum 5 courses pour figurer au classement
      },
      select: {
        id: true, name: true, avatar: true, rating: true, totalTrips: true,
        vehicle: { select: { type: true, brand: true, model: true } },
        subscriptions: {
          where: { status: 'ACTIVE', endDate: { gt: new Date() } },
          select: { plan: true, endDate: true },
          take: 1,
        },
        driverReviews: {
          where: { isVisible: true },
          select: { tags: true },
        },
      },
      orderBy: [{ rating: 'desc' }, { totalTrips: 'desc' }],
      take: limit,
    });

    // Calculer le top tag par chauffeur
    const enriched = drivers.map((driver, index) => {
      const allTags = driver.driverReviews.flatMap(r => r.tags);
      const tagCounts = allTags.reduce((acc, t) => ({ ...acc, [t]: (acc[t] || 0) + 1 }), {});
      const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
      const hasActiveSub = driver.subscriptions.length > 0;

      return {
        rank: index + 1,
        id: driver.id,
        name: driver.name,
        avatar: driver.avatar,
        rating: driver.rating,
        totalTrips: driver.totalTrips,
        vehicle: driver.vehicle,
        topTag,
        hasActiveSub, // Badge "Abonné actif" = chauffeur fiable
        reviewCount: driver.driverReviews.length,
      };
    });

    res.json({ success: true, data: enriched });
  } catch (err) { next(err); }
};

/**
 * POST /reviews/passenger — Chauffeur note le passager après course
 */
const ratePassenger = async (req, res, next) => {
  try {
    const { rideId, score, comment } = req.body;
    if (!rideId || !score) return res.status(400).json({ success: false, message: 'rideId et score requis' });
    if (score < 1 || score > 5) return res.status(400).json({ success: false, message: 'Score entre 1 et 5' });

    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.driverId !== req.user.id) return res.status(403).json({ success: false, message: 'Non autorisé' });
    if (ride.status !== 'COMPLETED') return res.status(400).json({ success: false, message: 'La course doit être terminée' });

    const existing = await prisma.rating.findFirst({ where: { rideId, raterId: req.user.id } });
    if (existing) return res.status(409).json({ success: false, message: 'Vous avez déjà noté ce passager' });

    await prisma.rating.create({
      data: { rideId, raterId: ride.driverId, ratedId: ride.passengerId, score, comment },
    });

    // Recalculer note moyenne du passager
    const stats = await prisma.rating.aggregate({ where: { ratedId: ride.passengerId }, _avg: { score: true } });
    const newRating = Math.round((stats._avg.score || 5.0) * 10) / 10;
    await prisma.user.update({ where: { id: ride.passengerId }, data: { rating: newRating } });

    res.status(201).json({ success: true, message: 'Passager noté', data: { passengerNewRating: newRating } });
  } catch (err) { next(err); }
};

/**
 * GET /reviews/eligible/:driverId — Course éligible à noter pour ce passager
 */
const getEligibleRide = async (req, res, next) => {
  try {
    const { driverId } = req.params;
    const ride = await prisma.ride.findFirst({
      where: {
        passengerId: req.user.id,
        driverId,
        status: 'COMPLETED',
        review: null,
      },
      orderBy: { completedAt: 'desc' },
      select: { id: true },
    });
    res.json({ success: true, data: ride ? { eligible: true, rideId: ride.id } : { eligible: false } });
  } catch (err) { next(err); }
};

module.exports = { createReview, getDriverReviews, getLeaderboard, ratePassenger, getEligibleRide, REVIEW_TAGS };
