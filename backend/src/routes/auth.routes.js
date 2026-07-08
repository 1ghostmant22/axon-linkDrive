const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { otpLimiter, loginLimiter } = require('../middlewares/rateLimiter');
const { validate } = require('../middlewares/validate');
const { sendOtp, verifyOtp, refreshToken, register, signup, loginPassword, logout } = require('../controllers/auth.controller');
const {
  sendOtpValidators,
  verifyOtpValidators,
  signupValidators,
  loginPasswordValidators,
  registerValidators,
} = require('../validators/auth.validator');

router.post('/send-otp',       otpLimiter,   sendOtpValidators,       validate, sendOtp);
router.post('/verify-otp',     otpLimiter,   verifyOtpValidators,     validate, verifyOtp);
router.post('/signup',                        signupValidators,         validate, signup);
router.post('/login-password', loginLimiter, loginPasswordValidators,  validate, loginPassword);
router.post('/register',       authenticate, registerValidators,        validate, register);
router.post('/refresh',        refreshToken);
router.post('/logout',         authenticate, logout);

module.exports = router;
