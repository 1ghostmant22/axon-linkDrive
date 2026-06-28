const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { getDashboard, getDrivers, getRides, toggleDriver, hideReview, getRevenue, getReviews, getRevenueDetails, exportRidesCSV, exportRevenueCSV, getRecentActivity } = require('../controllers/admin.controller');

router.use(apiLimiter, authenticate, requireRole('ADMIN'));

router.get('/dashboard',            getDashboard);
router.get('/drivers',              getDrivers);
router.get('/rides',                getRides);
router.get('/revenue',              getRevenue);
router.get('/revenue/details',      getRevenueDetails);
router.get('/reviews',              getReviews);
router.patch('/drivers/:id/toggle', toggleDriver);
router.delete('/reviews/:id',       hideReview);
router.get('/export/rides',         exportRidesCSV);
router.get('/export/revenue',       exportRevenueCSV);
router.get('/activity',             getRecentActivity);

module.exports = router;
