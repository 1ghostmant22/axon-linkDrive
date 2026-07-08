const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { withdrawalLimiter, paymentLimiter } = require('../middlewares/rateLimiter');
const { validate } = require('../middlewares/validate');
const { topupValidators, withdrawalValidators } = require('../validators/wallet.validator');
const {
  getWallet, requestWithdrawal, withdrawalCallback,
  getEarnings, topupWallet, topupCallback, getBalance,
} = require('../controllers/wallet.controller');

router.get('/',                   authenticate, getWallet);
router.get('/earnings',           authenticate, getEarnings);
router.get('/balance',            authenticate, getBalance);
router.post('/withdraw',          authenticate, withdrawalLimiter, withdrawalValidators, validate, requestWithdrawal);
router.post('/topup',             authenticate, paymentLimiter,   topupValidators,       validate, topupWallet);
router.post('/topup/callback',    topupCallback);       // webhook MyNita — pas d'auth JWT
router.post('/withdrawal/callback', withdrawalCallback); // webhook MyNita — pas d'auth JWT

module.exports = router;
