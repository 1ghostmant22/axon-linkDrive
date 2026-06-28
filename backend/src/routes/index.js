const express = require('express');
const router = express.Router();
router.use('/auth',          require('./auth.routes'));
router.use('/rides',         require('./rides.routes'));
router.use('/offers',        require('./offers.routes'));
router.use('/subscriptions', require('./subscription.routes'));
router.use('/payments',      require('./subscription.routes')); // callback MyNita
router.use('/reviews',       require('./reviews.routes'));
router.use('/admin',         require('./admin.routes'));
router.use('/drivers',       require('./drivers.routes'));
router.use('/wallet',        require('./wallet.routes'));
router.use('/users',         require('./users.routes'));
router.use('/push',          require('./push.routes'));
router.use('/chat',          require('./chat.routes'));
router.use('/chatbot',       require('./chatbot.routes'));
router.use('/referral',      require('./referral.routes'));
router.use('/favorites',     require('./favorites.routes'));
router.use('/promo',         require('./promo.routes'));
module.exports = router;
