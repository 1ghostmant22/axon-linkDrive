const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const { sendPushToMany } = require('../services/push.service');

const broadcastPush = async (req, res, next) => {
  try {
    const { title, body, target = 'ALL' } = req.body;
    if (!title || !body) return res.status(400).json({ success: false, message: 'title et body requis' });

    const roleFilter = target === 'DRIVERS' ? { role: 'DRIVER' } : target === 'PASSENGERS' ? { role: 'PASSENGER' } : {};
    const users = await prisma.user.findMany({ where: roleFilter, select: { id: true } });
    const userIds = users.map(u => u.id);

    await sendPushToMany(userIds, title, body, { type: 'broadcast' });

    // Sauvegarder l'annonce en parallèle
    await prisma.announcement.create({
      data: {
        title, body,
        target: target === 'DRIVERS' ? 'DRIVERS' : target === 'PASSENGERS' ? 'PASSENGERS' : 'ALL',
        senderId: req.user.id,
      },
    }).catch(() => {});

    res.json({ success: true, message: `Notification envoyée à ${userIds.length} utilisateur(s)`, count: userIds.length });
  } catch (err) { next(err); }
};

const registerToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ success: false, message: 'Token requis' });

    const existing = await prisma.pushToken.findUnique({ where: { token } });
    if (existing) {
      if (existing.userId !== req.user.id) {
        await prisma.pushToken.update({ where: { token }, data: { userId: req.user.id } });
      }
      return res.json({ success: true, message: 'Token mis à jour' });
    }

    await prisma.pushToken.create({ data: { userId: req.user.id, token } });
    res.json({ success: true, message: 'Token enregistré' });
  } catch (err) { next(err); }
};

const removeToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ success: false, message: 'Token requis' });
    await prisma.pushToken.deleteMany({ where: { token, userId: req.user.id } });
    res.json({ success: true, message: 'Token supprimé' });
  } catch (err) { next(err); }
};

module.exports = { registerToken, removeToken, broadcastPush };
