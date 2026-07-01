const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { getProfile, updateProfile, updateVehicle, updateAvailability } = require('../controllers/users.controller');

router.get('/me',                authenticate, getProfile);
router.patch('/me',              authenticate, updateProfile);
router.put('/me/vehicle',        authenticate, requireRole('DRIVER'), updateVehicle);
router.patch('/me/availability', authenticate, requireRole('DRIVER'), updateAvailability);

module.exports = router;
