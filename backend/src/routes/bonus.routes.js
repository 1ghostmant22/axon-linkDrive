const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { getActiveCampaigns, adminGetCampaigns, adminCreateCampaign, adminToggleCampaign, adminPayBonus } = require('../controllers/bonus.controller');

router.use(apiLimiter, authenticate);

router.get('/campaigns',                       getActiveCampaigns);
router.get('/admin/campaigns',                 requireRole('ADMIN'), adminGetCampaigns);
router.post('/admin/campaigns',                requireRole('ADMIN'), adminCreateCampaign);
router.patch('/admin/campaigns/:id/toggle',    requireRole('ADMIN'), adminToggleCampaign);
router.post('/admin/pay',                      requireRole('ADMIN'), adminPayBonus);

module.exports = router;
