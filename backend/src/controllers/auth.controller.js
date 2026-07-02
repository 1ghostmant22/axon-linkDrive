const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const { generateOtp, sendSms } = require('../services/otp.service');
const prisma = new PrismaClient();

const generateToken = (userId, role) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

const sendOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ success: false, message: 'Numero requis' });
    let user = await prisma.user.findUnique({ where: { phone } });
    if (!user) user = await prisma.user.create({ data: { phone, name: '', role: 'PASSENGER' } });
    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await prisma.otpCode.create({ data: { userId: user.id, code, expiresAt } });
    if (process.env.NODE_ENV !== 'development') await sendSms(phone, `Votre code Axon Link Drive: ${code}`);
    else console.log(`[DEV] OTP pour ${phone}: ${code}`);
    res.json({ success: true, message: 'Code envoye', ...(process.env.NODE_ENV === 'development' && { devCode: code }) });
  } catch (err) { next(err); }
};

const verifyOtp = async (req, res, next) => {
  try {
    const { phone, code } = req.body;
    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouve' });
    const otp = await prisma.otpCode.findFirst({
      where: { userId: user.id, code, used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' }
    });
    if (!otp) return res.status(400).json({ success: false, message: 'Code invalide ou expire' });
    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
    await prisma.user.update({ where: { id: user.id }, data: { isVerified: true } });
    const token = generateToken(user.id, user.role);
    res.json({ success: true, token, user, needsProfile: !user.name || user.name === '' });
  } catch (err) { next(err); }
};

const ALLOWED_ROLES = ['PASSENGER', 'DRIVER'];

const register = async (req, res, next) => {
  try {
    const { name, email, role } = req.body;
    const safeRole = ALLOWED_ROLES.includes(role) ? role : 'PASSENGER';
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name, email, role: safeRole }
    });
    if (role === 'DRIVER') await prisma.wallet.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    res.json({ success: true, user });
  } catch (err) { next(err); }
};

const refreshToken = async (req, res, next) => {
  try {
    const decoded = jwt.verify(req.body.token, process.env.JWT_SECRET);
    res.json({ success: true, token: generateToken(decoded.userId, decoded.role) });
  } catch { res.status(401).json({ success: false, message: 'Token invalide' }); }
};

const logout = async (req, res, next) => {
  try {
    await prisma.pushToken.deleteMany({ where: { userId: req.user.id } });
    if (req.user.role === 'DRIVER') {
      await prisma.user.update({ where: { id: req.user.id }, data: { isActive: false } });
    }
    res.json({ success: true, message: 'Déconnexion réussie' });
  } catch (err) { next(err); }
};

module.exports = { sendOtp, verifyOtp, register, refreshToken, logout };
