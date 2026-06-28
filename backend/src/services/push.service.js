const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

async function sendPush(userId, title, body, data = {}) {
  const tokens = await prisma.pushToken.findMany({ where: { userId } });
  if (tokens.length === 0) return;

  const messages = tokens.map(t => ({
    to: t.token,
    title,
    body,
    data,
    sound: 'default',
    priority: 'high',
    channelId: 'default',
  }));

  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(messages),
    });
    const result = await res.json();

    // Nettoyer les tokens invalides
    if (result.data) {
      result.data.forEach(async (ticket, i) => {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          await prisma.pushToken.deleteMany({ where: { token: tokens[i].token } }).catch(() => {});
        }
      });
    }
  } catch (err) {
    console.error('[Push] Erreur envoi:', err.message);
  }
}

async function sendPushToMany(userIds, title, body, data = {}) {
  if (!userIds || userIds.length === 0) return;

  const tokens = await prisma.pushToken.findMany({
    where: { userId: { in: userIds } },
  });
  if (tokens.length === 0) return;

  const messages = tokens.map(t => ({
    to: t.token,
    title,
    body,
    data,
    sound: 'default',
    priority: 'high',
    channelId: 'default',
  }));

  // Expo accepte max 100 notifications par requête
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(chunk),
      });
    } catch (err) {
      console.error('[Push] Erreur batch:', err.message);
    }
  }
}

module.exports = { sendPush, sendPushToMany };
