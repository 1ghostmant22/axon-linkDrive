const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { apiLimiter } = require('../middlewares/rateLimiter');
const { getDashboard, getDrivers, getRides, toggleDriver, approveDriver, hideReview, getRevenue, getReviews, getRevenueDetails, exportRidesCSV, exportRevenueCSV, getRecentActivity, getMapData, getSubscriptions, getAnalytics, getUsers, toggleUser, dispatchRide, createDriver, updateDriver, createUser, updateUser, deleteUserById } = require('../controllers/admin.controller');
const { getAlerts, resolveAlert } = require('../controllers/sos.controller');
const { getAllDocuments, reviewDocument } = require('../controllers/documents.controller');
const { getSettings, updateSettings } = require('../controllers/settings.controller');
const { sendAnnouncement, getAnnouncements } = require('../controllers/announcements.controller');
const { broadcastPush } = require('../controllers/push.controller');

router.use(apiLimiter, authenticate, requireRole('ADMIN'));

router.get('/dashboard',            getDashboard);
router.get('/drivers',              getDrivers);
router.post('/drivers',             createDriver);
router.patch('/drivers/:id',        updateDriver);
router.delete('/drivers/:id',       deleteUserById);
router.get('/rides',                getRides);
router.get('/revenue',              getRevenue);
router.get('/revenue/details',      getRevenueDetails);
router.get('/reviews',              getReviews);
router.patch('/drivers/:id/toggle',  toggleDriver);
router.patch('/drivers/:id/approve', approveDriver);
router.get('/map',                   getMapData);
router.delete('/reviews/:id',       hideReview);
router.get('/export/rides',         exportRidesCSV);
router.get('/export/revenue',       exportRevenueCSV);
router.get('/activity',             getRecentActivity);

// SOS
router.get('/sos',                  getAlerts);
router.patch('/sos/:id/resolve',    resolveAlert);

// Documents chauffeurs
router.get('/documents',                getAllDocuments);
router.patch('/documents/:id/review',   reviewDocument);

// Paramètres
router.get('/settings',             getSettings);
router.patch('/settings',           updateSettings);

// Abonnements
router.get('/subscriptions',        getSubscriptions);

// Analytics
router.get('/analytics',            getAnalytics);

// Utilisateurs
router.get('/users',                getUsers);
router.post('/users',               createUser);
router.patch('/users/:id',          updateUser);
router.patch('/users/:id/toggle',   toggleUser);
router.delete('/users/:id',         deleteUserById);

// Dispatch admin
router.post('/dispatch',            dispatchRide);

// Annonces
router.get('/announcements',        getAnnouncements);
router.post('/announcements',       sendAnnouncement);

// Push broadcast
router.post('/push/broadcast',      broadcastPush);

module.exports = router;
