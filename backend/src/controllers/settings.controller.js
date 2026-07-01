const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const DEFAULT_SETTINGS = [
  { key: 'commission_rate', value: '0', label: 'Taux de commission (%)', category: 'pricing' },
  { key: 'min_budget', value: '200', label: 'Budget minimum (FCFA)', category: 'pricing' },
  { key: 'max_budget', value: '50000', label: 'Budget maximum (FCFA)', category: 'pricing' },
  { key: 'weekly_subscription_price', value: '1500', label: 'Abonnement hebdo (FCFA)', category: 'pricing' },
  { key: 'monthly_subscription_price', value: '5000', label: 'Abonnement mensuel (FCFA)', category: 'pricing' },
  { key: 'ride_timeout_minutes', value: '5', label: 'Timeout course (min)', category: 'rides' },
  { key: 'max_negotiation_rounds', value: '5', label: 'Rounds max négociation', category: 'rides' },
  { key: 'max_daily_withdrawal', value: '100000', label: 'Retrait max/jour (FCFA)', category: 'wallet' },
  { key: 'support_phone', value: '+22790000000', label: 'Téléphone support', category: 'general' },
  { key: 'support_email', value: 'support@axonlink.ne', label: 'Email support', category: 'general' },
  { key: 'app_maintenance', value: 'false', label: 'Mode maintenance', category: 'general' },
  { key: 'sos_police_number', value: '17', label: 'Numéro police', category: 'safety' },
  { key: 'sos_samu_number', value: '15', label: 'Numéro SAMU', category: 'safety' },
  // Tarification par type de véhicule
  { key: 'price_moto_base',       value: '300',  label: 'MOTO - Base (FCFA)',          category: 'vehicle_pricing' },
  { key: 'price_moto_per_km',     value: '150',  label: 'MOTO - Par km (FCFA)',         category: 'vehicle_pricing' },
  { key: 'price_tricycle_base',   value: '400',  label: 'TRICYCLE - Base (FCFA)',        category: 'vehicle_pricing' },
  { key: 'price_tricycle_per_km', value: '200',  label: 'TRICYCLE - Par km (FCFA)',      category: 'vehicle_pricing' },
  { key: 'price_sedan_base',      value: '500',  label: 'BERLINE - Base (FCFA)',         category: 'vehicle_pricing' },
  { key: 'price_sedan_per_km',    value: '300',  label: 'BERLINE - Par km (FCFA)',       category: 'vehicle_pricing' },
  { key: 'price_suv_base',        value: '600',  label: 'SUV - Base (FCFA)',             category: 'vehicle_pricing' },
  { key: 'price_suv_per_km',      value: '400',  label: 'SUV - Par km (FCFA)',           category: 'vehicle_pricing' },
  { key: 'price_minivan_base',    value: '700',  label: 'MINIVAN - Base (FCFA)',         category: 'vehicle_pricing' },
  { key: 'price_minivan_per_km',  value: '450',  label: 'MINIVAN - Par km (FCFA)',       category: 'vehicle_pricing' },
];

// GET /admin/settings — Récupérer tous les paramètres
const getSettings = async (req, res, next) => {
  try {
    let settings = await prisma.appSetting.findMany({ orderBy: { category: 'asc' } });

    if (settings.length === 0) {
      await prisma.appSetting.createMany({ data: DEFAULT_SETTINGS });
      settings = await prisma.appSetting.findMany({ orderBy: { category: 'asc' } });
    }

    const grouped = {};
    for (const s of settings) {
      if (!grouped[s.category]) grouped[s.category] = [];
      grouped[s.category].push(s);
    }

    res.json({ success: true, data: { settings, grouped } });
  } catch (err) { next(err); }
};

// PATCH /admin/settings — Mettre à jour des paramètres
const updateSettings = async (req, res, next) => {
  try {
    const updates = req.body.settings;
    if (!Array.isArray(updates)) return res.status(400).json({ success: false, message: 'Format invalide' });

    for (const { key, value } of updates) {
      await prisma.appSetting.updateMany({ where: { key }, data: { value: String(value) } });
    }

    res.json({ success: true, message: 'Paramètres mis à jour' });
  } catch (err) { next(err); }
};

// GET /settings/public — Paramètres publics (pour l'app mobile)
const getPublicSettings = async (req, res, next) => {
  try {
    const publicKeys = ['support_phone', 'support_email', 'app_maintenance', 'sos_police_number', 'sos_samu_number', 'min_budget', 'max_budget'];
    const settings = await prisma.appSetting.findMany({ where: { key: { in: publicKeys } } });
    const map = {};
    for (const s of settings) map[s.key] = s.value;
    res.json({ success: true, data: map });
  } catch (err) { next(err); }
};

module.exports = { getSettings, updateSettings, getPublicSettings };
