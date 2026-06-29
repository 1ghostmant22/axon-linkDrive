const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { getPublicSettings } = require('../controllers/settings.controller');

router.get('/public', authenticate, getPublicSettings);

module.exports = router;
