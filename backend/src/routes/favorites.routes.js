const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { getFavorites, addFavorite, removeFavorite, isFavorite } = require('../controllers/favorites.controller');

router.get('/',              authenticate, getFavorites);
router.post('/',             authenticate, addFavorite);
router.delete('/:driverId',  authenticate, removeFavorite);
router.get('/:driverId',     authenticate, isFavorite);

module.exports = router;
