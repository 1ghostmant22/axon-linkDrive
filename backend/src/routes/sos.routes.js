const router = require('express').Router();
const { authenticate } = require('../middlewares/auth');
const { triggerSOS, getContacts, addContact, deleteContact } = require('../controllers/sos.controller');

router.use(authenticate);

router.post('/trigger',        triggerSOS);
router.get('/contacts',        getContacts);
router.post('/contacts',       addContact);
router.delete('/contacts/:id', deleteContact);

module.exports = router;
