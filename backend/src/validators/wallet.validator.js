const { body } = require('express-validator');

const PHONE_REGEX = /^\+[1-9]\d{7,14}$/;

const topupValidators = [
  body('amount')
    .isInt({ min: 100, max: 500000 })
    .withMessage('Montant invalide (100–500 000 FCFA)'),
  body('phone')
    .optional({ checkFalsy: true })
    .trim()
    .matches(PHONE_REGEX)
    .withMessage('Numéro Mobile Money invalide (format E.164, ex: +22790000000)'),
];

const withdrawalValidators = [
  body('amount')
    .isInt({ min: 500, max: 200000 })
    .withMessage('Montant invalide (500–200 000 FCFA)'),
  body('phone')
    .trim()
    .matches(PHONE_REGEX)
    .withMessage('Numéro Mobile Money invalide (format E.164, ex: +22790000000)'),
];

module.exports = { topupValidators, withdrawalValidators };
