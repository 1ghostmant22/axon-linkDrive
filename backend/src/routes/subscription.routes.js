const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { getMySubscription, initiateSubscription, myNitaCallback, verifyPayment } = require('../controllers/subscription.controller');

router.get('/me',                   authenticate, requireRole('DRIVER'), getMySubscription);
router.post('/initiate',            authenticate, requireRole('DRIVER'), initiateSubscription);
router.post('/verify/:paymentId',   authenticate, verifyPayment);
// Webhook public (appelé par MyNita, pas d'auth JWT)
router.post('/callback/mynita',     myNitaCallback);

module.exports = router;
