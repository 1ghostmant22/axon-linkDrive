const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Token requis' });
    }
    const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || !user.isActive) return res.status(401).json({ success: false, message: 'Compte inactif' });
    req.user = user;
    next();
  } catch { res.status(401).json({ success: false, message: 'Token invalide' }); }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, message: 'Acces refuse' });
  next();
};

module.exports = { authenticate, requireRole };

// Middleware abonnement actif (bloquer chauffeur sans abonnement)
const requireActiveSubscription = async (req, res, next) => {
  const { hasActiveSubscription } = require('../controllers/subscription.controller');
  if (req.user.role !== 'DRIVER') return next();
  const active = await hasActiveSubscription(req.user.id);
  if (!active) {
    return res.status(403).json({
      success: false,
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'Abonnement requis pour accéder aux courses',
    });
  }
  next();
};

module.exports = { authenticate, requireRole, requireActiveSubscription };
