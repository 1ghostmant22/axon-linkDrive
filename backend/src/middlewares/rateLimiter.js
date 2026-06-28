const rateLimit = require('express-rate-limit');

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.body?.phone || req.ip,
  message: { success: false, message: 'Trop de codes OTP demandés. Attendez 10 minutes.' },
});

const offerLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { success: false, message: 'Trop d\'offres envoyées. Ralentissez.' },
});

const withdrawalLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: { success: false, message: 'Maximum 3 retraits par heure.' },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: { success: false, message: 'Trop de requêtes. Réessayez plus tard.' },
});

module.exports = { otpLimiter, offerLimiter, withdrawalLimiter, apiLimiter };
