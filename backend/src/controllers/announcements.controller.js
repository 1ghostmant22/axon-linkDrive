const { PrismaClient } = require('@prisma/client');
const { sendPushToMany } = require('../services/push.service');
const prisma = new PrismaClient();

// POST /admin/announcements — Envoyer une annonce
const sendAnnouncement = async (req, res, next) => {
  try {
    const { title, body, target } = req.body;
    if (!title || !body) return res.status(400).json({ success: false, message: 'Titre et contenu requis' });
    const validTargets = ['ALL', 'DRIVERS', 'PASSENGERS'];
    if (target && !validTargets.includes(target)) return res.status(400).json({ success: false, message: 'Cible invalide' });

    const announcement = await prisma.announcement.create({
      data: { title, body, target: target || 'ALL', sentBy: req.user.id },
    });

    let userFilter = {};
    if (target === 'DRIVERS') userFilter = { role: 'DRIVER' };
    else if (target === 'PASSENGERS') userFilter = { role: 'PASSENGER' };

    const users = await prisma.user.findMany({
      where: { ...userFilter, isActive: true, id: { not: req.user.id } },
      select: { id: true },
    });

    if (users.length > 0) {
      sendPushToMany(users.map(u => u.id), `📢 ${title}`, body, { type: 'ANNOUNCEMENT', announcementId: announcement.id });
    }

    res.status(201).json({ success: true, data: { ...announcement, recipientCount: users.length } });
  } catch (err) { next(err); }
};

// GET /admin/announcements — Liste des annonces
const getAnnouncements = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const [announcements, total] = await Promise.all([
      prisma.announcement.findMany({
        orderBy: { sentAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.announcement.count(),
    ]);

    const enriched = await Promise.all(announcements.map(async (a) => {
      const sender = await prisma.user.findUnique({ where: { id: a.sentBy }, select: { name: true } });
      return { ...a, senderName: sender?.name || 'Admin' };
    }));

    res.json({ success: true, data: { announcements: enriched, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (err) { next(err); }
};

// GET /announcements/latest — Dernière annonce destinée à l'utilisateur (mobile)
const getLatestAnnouncement = async (req, res, next) => {
  try {
    const role = req.user?.role || 'PASSENGER';
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const ann = await prisma.announcement.findFirst({
      where: {
        sentAt: { gte: sevenDaysAgo },
        OR: [
          { target: 'ALL' },
          { target: role === 'DRIVER' ? 'DRIVERS' : 'PASSENGERS' },
        ],
      },
      orderBy: { sentAt: 'desc' },
    });

    res.json({ success: true, data: ann || null });
  } catch (err) { next(err); }
};

module.exports = { sendAnnouncement, getAnnouncements, getLatestAnnouncement };
