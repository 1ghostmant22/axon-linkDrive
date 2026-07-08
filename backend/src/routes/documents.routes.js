const router = require('express').Router();
const multer = require('multer');
const { authenticate, requireRole } = require('../middlewares/auth');
const { uploadDocument, getMyDocuments } = require('../controllers/documents.controller');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 Mo max
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Seules les images sont acceptées'));
  },
});

router.use(authenticate);

router.post('/',  requireRole('DRIVER'), upload.single('file'), uploadDocument);
router.get('/',   requireRole('DRIVER'), getMyDocuments);

module.exports = router;
