const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { paymentLimiter } = require('../middlewares/rateLimiter');
const { validate } = require('../middlewares/validate');
const { createRideValidators, payRideValidators, nearbyRidesValidators } = require('../validators/rides.validator');
const {
  createRide, getRide, cancelRide, startRide, completeRide,
  getNearbyRides, getMyRides, getMyDriverRides, estimateRide,
  payRide, getActiveDriverRide, paymentCallback,
} = require('../controllers/rides.controller');

router.post('/',                 authenticate, createRideValidators,  validate, createRide);
router.get('/estimate',          authenticate, estimateRide);
router.get('/nearby',            authenticate, nearbyRidesValidators, validate, getNearbyRides);
router.get('/my-rides',          authenticate, getMyRides);
router.get('/my-driver-rides',   authenticate, getMyDriverRides);
router.get('/active-driver',     authenticate, getActiveDriverRide);
router.get('/:id',               authenticate, getRide);
router.patch('/:id/cancel',      authenticate, cancelRide);
router.patch('/:id/start',       authenticate, startRide);
router.patch('/:id/complete',    authenticate, completeRide);
router.post('/:id/pay',          authenticate, paymentLimiter, payRideValidators, validate, payRide);
router.post('/payment/callback', paymentCallback); // webhook MyNita — pas d'auth JWT

module.exports = router;
