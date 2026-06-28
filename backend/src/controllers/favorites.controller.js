const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getFavorites = async (req, res, next) => {
  try {
    const favorites = await prisma.favoriteDriver.findMany({
      where: { passengerId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });

    const driverIds = favorites.map(f => f.driverId);
    const drivers = await prisma.user.findMany({
      where: { id: { in: driverIds } },
      select: {
        id: true, name: true, avatar: true, rating: true, totalTrips: true, isActive: true,
        vehicle: { select: { type: true, brand: true, model: true } },
      },
    });

    const ordered = driverIds.map(id => drivers.find(d => d.id === id)).filter(Boolean);

    res.json({ success: true, data: ordered });
  } catch (err) { next(err); }
};

const addFavorite = async (req, res, next) => {
  try {
    const { driverId } = req.body;
    if (!driverId) return res.status(400).json({ success: false, message: 'driverId requis' });
    if (driverId === req.user.id) return res.status(400).json({ success: false, message: 'Action non autorisée' });

    const driver = await prisma.user.findUnique({ where: { id: driverId, role: 'DRIVER' } });
    if (!driver) return res.status(404).json({ success: false, message: 'Chauffeur non trouvé' });

    await prisma.favoriteDriver.upsert({
      where: { passengerId_driverId: { passengerId: req.user.id, driverId } },
      update: {},
      create: { passengerId: req.user.id, driverId },
    });

    res.json({ success: true, message: `${driver.name} ajouté aux favoris` });
  } catch (err) { next(err); }
};

const removeFavorite = async (req, res, next) => {
  try {
    const { driverId } = req.params;
    await prisma.favoriteDriver.deleteMany({
      where: { passengerId: req.user.id, driverId },
    });
    res.json({ success: true, message: 'Favori supprimé' });
  } catch (err) { next(err); }
};

const isFavorite = async (req, res, next) => {
  try {
    const fav = await prisma.favoriteDriver.findUnique({
      where: { passengerId_driverId: { passengerId: req.user.id, driverId: req.params.driverId } },
    });
    res.json({ success: true, data: { isFavorite: !!fav } });
  } catch (err) { next(err); }
};

module.exports = { getFavorites, addFavorite, removeFavorite, isFavorite };
