const Sentry = require('../instrument');

const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${err.message}`);
  Sentry.captureException(err, { extra: { path: req.originalUrl, method: req.method, userId: req.user?.id } });
  if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Cette valeur existe deja' });
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Erreur interne' : err.message
  });
};
module.exports = { errorHandler };
