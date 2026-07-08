const { body, query } = require('express-validator');

const createRideValidators = [
  body('pickupLat')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude de départ invalide'),
  body('pickupLng')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude de départ invalide'),
  body('pickupAddress')
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Adresse de départ requise (3–200 caractères)'),
  body('dropoffLat')
    .isFloat({ min: -90, max: 90 })
    .withMessage('Latitude d\'arrivée invalide'),
  body('dropoffLng')
    .isFloat({ min: -180, max: 180 })
    .withMessage('Longitude d\'arrivée invalide'),
  body('dropoffAddress')
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Adresse d\'arrivée requise (3–200 caractères)'),
  body('passengerBudget')
    .isInt({ min: 100, max: 1000000 })
    .withMessage('Budget invalide (100–1 000 000 FCFA)'),
  body('vehicleTypeNeeded')
    .optional()
    .isIn(['MOTO', 'TRICYCLE', 'SEDAN', 'SUV', 'MINIVAN'])
    .withMessage('Type de véhicule invalide'),
];

const payRideValidators = [
  body('method')
    .isIn(['wallet', 'mobile_money', 'cash'])
    .withMessage('Méthode de paiement invalide (wallet | mobile_money | cash)'),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+[1-9]\d{7,14}$/)
    .withMessage('Numéro Mobile Money invalide (format E.164)'),
];

const nearbyRidesValidators = [
  query('lat').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude invalide'),
  query('lng').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude invalide'),
  query('radius').optional().isFloat({ min: 1, max: 200 }).withMessage('Rayon invalide (1–200 km)'),
];

module.exports = { createRideValidators, payRideValidators, nearbyRidesValidators };
