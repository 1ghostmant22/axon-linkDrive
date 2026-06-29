const router = require('express').Router();
const { authenticate, requireRole } = require('../middlewares/auth');
const { uploadDocument, getMyDocuments } = require('../controllers/documents.controller');

router.use(authenticate);

router.post('/',  requireRole('DRIVER'), uploadDocument);
router.get('/',   requireRole('DRIVER'), getMyDocuments);

module.exports = router;
