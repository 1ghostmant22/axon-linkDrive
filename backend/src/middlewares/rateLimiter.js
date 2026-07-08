const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const Redis = require('ioredis');
const { RedisStore } = require('rate-limit-redis');

let redisClient;

function getStore(prefix) {
  if (process.env.NODE_ENV === 'test') return undefined;
  if (!process.env.REDIS_URL) return undefined;
  if (!redisClient) {
    redisClient = new Redis(process.env.REDIS_URL, {
      // Échoue immédiatement si Redis est indisponible (pas de retry infini)
      maxRetriesPerRequest: 0,
      retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      connectTimeout: 2000,
      lazyConnect: false,
    });
    redisClient.on('error', () => {});
  }
  return new RedisStore({
    sendCommand: async (...args) => {
      const [command, ...rest] = args;
      return redisClient[command.toLowerCase()](...rest);
    },
    prefix: `rl:${prefix}:`,
  });
}

// 5 OTP / 10 min par numéro ou IP
const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.body?.phone || ipKeyGenerator(req),
  store: getStore('otp'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de codes OTP demandés. Attendez 10 minutes.' },
});

// 5 tentatives de connexion / 15 min par phone+IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => `${ipKeyGenerator(req)}:${req.body?.phone || ''}`,
  store: getStore('login'),
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives de connexion. Attendez 15 minutes.' },
});

// 10 offres / min
const offerLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  store: getStore('offer'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Trop d'offres envoyées. Ralentissez." },
});

// 3 retraits / heure
const withdrawalLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  store: getStore('withdrawal'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Maximum 3 retraits par heure.' },
});

// 3 paiements / minute
const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 3,
  store: getStore('payment'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de tentatives de paiement. Attendez 1 minute.' },
});

// 200 requêtes / 15 min global
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  store: getStore('api'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Trop de requêtes. Réessayez plus tard.' },
});

module.exports = { otpLimiter, loginLimiter, offerLimiter, withdrawalLimiter, paymentLimiter, apiLimiter };
