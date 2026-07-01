const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { getDriverStats } = require('../controllers/driverStats.controller');

router.use(apiLimiter, authenticate);
router.get('/', requireRole('DRIVER'), getDriverStats);

module.exports = router;
