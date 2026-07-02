const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { getLatestAnnouncement } = require('../controllers/announcements.controller');

router.get('/latest', authenticate, getLatestAnnouncement);

module.exports = router;
