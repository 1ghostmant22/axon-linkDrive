const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { createPromo, listPromos, togglePromo, validatePromo, applyPromo } = require('../controllers/promo.controller');

// Admin
router.get('/admin',            authenticate, requireRole('ADMIN'), listPromos);
router.post('/admin',           authenticate, requireRole('ADMIN'), createPromo);
router.patch('/admin/:id/toggle', authenticate, requireRole('ADMIN'), togglePromo);

// Mobile
router.post('/validate', authenticate, validatePromo);
router.post('/apply',    authenticate, applyPromo);

module.exports = router;
