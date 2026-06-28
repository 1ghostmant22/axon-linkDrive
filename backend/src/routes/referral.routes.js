const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { getMyReferral, applyReferralCode } = require('../controllers/referral.controller');

router.get('/me',     authenticate, getMyReferral);
router.post('/apply', authenticate, applyReferralCode);

module.exports = router;
