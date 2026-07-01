const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { createRide, getRide, cancelRide, startRide, completeRide, getNearbyRides, getMyRides, getMyDriverRides, estimateRide } = require('../controllers/rides.controller');

router.post('/',                  authenticate, createRide);
router.get('/estimate',           authenticate, estimateRide);
router.get('/nearby',             authenticate, getNearbyRides);
router.get('/my-rides',           authenticate, getMyRides);
router.get('/my-driver-rides',    authenticate, getMyDriverRides);
router.get('/:id',                authenticate, getRide);
router.patch('/:id/cancel',       authenticate, cancelRide);
router.patch('/:id/start',        authenticate, startRide);
router.patch('/:id/complete',     authenticate, completeRide);

module.exports = router;
