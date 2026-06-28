const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// ── Admin ────────────────────────────────────────

const createPromo = async (req, res, next) => {
  try {
    const { code, discountType, discountValue, maxUses, minBudget, expiresAt } = req.body;
    if (!code || !discountType || !discountValue) return res.status(400).json({ success: false, message: 'code, discountType et discountValue requis' });
    if (!['PERCENTAGE', 'FIXED'].includes(discountType)) return res.status(400).json({ success: false, message: 'discountType: PERCENTAGE ou FIXED' });
    if (discountType === 'PERCENTAGE' && (discountValue < 1 || discountValue > 50)) return res.status(400).json({ success: false, message: 'Réduction max 50%' });

    const promo = await prisma.promoCode.create({
      data: {
        code: code.toUpperCase().trim(),
        discountType, discountValue: parseInt(discountValue),
        maxUses: maxUses || 100,
        minBudget: minBudget || 0,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
    });
    res.status(201).json({ success: true, data: promo });
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Ce code existe déjà' });
    next(err);
  }
};

const listPromos = async (req, res, next) => {
  try {
    const promos = await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, data: promos });
  } catch (err) { next(err); }
};

const togglePromo = async (req, res, next) => {
  try {
    const promo = await prisma.promoCode.findUnique({ where: { id: req.params.id } });
    if (!promo) return res.status(404).json({ success: false, message: 'Code non trouvé' });
    const updated = await prisma.promoCode.update({ where: { id: req.params.id }, data: { isActive: !promo.isActive } });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

// ── Mobile (passager) ────────────────────────────

const validatePromo = async (req, res, next) => {
  try {
    const { code, budget } = req.body;
    if (!code) return res.status(400).json({ success: false, message: 'Code requis' });

    const promo = await prisma.promoCode.findUnique({ where: { code: code.toUpperCase().trim() } });
    if (!promo) return res.status(404).json({ success: false, message: 'Code invalide' });
    if (!promo.isActive) return res.status(400).json({ success: false, message: 'Code expiré ou désactivé' });
    if (promo.usedCount >= promo.maxUses) return res.status(400).json({ success: false, message: 'Code épuisé' });
    if (promo.expiresAt && promo.expiresAt < new Date()) return res.status(400).json({ success: false, message: 'Code expiré' });
    if (budget && budget < promo.minBudget) return res.status(400).json({ success: false, message: `Budget minimum ${promo.minBudget.toLocaleString()} FCFA` });

    // Vérifier usage unique par user
    const used = await prisma.promoUsage.findUnique({
      where: { promoCodeId_userId: { promoCodeId: promo.id, userId: req.user.id } },
    });
    if (used) return res.status(409).json({ success: false, message: 'Vous avez déjà utilisé ce code' });

    let discount = 0;
    if (promo.discountType === 'PERCENTAGE') {
      discount = Math.round((budget || 0) * promo.discountValue / 100);
    } else {
      discount = promo.discountValue;
    }

    res.json({
      success: true, data: {
        promoId: promo.id,
        code: promo.code,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        discount,
        description: promo.discountType === 'PERCENTAGE'
          ? `${promo.discountValue}% de réduction`
          : `${promo.discountValue.toLocaleString()} FCFA de réduction`,
      },
    });
  } catch (err) { next(err); }
};

const applyPromo = async (req, res, next) => {
  try {
    const { promoId, rideId, discount } = req.body;
    if (!promoId || !discount) return res.status(400).json({ success: false, message: 'promoId et discount requis' });

    await prisma.promoUsage.create({
      data: { promoCodeId: promoId, userId: req.user.id, rideId, discount },
    });
    await prisma.promoCode.update({
      where: { id: promoId },
      data: { usedCount: { increment: 1 } },
    });

    res.json({ success: true, message: 'Code promo appliqué' });
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Code déjà utilisé' });
    next(err);
  }
};

module.exports = { createPromo, listPromos, togglePromo, validatePromo, applyPromo };
