const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { askChatbot } = require('../controllers/chatbot.controller');

router.post('/ask', authenticate, askChatbot);

module.exports = router;
