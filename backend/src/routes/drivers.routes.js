const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { getDriverProfile, registerVehicle } = require('../controllers/drivers.controller');

router.post('/vehicle',     authenticate, requireRole('DRIVER'), registerVehicle);
router.get('/:id/profile',  getDriverProfile);

module.exports = router;
