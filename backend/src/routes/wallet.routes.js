const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { withdrawalLimiter } = require('../middlewares/rateLimiter');
const { getWallet, requestWithdrawal, withdrawalCallback, getEarnings } = require('../controllers/wallet.controller');

router.get('/',               authenticate, getWallet);
router.get('/earnings',       authenticate, getEarnings);
router.post('/withdraw',      authenticate, withdrawalLimiter, requestWithdrawal);
router.post('/withdrawal/callback', withdrawalCallback);

module.exports = router;
