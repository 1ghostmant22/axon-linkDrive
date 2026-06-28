const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { registerToken, removeToken } = require('../controllers/push.controller');

router.post('/register', authenticate, registerToken);
router.post('/remove',   authenticate, removeToken);

module.exports = router;
