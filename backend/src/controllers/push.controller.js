const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const registerToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ success: false, message: 'Token requis' });

    const existing = await prisma.pushToken.findUnique({ where: { token } });
    if (existing) {
      if (existing.userId !== req.user.id) {
        await prisma.pushToken.update({ where: { token }, data: { userId: req.user.id } });
      }
      return res.json({ success: true, message: 'Token mis à jour' });
    }

    await prisma.pushToken.create({ data: { userId: req.user.id, token } });
    res.json({ success: true, message: 'Token enregistré' });
  } catch (err) { next(err); }
};

const removeToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ success: false, message: 'Token requis' });
    await prisma.pushToken.deleteMany({ where: { token, userId: req.user.id } });
    res.json({ success: true, message: 'Token supprimé' });
  } catch (err) { next(err); }
};

module.exports = { registerToken, removeToken };
