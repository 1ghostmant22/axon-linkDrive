const { PrismaClient } = require('@prisma/client');
const { sendPush } = require('../services/push.service');
const { uploadImage } = require('../services/cloudinary.service');
const prisma = new PrismaClient();

const DOC_TYPES = ['LICENSE', 'INSURANCE', 'VEHICLE_REGISTRATION', 'ID_CARD'];

// POST /documents — Soumettre un document (multipart/form-data avec champ "file")
const uploadDocument = async (req, res, next) => {
  try {
    const { type, expiresAt } = req.body;
    if (!type) return res.status(400).json({ success: false, message: 'Type requis' });
    if (!DOC_TYPES.includes(type)) return res.status(400).json({ success: false, message: `Type invalide. Valeurs: ${DOC_TYPES.join(', ')}` });
    if (!req.file) return res.status(400).json({ success: false, message: 'Fichier requis (champ: file)' });

    const existing = await prisma.driverDocument.findFirst({
      where: { driverId: req.user.id, type, status: 'PENDING' },
    });
    if (existing) return res.status(400).json({ success: false, message: 'Un document de ce type est déjà en attente de vérification' });

    const cloudResult = await uploadImage(req.file.buffer, `axonlink/documents/${req.user.id}`);
    const fileUrl = cloudResult.secure_url;

    const doc = await prisma.driverDocument.create({
      data: {
        driverId: req.user.id, type, fileUrl,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
    });
    res.status(201).json({ success: true, data: doc });
  } catch (err) { next(err); }
};

// GET /documents — Mes documents
const getMyDocuments = async (req, res, next) => {
  try {
    const docs = await prisma.driverDocument.findMany({
      where: { driverId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: docs });
  } catch (err) { next(err); }
};

// GET /admin/documents — Tous les documents (admin)
const getAllDocuments = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const status = req.query.status;

    const where = status ? { status } : {};
    const [docs, total] = await Promise.all([
      prisma.driverDocument.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.driverDocument.count({ where }),
    ]);

    const enriched = await Promise.all(docs.map(async (d) => {
      const driver = await prisma.user.findUnique({ where: { id: d.driverId }, select: { name: true, phone: true } });
      return { ...d, driver };
    }));

    res.json({ success: true, data: { documents: enriched, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (err) { next(err); }
};

// PATCH /admin/documents/:id/review — Approuver/rejeter un document
const reviewDocument = async (req, res, next) => {
  try {
    const { status, rejectReason } = req.body;
    if (!['APPROVED', 'REJECTED'].includes(status)) return res.status(400).json({ success: false, message: 'Statut invalide' });

    const doc = await prisma.driverDocument.update({
      where: { id: req.params.id },
      data: { status, rejectReason: status === 'REJECTED' ? rejectReason : null, reviewedBy: req.user.id, reviewedAt: new Date() },
    });

    const typeLabels = { LICENSE: 'Permis de conduire', INSURANCE: 'Assurance', VEHICLE_REGISTRATION: 'Carte grise', ID_CARD: 'Pièce d\'identité' };
    const label = typeLabels[doc.type] || doc.type;

    if (status === 'APPROVED') {
      sendPush(doc.driverId, '✅ Document approuvé', `Votre ${label} a été vérifié avec succès`, { type: 'DOC_APPROVED' });
    } else {
      sendPush(doc.driverId, '❌ Document refusé', `Votre ${label} a été refusé${rejectReason ? ': ' + rejectReason : ''}`, { type: 'DOC_REJECTED' });
    }

    res.json({ success: true, data: doc });
  } catch (err) { next(err); }
};

module.exports = { uploadDocument, getMyDocuments, getAllDocuments, reviewDocument };
