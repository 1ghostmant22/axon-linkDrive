const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getDriverStats = async (req, res, next) => {
  try {
    const driverId = req.user.id;
    const now = new Date();
    const startOfDay   = new Date(now); startOfDay.setHours(0, 0, 0, 0);
    const startOfWeek  = new Date(now); startOfWeek.setDate(now.getDate() - now.getDay()); startOfWeek.setHours(0,0,0,0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const last30Days   = new Date(now); last30Days.setDate(now.getDate() - 30);

    const [
      totalRides, completedRides, cancelledRides,
      ridesThisWeek, ridesThisMonth,
      totalOffers, acceptedOffers,
      avgRating, reviewCount,
      ridesLastMonth,
    ] = await Promise.all([
      prisma.ride.count({ where: { driverId } }),
      prisma.ride.count({ where: { driverId, status: 'COMPLETED' } }),
      prisma.ride.count({ where: { driverId, status: 'CANCELLED' } }),
      prisma.ride.count({ where: { driverId, status: 'COMPLETED', completedAt: { gte: startOfWeek } } }),
      prisma.ride.count({ where: { driverId, status: 'COMPLETED', completedAt: { gte: startOfMonth } } }),
      prisma.offer.count({ where: { driverId } }),
      prisma.offer.count({ where: { driverId, status: 'ACCEPTED' } }),
      prisma.driverReview.aggregate({ where: { driverId, isVisible: true }, _avg: { score: true }, _count: { score: true } }),
      prisma.driverReview.count({ where: { driverId, isVisible: true } }),
      prisma.ride.count({
        where: { driverId, status: 'COMPLETED', completedAt: { gte: new Date(now.getFullYear(), now.getMonth() - 1, 1), lt: startOfMonth } },
      }),
    ]);

    // Revenus des 7 derniers jours
    const daily = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now); day.setDate(now.getDate() - i); day.setHours(0, 0, 0, 0);
      const nextDay = new Date(day); nextDay.setDate(day.getDate() + 1);
      const agg = await prisma.walletTransaction.aggregate({
        where: { wallet: { userId: driverId }, type: 'CREDIT', createdAt: { gte: day, lt: nextDay } },
        _sum: { amount: true },
      });
      daily.push({
        day: day.toLocaleDateString('fr-FR', { weekday: 'short' }),
        amount: agg._sum.amount || 0,
      });
    }

    // Revenus des 6 derniers mois
    const monthly = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end   = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const agg = await prisma.walletTransaction.aggregate({
        where: { wallet: { userId: driverId }, type: 'CREDIT', createdAt: { gte: start, lt: end } },
        _sum: { amount: true },
      });
      monthly.push({
        month: start.toLocaleDateString('fr-FR', { month: 'short' }),
        amount: agg._sum.amount || 0,
      });
    }

    // Heures de pointe (distribution par heure)
    const completedWithTime = await prisma.ride.findMany({
      where: { driverId, status: 'COMPLETED', completedAt: { gte: last30Days } },
      select: { completedAt: true },
    });
    const hourDist = Array(24).fill(0);
    completedWithTime.forEach(r => { if (r.completedAt) hourDist[r.completedAt.getHours()]++; });
    const peakHour = hourDist.indexOf(Math.max(...hourDist));

    // Avis récents
    const recentReviews = await prisma.driverReview.findMany({
      where: { driverId, isVisible: true },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { score: true, comment: true, tags: true, createdAt: true, passenger: { select: { name: true } } },
    });

    const completionRate = totalRides > 0 ? Math.round((completedRides / totalRides) * 100) : 0;
    const acceptanceRate = totalOffers > 0 ? Math.round((acceptedOffers / totalOffers) * 100) : 0;
    const monthGrowth    = ridesLastMonth > 0 ? Math.round(((ridesThisMonth - ridesLastMonth) / ridesLastMonth) * 100) : 0;

    res.json({
      success: true,
      data: {
        summary: {
          totalRides, completedRides, cancelledRides,
          ridesThisWeek, ridesThisMonth,
          completionRate, acceptanceRate, monthGrowth,
          avgRating: Math.round((avgRating._avg.score || 0) * 10) / 10,
          reviewCount,
          peakHour: `${peakHour}h–${peakHour + 1}h`,
        },
        daily,
        monthly,
        hourDistribution: hourDist,
        recentReviews,
      },
    });
  } catch (err) { next(err); }
};

module.exports = { getDriverStats };
