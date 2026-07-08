const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { verifyFirebaseToken } = require('../services/firebase.service');
const prisma = new PrismaClient();

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Token requis' });
    }
    const token = authHeader.slice(7);

    // Essaie notre JWT en premier
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
      if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: 'Compte inactif ou introuvable' });
      }
      req.user = user;
      return next();
    } catch (jwtErr) {
      // Pas notre JWT — on essaie Firebase
    }

    // Essaie Firebase ID token
    try {
      const decoded = await verifyFirebaseToken(token);
      const user = await prisma.user.findFirst({ where: { firebaseUid: decoded.uid } });
      if (!user || !user.isActive) {
        return res.status(401).json({ success: false, message: 'Compte Firebase non lié ou inactif' });
      }
      req.user = user;
      return next();
    } catch {
      return res.status(401).json({ success: false, message: 'Token invalide ou expiré' });
    }
  } catch {
    res.status(401).json({ success: false, message: 'Erreur d\'authentification' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Accès refusé' });
  }
  next();
};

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
