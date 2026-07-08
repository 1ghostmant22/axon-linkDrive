const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getDriverProfile = async (req, res, next) => {
  try {
    const driver = await prisma.user.findUnique({
      where: { id: req.params.id, role: 'DRIVER' },
      select: {
        id: true, name: true, avatar: true, rating: true, totalTrips: true,
        vehicle: true,
        driverReviews: {
          where: { isVisible: true },
          include: { passenger: { select: { name: true, avatar: true } } },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });
    if (!driver) return res.status(404).json({ success: false, message: 'Chauffeur non trouvé' });
    res.json({ success: true, data: driver });
  } catch (err) { next(err); }
};

const registerVehicle = async (req, res, next) => {
  try {
    const { type, brand, model, plateNumber, color, year } = req.body;
    if (!type || !brand || !model || !plateNumber || !color || !year) {
      return res.status(400).json({ success: false, message: 'Tous les champs véhicule sont requis' });
    }
    const vehicle = await prisma.vehicle.upsert({
      where: { driverId: req.user.id },
      update: { type, brand, model, plateNumber, color, year: parseInt(year) },
      create: { driverId: req.user.id, type, brand, model, plateNumber, color, year: parseInt(year) },
    });
    res.json({ success: true, data: vehicle });
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ success: false, message: 'Numéro de plaque déjà utilisé' });
    next(err);
  }
};

// GET /drivers/available — chauffeurs en ligne (isOnline: true)
const getAvailableDrivers = async (req, res, next) => {
  try {
    const drivers = await prisma.user.findMany({
      where: { role: 'DRIVER', isOnline: true },
      select: {
        id: true, name: true, avatar: true, rating: true, totalTrips: true, isOnline: true,
        vehicle: true,
      },
      orderBy: { rating: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: drivers });
  } catch (err) { next(err); }
};

module.exports = { getDriverProfile, registerVehicle, getAvailableDrivers };
