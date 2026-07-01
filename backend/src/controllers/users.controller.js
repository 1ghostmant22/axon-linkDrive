const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getProfile = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { vehicle: true },
    });
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
};

const updateProfile = async (req, res, next) => {
  try {
    const { name, email } = req.body;
    const data = {};
    if (name?.trim()) data.name = name.trim();
    if (email !== undefined) data.email = email?.trim() || null;

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ success: false, message: 'Rien à mettre à jour' });
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data,
      include: { vehicle: true },
    });
    res.json({ success: true, data: user, message: 'Profil mis à jour' });
  } catch (err) {
    if (err.code === 'P2002' && err.meta?.target?.includes('email')) {
      return res.status(409).json({ success: false, message: 'Cet email est déjà utilisé' });
    }
    next(err);
  }
};

const updateVehicle = async (req, res, next) => {
  try {
    const { type, brand, model, plateNumber, color, year } = req.body;
    const vehicle = await prisma.vehicle.upsert({
      where: { driverId: req.user.id },
      update: { type, brand, model, plateNumber, color, year: parseInt(year) },
      create: { driverId: req.user.id, type, brand, model, plateNumber, color, year: parseInt(year) },
    });
    res.json({ success: true, data: vehicle, message: 'Véhicule mis à jour' });
  } catch (err) {
    if (err.code === 'P2002' && err.meta?.target?.includes('plateNumber')) {
      return res.status(409).json({ success: false, message: 'Ce numéro de plaque existe déjà' });
    }
    next(err);
  }
};

const updateAvailability = async (req, res, next) => {
  try {
    const { isOnline } = req.body;
    if (typeof isOnline !== 'boolean') return res.status(400).json({ success: false, message: 'isOnline (boolean) requis' });
    const user = await prisma.user.update({ where: { id: req.user.id }, data: { isOnline } });
    res.json({ success: true, data: { isOnline: user.isOnline } });
  } catch (err) { next(err); }
};

module.exports = { getProfile, updateProfile, updateVehicle, updateAvailability };
