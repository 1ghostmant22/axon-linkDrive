const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { sendPush, sendPushToMany } = require('../services/push.service');
const prisma = new PrismaClient();
let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling']
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (!token) return next(new Error('Token manquant'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      next();
    } catch { next(new Error('Token invalide')); }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);

    socket.on('driver:online', async ({ lat, lng }) => {
      socket.driverLat = lat;
      socket.driverLng = lng;
      await prisma.user.update({
        where: { id: socket.userId },
        data: { isOnline: true, lastLat: lat || null, lastLng: lng || null },
      });
      socket.join('drivers:available');
    });

    socket.on('driver:offline', async () => {
      await prisma.user.update({ where: { id: socket.userId }, data: { isOnline: false } }).catch(() => {});
      socket.leave('drivers:available');
    });

    socket.on('driver:location', ({ lat, lng, rideId }) => {
      socket.driverLat = lat;
      socket.driverLng = lng;
      prisma.user.update({ where: { id: socket.userId }, data: { lastLat: lat, lastLng: lng } }).catch(() => {});
      if (rideId) io.to(`ride:${rideId}`).emit('driver:position', { lat, lng, driverId: socket.userId });
    });

    socket.on('ride:created', async ({ rideId }) => {
      socket.join(`ride:${rideId}`);
      io.to('drivers:available').emit('ride:new', { rideId });

      // Push aux chauffeurs actifs
      try {
        const ride = await prisma.ride.findUnique({
          where: { id: rideId },
          select: { passengerBudget: true, pickupAddress: true, passenger: { select: { name: true } } },
        });
        const activeDrivers = await prisma.user.findMany({
          where: { role: 'DRIVER', isActive: true, id: { not: socket.userId } },
          select: { id: true },
        });
        if (ride && activeDrivers.length > 0) {
          sendPushToMany(
            activeDrivers.map(d => d.id),
            '🚗 Nouvelle course !',
            `${ride.passenger.name} · ${ride.pickupAddress?.split(',')[0]} · ${ride.passengerBudget} FCFA`,
            { type: 'NEW_RIDE', rideId }
          );
        }
      } catch (err) { console.error('[Push] ride:created error:', err.message); }
    });

    socket.on('ride:join', ({ rideId }) => socket.join(`ride:${rideId}`));

    socket.on('ride:started',   ({ rideId }) => io.to(`ride:${rideId}`).emit('ride:started',   { rideId }));
    socket.on('ride:completed', ({ rideId }) => io.to(`ride:${rideId}`).emit('ride:completed', { rideId }));

    // Chat temps réel
    socket.on('chat:send', async ({ rideId, text }) => {
      if (!text?.trim() || !rideId) return;
      try {
        const message = await prisma.message.create({
          data: { rideId, senderId: socket.userId, text: text.trim() },
          include: { sender: { select: { id: true, name: true, role: true } } },
        });
        io.to(`ride:${rideId}`).emit('chat:message', message);

        // Push à l'autre partie
        const ride = await prisma.ride.findUnique({ where: { id: rideId }, select: { passengerId: true, driverId: true } });
        if (ride) {
          const recipientId = socket.userId === ride.passengerId ? ride.driverId : ride.passengerId;
          if (recipientId) {
            sendPush(recipientId, `💬 ${message.sender.name}`, text.trim().slice(0, 100), { type: 'CHAT_MESSAGE', rideId });
          }
        }
      } catch (err) { console.error('[Socket] chat:send error:', err.message); }
    });

    socket.on('disconnect', async () => {
      if (socket.userRole === 'DRIVER') {
        // isOnline reflète la connexion temps réel ; isActive est le statut du compte
        // (géré par l'admin) et ne doit jamais être modifié par une simple déconnexion.
        await prisma.user.update({ where: { id: socket.userId }, data: { isOnline: false } }).catch(() => {});
      }
    });
  });
  return io;
};

const NO_OP_IO = { to: () => NO_OP_IO, in: () => NO_OP_IO, emit: () => {}, on: () => {} };
const getIO = () => io || NO_OP_IO;
module.exports = { initSocket, getIO };
