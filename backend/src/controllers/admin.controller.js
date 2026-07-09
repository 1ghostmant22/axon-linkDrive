const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

/**
 * GET /admin/dashboard - KPIs globaux
 */
const getDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfWeek  = new Date(now); startOfWeek.setDate(now.getDate() - now.getDay());

    const [
      totalUsers, totalDrivers, totalPassengers,
      activeSubscriptions, weeklySubscriptions, monthlySubscriptions,
      totalRides, completedRides, cancelledRides,
      ridesThisMonth, ridesThisWeek,
      revenueThisMonth, revenueTotal,
      pendingRides, avgRating,
      activeSOS, pendingDocs, onlineDrivers,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'DRIVER' } }),
      prisma.user.count({ where: { role: 'PASSENGER' } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', endDate: { gt: now } } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', plan: 'WEEKLY',  endDate: { gt: now } } }),
      prisma.subscription.count({ where: { status: 'ACTIVE', plan: 'MONTHLY', endDate: { gt: now } } }),
      prisma.ride.count(),
      prisma.ride.count({ where: { status: 'COMPLETED' } }),
      prisma.ride.count({ where: { status: 'CANCELLED' } }),
      prisma.ride.count({ where: { createdAt: { gte: startOfMonth } } }),
      prisma.ride.count({ where: { createdAt: { gte: startOfWeek  } } }),
      prisma.subscriptionPayment.aggregate({
        where: { status: 'SUCCESS', paidAt: { gte: startOfMonth } },
        _sum: { amount: true },
      }),
      prisma.subscriptionPayment.aggregate({
        where: { status: 'SUCCESS' },
        _sum: { amount: true },
      }),
      prisma.ride.count({ where: { status: 'PENDING' } }),
      prisma.user.aggregate({ where: { role: 'DRIVER' }, _avg: { rating: true } }),
      prisma.sOSAlert.count({ where: { status: 'ACTIVE' } }),
      prisma.driverDocument.count({ where: { status: 'PENDING' } }),
      prisma.user.count({ where: { role: 'DRIVER', isOnline: true } }),
    ]);

    // Revenu mensuel estimé (abonnements actifs × prix moyen)
    const monthlyRevenue = (weeklySubscriptions * 1500 * 4) + (monthlySubscriptions * 5000);

    res.json({
      success: true,
      data: {
        users: { total: totalUsers, drivers: totalDrivers, passengers: totalPassengers },
        subscriptions: {
          active: activeSubscriptions,
          weekly: weeklySubscriptions,
          monthly: monthlySubscriptions,
          revenueThisMonth: revenueThisMonth._sum.amount || 0,
          revenueTotal: revenueTotal._sum.amount || 0,
          estimatedMonthlyRecurring: monthlyRevenue,
        },
        rides: {
          total: totalRides, completed: completedRides, cancelled: cancelledRides,
          pending: pendingRides, thisMonth: ridesThisMonth, thisWeek: ridesThisWeek,
          completionRate: totalRides > 0 ? Math.round((completedRides / totalRides) * 100) : 0,
        },
        quality: { avgDriverRating: Math.round((avgRating._avg.rating || 0) * 10) / 10 },
        alerts: { activeSOS, pendingDocs },
        realtime: { onlineDrivers, pendingRides },
      },
    });
  } catch (err) { next(err); }
};

/**
 * GET /admin/drivers - Liste des chauffeurs avec statut abonnement
 */
const getDrivers = async (req, res, next) => {
  try {
    const page  = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const search = req.query.search || '';
    const filter = req.query.filter || 'all'; // all | active | expired | no_sub

    let subFilter = {};
    if (filter === 'active')  subFilter = { some:  { status: 'ACTIVE', endDate: { gt: new Date() } } };
    if (filter === 'expired') subFilter = { some:  { status: 'EXPIRED' } };
    if (filter === 'no_sub')  subFilter = { none:  {} };

    const where = {
      role: 'DRIVER',
      ...(search && { OR: [{ name: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }] }),
      ...(filter !== 'all' && { subscriptions: subFilter }),
    };

    const [drivers, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true, name: true, phone: true, avatar: true, rating: true,
          totalTrips: true, isActive: true, createdAt: true,
          vehicle: true,
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { plan: true, status: true, endDate: true, startDate: true },
          },
          _count: { select: { driverReviews: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      success: true,
      data: {
        drivers: drivers.map(d => ({
          ...d,
          currentSubscription: d.subscriptions[0] || null,
          reviewCount: d._count.driverReviews,
        })),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      },
    });
  } catch (err) { next(err); }
};

/**
 * GET /admin/rides - Historique de toutes les courses
 */
const getRides = async (req, res, next) => {
  try {
    const page  = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const status = req.query.status;

    const rides = await prisma.ride.findMany({
      where: { ...(status && { status }) },
      include: {
        passenger: { select: { name: true, phone: true } },
        driver:    { select: { name: true, phone: true } },
        review:    { select: { score: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const total = await prisma.ride.count({ where: { ...(status && { status }) } });

    res.json({
      success: true,
      data: { rides, pagination: { page, limit, total, pages: Math.ceil(total / limit) } },
    });
  } catch (err) { next(err); }
};

/**
 * PATCH /admin/drivers/:id/toggle - Activer/désactiver un chauffeur
 */
const toggleDriver = async (req, res, next) => {
  try {
    const driver = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!driver || driver.role !== 'DRIVER') return res.status(404).json({ success: false, message: 'Chauffeur non trouvé' });
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: !driver.isActive },
    });
    res.json({ success: true, data: { isActive: updated.isActive }, message: `Chauffeur ${updated.isActive ? 'activé' : 'désactivé'}` });
  } catch (err) { next(err); }
};

/**
 * DELETE /admin/reviews/:id - Masquer un avis signalé
 */
const hideReview = async (req, res, next) => {
  try {
    const review = await prisma.driverReview.update({
      where: { id: req.params.id },
      data: { isVisible: false },
      include: { driver: true },
    });
    // Recalculer la note
    const stats = await prisma.driverReview.aggregate({
      where: { driverId: review.driverId, isVisible: true },
      _avg: { score: true },
    });
    await prisma.user.update({
      where: { id: review.driverId },
      data: { rating: stats._avg.score || 5.0 },
    });
    res.json({ success: true, message: 'Avis masqué' });
  } catch (err) { next(err); }
};

/**
 * GET /admin/revenue - Détail des revenus par période
 */
const getRevenue = async (req, res, next) => {
  try {
    const months = parseInt(req.query.months) || 6;
    const results = [];

    for (let i = months - 1; i >= 0; i--) {
      const start = new Date(); start.setMonth(start.getMonth() - i); start.setDate(1); start.setHours(0,0,0,0);
      const end   = new Date(start); end.setMonth(end.getMonth() + 1);

      const [payments, newDrivers] = await Promise.all([
        prisma.subscriptionPayment.aggregate({
          where: { status: 'SUCCESS', paidAt: { gte: start, lt: end } },
          _sum: { amount: true },
          _count: { id: true },
        }),
        prisma.user.count({ where: { role: 'DRIVER', createdAt: { gte: start, lt: end } } }),
      ]);

      results.push({
        month: start.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
        revenue: payments._sum.amount || 0,
        transactions: payments._count.id,
        newDrivers,
      });
    }

    res.json({ success: true, data: results });
  } catch (err) { next(err); }
};

/**
 * GET /admin/reviews - Liste de tous les avis avec stats
 */
const getReviews = async (req, res, next) => {
  try {
    const page  = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const score = req.query.score ? parseInt(req.query.score) : null;
    const search = req.query.search || '';
    const visible = req.query.visible;

    const where = {
      ...(score && { score }),
      ...(visible !== undefined && { isVisible: visible === 'true' }),
      ...(search && {
        OR: [
          { driver: { name: { contains: search, mode: 'insensitive' } } },
          { passenger: { name: { contains: search, mode: 'insensitive' } } },
          { comment: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [reviews, total, avgScore] = await Promise.all([
      prisma.driverReview.findMany({
        where,
        include: {
          driver: { select: { id: true, name: true, phone: true, rating: true } },
          passenger: { select: { id: true, name: true } },
          ride: { select: { pickupAddress: true, dropoffAddress: true, finalPrice: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.driverReview.count({ where }),
      prisma.driverReview.aggregate({
        where: { isVisible: true },
        _avg: { score: true },
        _count: { score: true },
      }),
    ]);

    const distribution = await Promise.all(
      [1, 2, 3, 4, 5].map(async (s) => ({
        score: s,
        count: await prisma.driverReview.count({ where: { score: s, isVisible: true } }),
      }))
    );

    const hiddenCount = await prisma.driverReview.count({ where: { isVisible: false } });
    const positiveCount = distribution.filter(d => d.score >= 4).reduce((sum, d) => sum + d.count, 0);
    const totalVisible = distribution.reduce((sum, d) => sum + d.count, 0);

    res.json({
      success: true,
      data: {
        reviews,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        stats: {
          average: Math.round((avgScore._avg.score || 0) * 10) / 10,
          total: avgScore._count.score,
          hidden: hiddenCount,
          positiveRate: totalVisible > 0 ? Math.round((positiveCount / totalVisible) * 100) : 0,
          distribution,
        },
      },
    });
  } catch (err) { next(err); }
};

/**
 * GET /admin/revenue/details - Revenus détaillés avec breakdown et paiements récents
 */
const getRevenueDetails = async (req, res, next) => {
  try {
    const months = parseInt(req.query.months) || 12;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthly = [];
    for (let i = months - 1; i >= 0; i--) {
      const start = new Date(); start.setMonth(start.getMonth() - i); start.setDate(1); start.setHours(0,0,0,0);
      const end   = new Date(start); end.setMonth(end.getMonth() + 1);
      const [payments, newDrivers] = await Promise.all([
        prisma.subscriptionPayment.aggregate({
          where: { status: 'SUCCESS', paidAt: { gte: start, lt: end } },
          _sum: { amount: true },
          _count: { id: true },
        }),
        prisma.user.count({ where: { role: 'DRIVER', createdAt: { gte: start, lt: end } } }),
      ]);
      monthly.push({
        month: start.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
        revenue: payments._sum.amount || 0,
        transactions: payments._count.id,
        newDrivers,
      });
    }

    const [weeklyRev, monthlyRev, totalRev, thisMonthRev] = await Promise.all([
      prisma.subscriptionPayment.aggregate({
        where: { status: 'SUCCESS', plan: 'WEEKLY' },
        _sum: { amount: true }, _count: { id: true },
      }),
      prisma.subscriptionPayment.aggregate({
        where: { status: 'SUCCESS', plan: 'MONTHLY' },
        _sum: { amount: true }, _count: { id: true },
      }),
      prisma.subscriptionPayment.aggregate({
        where: { status: 'SUCCESS' },
        _sum: { amount: true },
      }),
      prisma.subscriptionPayment.aggregate({
        where: { status: 'SUCCESS', paidAt: { gte: startOfMonth } },
        _sum: { amount: true }, _count: { id: true },
      }),
    ]);

    const recentPayments = await prisma.subscriptionPayment.findMany({
      where: { status: 'SUCCESS' },
      include: {
        subscription: {
          include: { driver: { select: { name: true, phone: true } } },
        },
      },
      orderBy: { paidAt: 'desc' },
      take: 30,
    });

    const lastMonth = monthly.length >= 2 ? monthly[monthly.length - 2].revenue : 0;
    const thisMonth = monthly.length >= 1 ? monthly[monthly.length - 1].revenue : 0;
    const growth = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : 0;

    res.json({
      success: true,
      data: {
        summary: {
          totalRevenue: totalRev._sum.amount || 0,
          revenueThisMonth: thisMonthRev._sum.amount || 0,
          transactionsThisMonth: thisMonthRev._count.id,
          growth,
        },
        planBreakdown: {
          weekly:  { revenue: weeklyRev._sum.amount || 0, count: weeklyRev._count.id },
          monthly: { revenue: monthlyRev._sum.amount || 0, count: monthlyRev._count.id },
        },
        monthly,
        recentPayments: recentPayments.map(p => ({
          id: p.id,
          amount: p.amount,
          plan: p.plan,
          driverName: p.subscription?.driver?.name || '—',
          driverPhone: p.subscription?.driver?.phone || '—',
          paidAt: p.paidAt,
          reference: p.myNitaReference,
        })),
      },
    });
  } catch (err) { next(err); }
};

const exportRidesCSV = async (req, res, next) => {
  try {
    const rides = await prisma.ride.findMany({
      include: {
        passenger: { select: { name: true, phone: true } },
        driver: { select: { name: true, phone: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });

    const header = 'ID,Date,Passager,Tel Passager,Chauffeur,Tel Chauffeur,Départ,Arrivée,Budget,Prix Final,Statut\n';
    const rows = rides.map(r =>
      `"${r.id}","${r.createdAt.toISOString()}","${r.passenger?.name || ''}","${r.passenger?.phone || ''}","${r.driver?.name || ''}","${r.driver?.phone || ''}","${(r.pickupAddress || '').replace(/"/g, '""')}","${(r.dropoffAddress || '').replace(/"/g, '""')}",${r.passengerBudget},${r.finalPrice || ''},${r.status}`
    ).join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=courses_${new Date().toISOString().slice(0, 10)}.csv`);
    res.send('﻿' + header + rows);
  } catch (err) { next(err); }
};

const exportRevenueCSV = async (req, res, next) => {
  try {
    const payments = await prisma.subscriptionPayment.findMany({
      where: { status: 'SUCCESS' },
      include: {
        subscription: { include: { driver: { select: { name: true, phone: true } } } },
      },
      orderBy: { paidAt: 'desc' },
      take: 1000,
    });

    const header = 'ID,Date,Chauffeur,Téléphone,Plan,Montant,Référence\n';
    const rows = payments.map(p =>
      `"${p.id}","${p.paidAt?.toISOString() || ''}","${p.subscription?.driver?.name || ''}","${p.subscription?.driver?.phone || ''}",${p.plan},${p.amount},"${p.myNitaReference || ''}"`
    ).join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=revenus_${new Date().toISOString().slice(0, 10)}.csv`);
    res.send('﻿' + header + rows);
  } catch (err) { next(err); }
};

const getRecentActivity = async (req, res, next) => {
  try {
    const [recentRides, recentPayments, recentReviews] = await Promise.all([
      prisma.ride.findMany({
        select: { id: true, status: true, createdAt: true, passenger: { select: { name: true } }, pickupAddress: true },
        orderBy: { createdAt: 'desc' }, take: 5,
      }),
      prisma.subscriptionPayment.findMany({
        where: { status: 'SUCCESS' },
        select: { amount: true, plan: true, paidAt: true, subscription: { select: { driver: { select: { name: true } } } } },
        orderBy: { paidAt: 'desc' }, take: 5,
      }),
      prisma.driverReview.findMany({
        select: { score: true, createdAt: true, driver: { select: { name: true } }, passenger: { select: { name: true } } },
        orderBy: { createdAt: 'desc' }, take: 5,
      }),
    ]);

    const events = [
      ...recentRides.map(r => ({
        type: 'ride', time: r.createdAt,
        text: `${r.passenger?.name} a demandé une course depuis ${r.pickupAddress?.split(',')[0]}`,
        status: r.status,
      })),
      ...recentPayments.map(p => ({
        type: 'payment', time: p.paidAt,
        text: `${p.subscription?.driver?.name} a payé ${p.amount.toLocaleString()} F (${p.plan === 'WEEKLY' ? 'hebdo' : 'mensuel'})`,
      })),
      ...recentReviews.map(r => ({
        type: 'review', time: r.createdAt,
        text: `${r.passenger?.name} a noté ${r.driver?.name} ${'⭐'.repeat(r.score)}`,
      })),
    ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 10);

    res.json({ success: true, data: events });
  } catch (err) { next(err); }
};

/**
 * PATCH /admin/drivers/:id/approve - Approuver/refuser un chauffeur
 */
const approveDriver = async (req, res, next) => {
  try {
    const { approved, reason } = req.body;
    const driver = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!driver || driver.role !== 'DRIVER')
      return res.status(404).json({ success: false, message: 'Chauffeur non trouvé' });

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { isApproved: approved },
    });

    const { sendPush } = require('../services/push.service');
    if (approved) {
      sendPush(driver.id, '✅ Compte approuvé !', 'Félicitations ! Vous pouvez maintenant accepter des courses.', { type: 'ACCOUNT_APPROVED' });
    } else {
      sendPush(driver.id, '❌ Compte suspendu', reason || 'Votre compte a été suspendu. Contactez le support.', { type: 'ACCOUNT_REJECTED' });
    }

    res.json({ success: true, data: { isApproved: updated.isApproved }, message: `Chauffeur ${approved ? 'approuvé' : 'refusé'}` });
  } catch (err) { next(err); }
};

/**
 * GET /admin/map - Données temps réel pour la carte admin
 */
const getMapData = async (req, res, next) => {
  try {
    const [activeRides, activeDrivers, pendingRides] = await Promise.all([
      prisma.ride.findMany({
        where: { status: { in: ['ACCEPTED', 'STARTED'] } },
        select: {
          id: true, status: true, pickupLat: true, pickupLng: true,
          dropoffLat: true, dropoffLng: true,
          pickupAddress: true, dropoffAddress: true, finalPrice: true,
          passenger: { select: { name: true } },
          driver:    { select: { name: true, vehicle: true } },
          startedAt: true,
        },
      }),
      prisma.user.findMany({
        where: { role: 'DRIVER', isOnline: true },
        select: { id: true, name: true, rating: true, vehicle: true, totalTrips: true, lastLat: true, lastLng: true, isOnline: true },
      }),
      prisma.ride.count({ where: { status: 'PENDING' } }),
    ]);

    res.json({
      success: true,
      data: { activeRides, activeDrivers, pendingRides, timestamp: new Date() },
    });
  } catch (err) { next(err); }
};

/**
 * GET /admin/users — Liste tous les utilisateurs (passagers + chauffeurs + admins)
 */
const getUsers = async (req, res, next) => {
  try {
    const { role, search, page = 1, limit = 50 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const where = {};
    if (role && role !== 'all') where.role = role.toUpperCase();
    if (search) {
      where.OR = [
        { name:  { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where, skip, take: parseInt(limit),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, name: true, phone: true, email: true, role: true,
          isActive: true, isVerified: true, isOnline: true,
          rating: true, totalTrips: true, createdAt: true,
          wallet: { select: { balance: true } },
          vehicle: { select: { brand: true, model: true, type: true, plateNumber: true } },
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ success: true, data: { users, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) } });
  } catch (err) { next(err); }
};

/**
 * PATCH /admin/users/:id/toggle — Activer/désactiver un utilisateur
 */
const toggleUser = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    const updated = await prisma.user.update({ where: { id: req.params.id }, data: { isActive: !user.isActive } });
    res.json({ success: true, data: { isActive: updated.isActive } });
  } catch (err) { next(err); }
};

/**
 * POST /admin/dispatch — Créer une course admin directement
 */
const dispatchRide = async (req, res, next) => {
  try {
    const { passengerPhone, pickupAddress, dropoffAddress, pickupLat, pickupLng, dropoffLat, dropoffLng, budget, vehicleType } = req.body;

    if (!passengerPhone || !pickupAddress || !dropoffAddress || !budget) {
      return res.status(400).json({ success: false, message: 'Champs requis manquants' });
    }

    const passenger = await prisma.user.findUnique({ where: { phone: passengerPhone } });
    if (!passenger) return res.status(404).json({ success: false, message: `Aucun utilisateur trouvé avec le numéro ${passengerPhone}` });

    const ride = await prisma.ride.create({
      data: {
        passengerId:       passenger.id,
        pickupAddress,
        dropoffAddress,
        pickupLat:         parseFloat(pickupLat)  || 13.5137,
        pickupLng:         parseFloat(pickupLng)  || 2.1098,
        dropoffLat:        parseFloat(dropoffLat) || 13.52,
        dropoffLng:        parseFloat(dropoffLng) || 2.12,
        passengerBudget:   parseFloat(budget),
        vehicleTypeNeeded: vehicleType || 'SEDAN',
        status:            'PENDING',
      },
      include: { passenger: { select: { name: true, phone: true } } },
    });

    res.json({ success: true, data: ride, message: `Course créée pour ${passenger.name}` });
  } catch (err) { next(err); }
};

// GET /admin/analytics — Statistiques avancées des courses
const getAnalytics = async (req, res, next) => {
  try {
    const now = new Date();
    const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    // Toutes les courses des 30 derniers jours
    const rides = await prisma.ride.findMany({
      where: { createdAt: { gte: thirtyDaysAgo } },
      select: { status: true, createdAt: true, vehicleTypeNeeded: true, finalPrice: true, passengerBudget: true, distanceKm: true },
    });

    // Répartition par heure (0-23)
    const byHour = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0 }));
    // Répartition par jour de semaine (0=Dim, 1=Lun, ...)
    const byDay = [
      { day: 'Dim', count: 0 }, { day: 'Lun', count: 0 }, { day: 'Mar', count: 0 },
      { day: 'Mer', count: 0 }, { day: 'Jeu', count: 0 }, { day: 'Ven', count: 0 },
      { day: 'Sam', count: 0 },
    ];
    // Par type véhicule
    const byVehicle = {};
    // Prix moyen, taux conversion
    let totalFinal = 0, countFinal = 0;

    for (const ride of rides) {
      const d = new Date(ride.createdAt);
      byHour[d.getHours()].count++;
      byDay[d.getDay()].count++;
      if (ride.vehicleTypeNeeded) byVehicle[ride.vehicleTypeNeeded] = (byVehicle[ride.vehicleTypeNeeded] || 0) + 1;
      if (ride.finalPrice) { totalFinal += ride.finalPrice; countFinal++; }
    }

    const completed  = rides.filter(r => r.status === 'COMPLETED').length;
    const cancelled  = rides.filter(r => r.status === 'CANCELLED').length;
    const avgPrice   = countFinal > 0 ? Math.round(totalFinal / countFinal) : 0;
    const convRate   = rides.length > 0 ? Math.round((completed / rides.length) * 100) : 0;

    // Derniers 14 jours - volume quotidien
    const daily = [];
    for (let i = 13; i >= 0; i--) {
      const start = new Date(now); start.setDate(now.getDate() - i); start.setHours(0,0,0,0);
      const end = new Date(start); end.setDate(end.getDate() + 1);
      const dayRides = rides.filter(r => new Date(r.createdAt) >= start && new Date(r.createdAt) < end);
      daily.push({
        date: start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
        total: dayRides.length,
        completed: dayRides.filter(r => r.status === 'COMPLETED').length,
      });
    }

    res.json({
      success: true,
      data: {
        summary: { total: rides.length, completed, cancelled, avgPrice, convRate },
        byHour,
        byDay,
        byVehicle: Object.entries(byVehicle).map(([type, count]) => ({ type, count })),
        daily,
      },
    });
  } catch (err) { next(err); }
};

// GET /admin/subscriptions
const getSubscriptions = async (req, res, next) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const now = new Date();

    const where = {
      ...(status === 'active'  && { status: 'ACTIVE', endDate: { gt: now } }),
      ...(status === 'expired' && { OR: [{ status: 'EXPIRED' }, { status: 'ACTIVE', endDate: { lte: now } }] }),
      ...(status === 'cancelled' && { status: 'CANCELLED' }),
      driver: search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { phone: { contains: search } }] } : undefined,
    };

    const [subs, total, activeCount, expiredCount] = await Promise.all([
      prisma.subscription.findMany({
        where,
        include: {
          driver: { select: { id: true, name: true, phone: true, rating: true, vehicle: true } },
          payments: { orderBy: { paidAt: 'desc' }, take: 1 },
        },
        orderBy: { createdAt: 'desc' },
        skip, take: parseInt(limit),
      }),
      prisma.subscription.count({ where }),
      prisma.subscription.count({ where: { status: 'ACTIVE', endDate: { gt: now } } }),
      prisma.subscription.count({ where: { OR: [{ status: 'EXPIRED' }, { status: 'ACTIVE', endDate: { lte: now } }] } }),
    ]);

    res.json({
      success: true,
      data: {
        subscriptions: subs.map(s => ({
          ...s,
          daysLeft: s.endDate ? Math.max(0, Math.ceil((new Date(s.endDate) - now) / 86400000)) : 0,
          lastPayment: s.payments[0] || null,
        })),
        total, activeCount, expiredCount,
        pagination: { page: parseInt(page), limit: parseInt(limit), totalPages: Math.ceil(total / parseInt(limit)) },
      },
    });
  } catch (err) { next(err); }
};

// ── CREATE DRIVER ────────────────────────────────────────────
const createDriver = async (req, res, next) => {
  try {
    const { name, phone, email, password, vehicle } = req.body;
    if (!name?.trim() || !phone?.trim())
      return res.status(400).json({ success: false, message: 'Nom et téléphone requis' });

    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) return res.status(409).json({ success: false, message: 'Ce numéro est déjà utilisé' });

    const user = await prisma.user.create({
      data: {
        phone, name: name.trim(), role: 'DRIVER',
        isVerified: true, isActive: true, isApproved: true,
        ...(email?.trim() && { email: email.trim() }),
        ...(password && { password: await bcrypt.hash(password, 12) }),
      },
    });
    await prisma.wallet.create({ data: { userId: user.id } });

    if (vehicle?.brand) {
      await prisma.vehicle.create({
        data: {
          driverId: user.id,
          type: vehicle.type || 'SEDAN',
          brand: vehicle.brand,
          model: vehicle.model || '',
          plateNumber: vehicle.plateNumber || `TMP-${Date.now()}`,
          color: vehicle.color || '',
          year: parseInt(vehicle.year) || new Date().getFullYear(),
        },
      });
    }

    const { password: _p, ...safe } = user;
    res.status(201).json({ success: true, data: safe });
  } catch (err) { next(err); }
};

// ── UPDATE DRIVER ────────────────────────────────────────────
const updateDriver = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, phone, email, vehicle } = req.body;

    if (phone) {
      const dup = await prisma.user.findFirst({ where: { phone, NOT: { id } } });
      if (dup) return res.status(409).json({ success: false, message: 'Ce numéro est déjà utilisé' });
    }

    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(name?.trim() && { name: name.trim() }),
        ...(phone?.trim() && { phone: phone.trim() }),
        ...(email !== undefined && { email: email?.trim() || null }),
      },
    });

    if (vehicle) {
      const existingV = await prisma.vehicle.findUnique({ where: { driverId: id } });
      if (existingV) {
        await prisma.vehicle.update({
          where: { driverId: id },
          data: {
            ...(vehicle.brand && { brand: vehicle.brand }),
            ...(vehicle.model !== undefined && { model: vehicle.model }),
            ...(vehicle.plateNumber && { plateNumber: vehicle.plateNumber }),
            ...(vehicle.color !== undefined && { color: vehicle.color }),
            ...(vehicle.type && { type: vehicle.type }),
            ...(vehicle.year && { year: parseInt(vehicle.year) }),
          },
        });
      } else if (vehicle.brand) {
        await prisma.vehicle.create({
          data: {
            driverId: id, type: vehicle.type || 'SEDAN',
            brand: vehicle.brand, model: vehicle.model || '',
            plateNumber: vehicle.plateNumber || `TMP-${Date.now()}`,
            color: vehicle.color || '',
            year: parseInt(vehicle.year) || new Date().getFullYear(),
          },
        });
      }
    }

    const { password: _p, ...safe } = user;
    res.json({ success: true, data: safe });
  } catch (err) { next(err); }
};

// ── CREATE USER ──────────────────────────────────────────────
const createUser = async (req, res, next) => {
  try {
    const { name, phone, email, role, password } = req.body;
    if (!name?.trim() || !phone?.trim())
      return res.status(400).json({ success: false, message: 'Nom et téléphone requis' });

    const safeRole = ['PASSENGER', 'DRIVER', 'ADMIN'].includes(role) ? role : 'PASSENGER';
    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) return res.status(409).json({ success: false, message: 'Ce numéro est déjà utilisé' });

    const user = await prisma.user.create({
      data: {
        phone, name: name.trim(), role: safeRole,
        isVerified: true, isActive: true,
        ...(email?.trim() && { email: email.trim() }),
        ...(password && { password: await bcrypt.hash(password, 12) }),
      },
    });
    if (safeRole === 'DRIVER') await prisma.wallet.create({ data: { userId: user.id } });

    const { password: _p, ...safe } = user;
    res.status(201).json({ success: true, data: safe });
  } catch (err) { next(err); }
};

// ── UPDATE USER ──────────────────────────────────────────────
const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, phone, email, role } = req.body;

    if (phone) {
      const dup = await prisma.user.findFirst({ where: { phone, NOT: { id } } });
      if (dup) return res.status(409).json({ success: false, message: 'Ce numéro est déjà utilisé' });
    }
    const safeRole = role && ['PASSENGER', 'DRIVER', 'ADMIN'].includes(role) ? role : undefined;

    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(name?.trim() && { name: name.trim() }),
        ...(phone?.trim() && { phone: phone.trim() }),
        ...(email !== undefined && { email: email?.trim() || null }),
        ...(safeRole && { role: safeRole }),
      },
    });
    const { password: _p, ...safe } = user;
    res.json({ success: true, data: safe });
  } catch (err) { next(err); }
};

// ── DELETE USER (cascade) ────────────────────────────────────
const deleteUserById = async (req, res, next) => {
  try {
    const { id } = req.params;

    await prisma.$transaction(async (tx) => {
      // Pas de FK — supprimables en premier
      await tx.otpCode.deleteMany({ where: { userId: id } });
      await tx.pushToken.deleteMany({ where: { userId: id } });
      await tx.emergencyContact.deleteMany({ where: { userId: id } });
      await tx.promoUsage.deleteMany({ where: { userId: id } });
      await tx.favoriteDriver.deleteMany({ where: { OR: [{ passengerId: id }, { driverId: id }] } });
      await tx.sOSAlert.deleteMany({ where: { userId: id } });
      await tx.driverDocument.deleteMany({ where: { driverId: id } });
      await tx.scheduledRide.deleteMany({ where: { passengerId: id } });

      // Abonnements
      const subs = await tx.subscription.findMany({ where: { driverId: id }, select: { id: true } });
      if (subs.length) {
        await tx.subscriptionPayment.deleteMany({ where: { subscriptionId: { in: subs.map(s => s.id) } } });
        await tx.subscription.deleteMany({ where: { driverId: id } });
      }

      // Offres du chauffeur + nullifier ses courses comme chauffeur
      await tx.offer.deleteMany({ where: { driverId: id } });
      await tx.ride.updateMany({ where: { driverId: id }, data: { driverId: null } });

      // Courses comme passager → cascade
      const myRides = await tx.ride.findMany({ where: { passengerId: id }, select: { id: true } });
      const rideIds = myRides.map(r => r.id);
      if (rideIds.length) {
        await tx.message.deleteMany({ where: { rideId: { in: rideIds } } });
        await tx.rating.deleteMany({ where: { rideId: { in: rideIds } } });
        await tx.driverReview.deleteMany({ where: { rideId: { in: rideIds } } });
        await tx.offer.deleteMany({ where: { rideId: { in: rideIds } } });
        await tx.ride.deleteMany({ where: { id: { in: rideIds } } });
      }

      // Ratings / reviews / messages restants
      await tx.rating.deleteMany({ where: { OR: [{ raterId: id }, { ratedId: id }] } });
      await tx.driverReview.deleteMany({ where: { OR: [{ driverId: id }, { passengerId: id }] } });
      await tx.message.deleteMany({ where: { senderId: id } });

      // Wallet
      const wallet = await tx.wallet.findUnique({ where: { userId: id }, select: { id: true } });
      if (wallet) {
        await tx.walletTransaction.deleteMany({ where: { walletId: wallet.id } });
        await tx.wallet.delete({ where: { id: wallet.id } });
      }

      await tx.vehicle.deleteMany({ where: { driverId: id } });
      await tx.user.delete({ where: { id } });
    }, { timeout: 30000 });

    res.json({ success: true, message: 'Utilisateur supprimé définitivement' });
  } catch (err) { next(err); }
};

module.exports = {
  getDashboard, getDrivers, getRides, toggleDriver, approveDriver, hideReview,
  getRevenue, getReviews, getRevenueDetails, exportRidesCSV, exportRevenueCSV,
  getRecentActivity, getMapData, getSubscriptions, getAnalytics,
  getUsers, toggleUser, dispatchRide,
  createDriver, updateDriver, createUser, updateUser, deleteUserById,
};
