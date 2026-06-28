const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('./push.service');
const prisma = new PrismaClient();

const RIDE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const CHECK_INTERVAL_MS = 30 * 1000;   // Vérifier toutes les 30s

let io = null;

function startRideTimeoutChecker(socketIO) {
  io = socketIO;

  setInterval(async () => {
    try {
      const cutoff = new Date(Date.now() - RIDE_TIMEOUT_MS);

      const expiredRides = await prisma.ride.findMany({
        where: {
          status: 'PENDING',
          createdAt: { lt: cutoff },
        },
        select: { id: true, passengerId: true },
      });

      if (expiredRides.length === 0) return;

      await prisma.ride.updateMany({
        where: { id: { in: expiredRides.map(r => r.id) } },
        data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: 'Aucun chauffeur disponible (timeout)' },
      });

      // Expirer les offres associées
      await prisma.offer.updateMany({
        where: { rideId: { in: expiredRides.map(r => r.id) }, status: { in: ['PENDING', 'COUNTER_OFFERED'] } },
        data: { status: 'EXPIRED' },
      });

      // Notifier les passagers
      for (const ride of expiredRides) {
        if (io) {
          io.to(`ride:${ride.id}`).emit('ride:expired', { rideId: ride.id });
        }
        sendPush(
          ride.passengerId,
          '⏰ Course expirée',
          'Aucun chauffeur n\'a répondu à temps. Réessayez.',
          { type: 'RIDE_EXPIRED', rideId: ride.id }
        );
      }

      if (expiredRides.length > 0) {
        console.log(`[Timeout] ${expiredRides.length} course(s) expirée(s)`);
      }
    } catch (err) {
      console.error('[Timeout] Erreur:', err.message);
    }
  }, CHECK_INTERVAL_MS);
}

module.exports = { startRideTimeoutChecker };
