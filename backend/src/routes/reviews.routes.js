const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { createReview, getDriverReviews, getLeaderboard, ratePassenger, getEligibleRide } = require('../controllers/reviews.controller');

router.post('/',                        authenticate, createReview);
router.post('/passenger',               authenticate, ratePassenger);
router.get('/leaderboard',              getLeaderboard);
router.get('/eligible/:driverId',       authenticate, getEligibleRide);
router.get('/driver/:driverId',         getDriverReviews);

module.exports = router;
