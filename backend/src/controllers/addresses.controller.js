const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getAddresses = async (req, res, next) => {
  try {
    const addresses = await prisma.savedAddress.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ success: true, data: addresses });
  } catch (err) { next(err); }
};

const upsertAddress = async (req, res, next) => {
  try {
    const { label, name, address, lat, lng } = req.body;
    if (!label || !address || lat == null || lng == null)
      return res.status(400).json({ success: false, message: 'label, address, lat, lng requis' });

    const saved = await prisma.savedAddress.upsert({
      where: { userId_label: { userId: req.user.id, label } },
      update: { name, address, lat, lng },
      create: { userId: req.user.id, label, name: name || label, address, lat, lng },
    });
    res.json({ success: true, data: saved });
  } catch (err) { next(err); }
};

const deleteAddress = async (req, res, next) => {
  try {
    await prisma.savedAddress.deleteMany({
      where: { id: req.params.id, userId: req.user.id },
    });
    res.json({ success: true, message: 'Adresse supprimée' });
  } catch (err) { next(err); }
};

module.exports = { getAddresses, upsertAddress, deleteAddress };
