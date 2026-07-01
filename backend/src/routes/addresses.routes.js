const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { getAddresses, upsertAddress, deleteAddress } = require('../controllers/addresses.controller');

router.use(apiLimiter, authenticate);

router.get('/',       getAddresses);
router.put('/',       upsertAddress);
router.delete('/:id', deleteAddress);

module.exports = router;
