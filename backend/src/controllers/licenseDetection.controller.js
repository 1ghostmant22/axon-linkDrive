const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ─── Store en mémoire des résultats d'analyse ──────────────────────────────
// Map : driverId → { score, level, reasons, checks, analyzedAt, reviewStatus, … }
const analysisCache = new Map();

// ─── Format Niger : lettres (1-4) + chiffres (4-12), 8-15 chars au total ───
const NIGER_LICENSE_REGEX = /^[A-Za-z]{1,4}[0-9]{4,12}$/;

/**
 * Extrait un "identifiant" depuis l'URL du fichier (le nom du fichier sans extension).
 * Sert de proxy pour le numéro de permis quand il n'est pas stocké séparément.
 */
function extractLicenseId(fileUrl) {
  if (!fileUrl) return null;
  try {
    // Garder la partie path, ignorer les query params
    const pathPart = fileUrl.split('?')[0].split('#')[0];
    const segments = pathPart.split('/');
    const filename = segments[segments.length - 1];
    const withoutExt = filename.replace(/\.[^.]+$/, '');
    return withoutExt || null;
  } catch {
    return null;
  }
}

/**
 * Calcule le score de risque (0-100) et retourne niveau + raisons.
 */
function computeRiskScore(checks) {
  let score = 0;
  const reasons = [];

  if (checks.invalidFormat) {
    score += 25;
    reasons.push('Format du numéro de permis non conforme au standard Niger (lettres + chiffres, 8-15 caractères)');
  }
  if (checks.duplicate) {
    score += 40;
    const n = checks.duplicateCount;
    reasons.push(`Même référence de permis déjà utilisée par ${n} autre${n > 1 ? 's' : ''} chauffeur${n > 1 ? 's' : ''}`);
  }
  if (checks.newAccountWithDoc) {
    score += 20;
    reasons.push(`Compte créé il y a ${checks.accountAgeHours.toFixed(0)}h seulement — document uploadé très rapidement (suspect)`);
  }
  if (checks.smallFile) {
    score += 15;
    reasons.push('Fichier suspect (URL suggère une miniature ou capture d\'écran plutôt qu\'un document original)');
  }
  if (checks.duplicateMetadata) {
    score += 35;
    const n = checks.duplicateMetaCount;
    reasons.push(`Fichier identique partagé avec ${n} autre${n > 1 ? 's' : ''} compte${n > 1 ? 's' : ''} — probable réutilisation frauduleuse`);
  }

  score = Math.min(100, score);

  let level;
  if (score <= 25)      level = 'CLEAN';
  else if (score <= 60) level = 'SUSPICIOUS';
  else                  level = 'FLAGGED';

  return { score, level, reasons };
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/v1/admin/license-detection/analyze/:driverId
// Analyse le permis d'un chauffeur et met à jour le cache
// ─────────────────────────────────────────────────────────────────────────────
const analyzeDocument = async (req, res, next) => {
  try {
    const { driverId } = req.params;

    const driver = await prisma.user.findUnique({
      where: { id: driverId },
      select: { id: true, name: true, phone: true, createdAt: true },
    });
    if (!driver) {
      return res.status(404).json({ success: false, message: 'Chauffeur introuvable' });
    }

    const licenseDoc = await prisma.driverDocument.findFirst({
      where: { driverId, type: 'LICENSE' },
      orderBy: { createdAt: 'desc' },
    });
    if (!licenseDoc) {
      return res.status(404).json({ success: false, message: 'Aucun permis de conduire uploadé pour ce chauffeur' });
    }

    // ── Check 1 : Format du numéro de permis ─────────────────────────────
    const licenseId = extractLicenseId(licenseDoc.fileUrl);
    const validLength = licenseId && licenseId.length >= 8 && licenseId.length <= 15;
    const invalidFormat = !licenseId || !validLength || !NIGER_LICENSE_REGEX.test(licenseId);

    // ── Check 2 : Doublon — même référence utilisée par d'autres chauffeurs
    let duplicate = false;
    let duplicateCount = 0;
    if (licenseId && licenseId.length > 4) {
      const docsWithSameId = await prisma.driverDocument.findMany({
        where: {
          type: 'LICENSE',
          fileUrl: { contains: licenseId },
          driverId: { not: driverId },
        },
        select: { driverId: true },
      });
      const uniqueDrivers = [...new Set(docsWithSameId.map(d => d.driverId))];
      duplicate = uniqueDrivers.length > 0;
      duplicateCount = uniqueDrivers.length;
    }

    // ── Check 3 : Compte trop récent (< 24h) avec permis déjà uploadé ────
    const accountAgeMs = Date.now() - new Date(driver.createdAt).getTime();
    const accountAgeHours = accountAgeMs / (1000 * 60 * 60);
    const newAccountWithDoc = accountAgeHours < 24;

    // ── Check 4 : Fichier trop petit / capture d'écran ───────────────────
    // Sans accès direct au fileSize, on détecte via patterns d'URL suspects
    const url = (licenseDoc.fileUrl || '').toLowerCase();
    const smallFile = url.includes('thumb') ||
                      url.includes('preview') ||
                      url.includes('thumbnail') ||
                      url.includes('screenshot') ||
                      url.includes('_sm') ||
                      url.includes('-sm.') ||
                      url.includes('_tiny') ||
                      url.includes('w_50') ||
                      url.includes('w_100');

    // ── Check 5 : Métadonnées identiques — même URL exacte sur d'autres comptes
    const docsWithSameUrl = await prisma.driverDocument.findMany({
      where: {
        type: 'LICENSE',
        fileUrl: licenseDoc.fileUrl,
        driverId: { not: driverId },
      },
      select: { driverId: true },
    });
    const uniqueMeta = [...new Set(docsWithSameUrl.map(d => d.driverId))];
    const duplicateMetadata = uniqueMeta.length > 0;
    const duplicateMetaCount = uniqueMeta.length;

    const checks = {
      invalidFormat,
      duplicate,
      duplicateCount,
      newAccountWithDoc,
      accountAgeHours,
      smallFile,
      duplicateMetadata,
      duplicateMetaCount,
    };

    const { score, level, reasons } = computeRiskScore(checks);

    const existing = analysisCache.get(driverId) || {};
    const result = {
      driverId,
      driverName: driver.name,
      driverPhone: driver.phone,
      documentId: licenseDoc.id,
      fileUrl: licenseDoc.fileUrl,
      docStatus: licenseDoc.status,
      docCreatedAt: licenseDoc.createdAt,
      score,
      level,
      reasons,
      checks,
      analyzedAt: new Date().toISOString(),
      reviewStatus: existing.reviewStatus || 'PENDING',
      reviewedAt: existing.reviewedAt || null,
    };

    analysisCache.set(driverId, result);

    res.json({ success: true, data: result });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/admin/license-detection/report
// Retourne tous les permis avec leur score (depuis le cache ou données brutes)
// ─────────────────────────────────────────────────────────────────────────────
const getAnalysisReport = async (req, res, next) => {
  try {
    // Récupérer tous les documents de type LICENSE (un par chauffeur, le plus récent)
    const allLicenses = await prisma.driverDocument.findMany({
      where: { type: 'LICENSE' },
      orderBy: { createdAt: 'desc' },
    });

    // Dédupliquer : garder un seul doc par chauffeur (le plus récent)
    const seenDrivers = new Set();
    const latestPerDriver = [];
    for (const doc of allLicenses) {
      if (!seenDrivers.has(doc.driverId)) {
        seenDrivers.add(doc.driverId);
        latestPerDriver.push(doc);
      }
    }

    const driverIds = latestPerDriver.map(d => d.driverId);
    const drivers = await prisma.user.findMany({
      where: { id: { in: driverIds } },
      select: { id: true, name: true, phone: true, createdAt: true },
    });
    const driverMap = Object.fromEntries(drivers.map(d => [d.id, d]));

    const results = latestPerDriver.map((doc) => {
      const cached = analysisCache.get(doc.driverId);
      if (cached) return cached;

      const driver = driverMap[doc.driverId];
      return {
        driverId: doc.driverId,
        driverName: driver?.name || '—',
        driverPhone: driver?.phone || '—',
        documentId: doc.id,
        fileUrl: doc.fileUrl,
        docStatus: doc.status,
        docCreatedAt: doc.createdAt,
        score: null,
        level: 'NOT_ANALYZED',
        reasons: [],
        checks: null,
        analyzedAt: null,
        reviewStatus: 'PENDING',
        reviewedAt: null,
      };
    });

    res.json({ success: true, data: results });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────────────────
// PATCH /api/v1/admin/license-detection/:driverId/review
// Marquer le permis comme approuvé ou rejeté manuellement
// ─────────────────────────────────────────────────────────────────────────────
const markReviewed = async (req, res, next) => {
  try {
    const { driverId } = req.params;
    const { action, note } = req.body; // action: 'approve' | 'reject'

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action invalide. Valeurs acceptées : approve | reject' });
    }

    const doc = await prisma.driverDocument.findFirst({
      where: { driverId, type: 'LICENSE' },
      orderBy: { createdAt: 'desc' },
    });
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Aucun permis de conduire trouvé pour ce chauffeur' });
    }

    const newStatus = action === 'approve' ? 'APPROVED' : 'REJECTED';
    await prisma.driverDocument.update({
      where: { id: doc.id },
      data: {
        status: newStatus,
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
        rejectReason: action === 'reject' ? (note || 'Faux permis détecté par le système de vérification') : null,
      },
    });

    const reviewStatus = action === 'approve' ? 'APPROVED' : 'REJECTED';
    const cached = analysisCache.get(driverId) || {};
    analysisCache.set(driverId, {
      ...cached,
      driverId,
      docStatus: newStatus,
      reviewStatus,
      reviewedAt: new Date().toISOString(),
      reviewedBy: req.user.id,
    });

    res.json({
      success: true,
      message: `Permis de conduire ${action === 'approve' ? 'approuvé' : 'rejeté'} avec succès`,
      data: { driverId, reviewStatus },
    });
  } catch (err) { next(err); }
};

module.exports = { analyzeDocument, getAnalysisReport, markReviewed };
