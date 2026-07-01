const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { createDispute, getMyDisputes, adminGetDisputes, adminResolveDispute } = require('../controllers/disputes.controller');

router.use(apiLimiter, authenticate);

router.post('/',    createDispute);
router.get('/mine', getMyDisputes);

router.get('/',           requireRole('ADMIN'), adminGetDisputes);
router.patch('/:id',      requireRole('ADMIN'), adminResolveDispute);

module.exports = router;
