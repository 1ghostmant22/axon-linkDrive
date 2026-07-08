const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { analyzeDocument, getAnalysisReport, markReviewed } = require('../controllers/licenseDetection.controller');

// Toutes ces routes sont réservées aux admins
router.use(apiLimiter, authenticate, requireRole('ADMIN'));

// GET  /api/v1/admin/license-detection/report
// Liste tous les permis avec leur score de risque
router.get('/report', getAnalysisReport);

// POST /api/v1/admin/license-detection/analyze/:driverId
// Lance l'analyse du permis d'un chauffeur spécifique
router.post('/analyze/:driverId', analyzeDocument);

// PATCH /api/v1/admin/license-detection/:driverId/review
// Approuver ou rejeter manuellement un permis
router.patch('/:driverId/review', markReviewed);

module.exports = router;
