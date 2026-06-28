const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { getProfile, updateProfile, updateVehicle } = require('../controllers/users.controller');

router.get('/me',          authenticate, getProfile);
router.patch('/me',        authenticate, updateProfile);
router.put('/me/vehicle',  authenticate, requireRole('DRIVER'), updateVehicle);

module.exports = router;
