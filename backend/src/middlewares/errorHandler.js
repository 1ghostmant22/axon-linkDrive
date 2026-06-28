const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${err.message}`);
  if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Cette valeur existe deja' });
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Erreur interne' : err.message
  });
};
module.exports = { errorHandler };
