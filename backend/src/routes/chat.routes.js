const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { getMessages, sendMessage } = require('../controllers/chat.controller');

router.get('/:rideId/messages',  authenticate, getMessages);
router.post('/:rideId/messages', authenticate, sendMessage);

module.exports = router;
