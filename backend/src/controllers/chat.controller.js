const { PrismaClient } = require('@prisma/client');
const { getIO } = require('../socket');
const { sendPush } = require('../services/push.service');
const prisma = new PrismaClient();

const getMessages = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.passengerId !== req.user.id && ride.driverId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    const messages = await prisma.message.findMany({
      where: { rideId },
      include: { sender: { select: { id: true, name: true, role: true } } },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    res.json({ success: true, data: messages });
  } catch (err) { next(err); }
};

const sendMessage = async (req, res, next) => {
  try {
    const { rideId } = req.params;
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ success: false, message: 'Message vide' });

    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride) return res.status(404).json({ success: false, message: 'Course non trouvée' });
    if (ride.passengerId !== req.user.id && ride.driverId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Non autorisé' });
    }

    const message = await prisma.message.create({
      data: { rideId, senderId: req.user.id, text: text.trim() },
      include: { sender: { select: { id: true, name: true, role: true } } },
    });

    // Émettre via socket à la room de la course
    getIO().to(`ride:${rideId}`).emit('chat:message', message);

    // Push à l'autre partie
    const recipientId = req.user.id === ride.passengerId ? ride.driverId : ride.passengerId;
    if (recipientId) {
      const senderName = message.sender.name || 'Utilisateur';
      sendPush(recipientId, `💬 ${senderName}`, text.trim().slice(0, 100), { type: 'CHAT_MESSAGE', rideId });
    }

    res.status(201).json({ success: true, data: message });
  } catch (err) { next(err); }
};

module.exports = { getMessages, sendMessage };
