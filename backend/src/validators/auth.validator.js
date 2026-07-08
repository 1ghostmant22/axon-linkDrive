const { body } = require('express-validator');

// Niger (+227) and neighbouring countries: E.164, 8–15 digits after +
const PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

const phoneRule = body('phone')
  .trim()
  .matches(PHONE_REGEX)
  .withMessage('Numéro de téléphone invalide (format E.164 requis, ex: +22790000000)');

const sendOtpValidators = [phoneRule];

const verifyOtpValidators = [
  phoneRule,
  body('code')
    .trim()
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Le code OTP doit être composé de 6 chiffres'),
];

const signupValidators = [
  body('firstName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Prénom requis (2–50 caractères)'),
  body('lastName')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Nom requis (2–50 caractères)'),
  phoneRule,
  body('password')
    .isLength({ min: 8 })
    .withMessage('Mot de passe trop court (minimum 8 caractères)'),
  body('email')
    .optional({ nullable: true, checkFalsy: true })
    .isEmail()
    .normalizeEmail()
    .withMessage('Adresse email invalide'),
  body('role')
    .optional()
    .isIn(['PASSENGER', 'DRIVER'])
    .withMessage('Rôle invalide'),
];

const loginPasswordValidators = [
  phoneRule,
  body('password').notEmpty().withMessage('Mot de passe requis'),
];

const registerValidators = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Nom requis (2–100 caractères)'),
  body('role')
    .optional()
    .isIn(['PASSENGER', 'DRIVER'])
    .withMessage('Rôle invalide'),
];

module.exports = {
  sendOtpValidators,
  verifyOtpValidators,
  signupValidators,
  loginPasswordValidators,
  registerValidators,
};
