const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { createScheduled, getMyScheduled, cancelScheduled } = require('../controllers/scheduled.controller');

router.use(authenticate);

router.post('/',              createScheduled);
router.get('/',               getMyScheduled);
router.patch('/:id/cancel',   cancelScheduled);

module.exports = router;
