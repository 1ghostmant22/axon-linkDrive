const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('./push.service');
const prisma = new PrismaClient();

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Toutes les heures

function startSubscriptionReminder() {
  setInterval(async () => {
    try {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(23, 59, 59, 999);

      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);

      // Abonnements qui expirent dans les 24h
      const expiringSoon = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          endDate: { gt: now, lt: tomorrow },
        },
        include: { driver: { select: { id: true, name: true } } },
      });

      for (const sub of expiringSoon) {
        const hoursLeft = Math.round((new Date(sub.endDate) - now) / (1000 * 60 * 60));
        const planLabel = sub.plan === 'WEEKLY' ? 'hebdomadaire' : 'mensuel';

        sendPush(
          sub.driverId,
          '⚠️ Abonnement bientôt expiré !',
          `Votre abonnement ${planLabel} expire dans ${hoursLeft}h. Renouvelez maintenant pour continuer à recevoir des courses.`,
          { type: 'SUBSCRIPTION_EXPIRING' }
        );
      }

      // Abonnements expirés aujourd'hui — marquer comme EXPIRED
      await prisma.subscription.updateMany({
        where: {
          status: 'ACTIVE',
          endDate: { lt: now },
        },
        data: { status: 'EXPIRED' },
      });

      // Notifier les expirés du jour
      const justExpired = await prisma.subscription.findMany({
        where: {
          status: 'EXPIRED',
          endDate: { gte: todayStart, lt: now },
        },
        select: { driverId: true },
      });

      for (const sub of justExpired) {
        sendPush(
          sub.driverId,
          '🔴 Abonnement expiré',
          'Votre abonnement a expiré. Renouvelez pour continuer à recevoir des courses.',
          { type: 'SUBSCRIPTION_EXPIRED' }
        );
      }

      if (expiringSoon.length > 0 || justExpired.length > 0) {
        console.log(`[Subscription] ${expiringSoon.length} rappel(s), ${justExpired.length} expiré(s)`);
      }
    } catch (err) {
      console.error('[Subscription Reminder]', err.message);
    }
  }, CHECK_INTERVAL_MS);
}

module.exports = { startSubscriptionReminder };
