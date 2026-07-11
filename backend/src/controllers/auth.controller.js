const crypto = require('crypto');
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { generateOtp, sendSms } = require('../services/otp.service');
const { createCustomToken } = require('../services/firebase.service');
const prisma = new PrismaClient();

const generateToken = (userId, role) =>
  jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });

// SHA-256 — suffisant pour des codes OTP éphémères avec rate limiting
const hashOtp = (code) => crypto.createHash('sha256').update(code).digest('hex');

const MAX_OTP_ATTEMPTS = 5;

const sendOtp = async (req, res, next) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ success: false, message: 'Numéro requis' });

    let user = await prisma.user.findUnique({ where: { phone } });
    if (!user) user = await prisma.user.create({ data: { phone, name: '', role: 'PASSENGER' } });

    // Supprime les anciens OTPs non utilisés pour ce compte
    await prisma.otpCode.deleteMany({ where: { userId: user.id, used: false } });

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
    await prisma.otpCode.create({ data: { userId: user.id, code: hashOtp(code), expiresAt } });

    // Les vrais SIDs Twilio commencent toujours par "AC"
    const twilioReady = process.env.TWILIO_ACCOUNT_SID?.startsWith('AC') &&
      process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER;

    if (twilioReady) {
      await sendSms(phone, `Votre code Axon Link Drive: ${code}`);
    } else {
      console.log(`[NO-SMS] OTP pour ${phone}: ${code}`);
    }

    res.json({
      success: true,
      message: twilioReady ? 'Code envoyé par SMS' : 'Code généré (SMS non configuré)',
      ...(!twilioReady && { devCode: code }),
    });
  } catch (err) { next(err); }
};

const verifyOtp = async (req, res, next) => {
  try {
    const { phone, code } = req.body;
    if (!phone || !code) return res.status(400).json({ success: false, message: 'Numéro et code requis' });

    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    if (!user.isActive) return res.status(401).json({ success: false, message: 'Compte désactivé' });

    // Cherche l'OTP valide par hash
    const otp = await prisma.otpCode.findFirst({
      where: { userId: user.id, code: hashOtp(code), used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp) {
      // Incrémente les tentatives sur le dernier OTP actif
      const activeOtp = await prisma.otpCode.findFirst({
        where: { userId: user.id, used: false, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
      });
      if (activeOtp) {
        const newAttempts = activeOtp.attempts + 1;
        if (newAttempts >= MAX_OTP_ATTEMPTS) {
          await prisma.otpCode.update({ where: { id: activeOtp.id }, data: { used: true, attempts: newAttempts } });
          return res.status(400).json({ success: false, message: 'Trop de tentatives. Demandez un nouveau code.' });
        }
        await prisma.otpCode.update({ where: { id: activeOtp.id }, data: { attempts: newAttempts } });
      }
      return res.status(400).json({ success: false, message: 'Code invalide ou expiré' });
    }

    await prisma.otpCode.update({ where: { id: otp.id }, data: { used: true } });
    await prisma.user.update({ where: { id: user.id }, data: { isVerified: true } });

    const token = generateToken(user.id, user.role);

    // Token Firebase optionnel (si l'utilisateur a un UID Firebase lié)
    let firebaseToken;
    try {
      if (user.firebaseUid) {
        firebaseToken = await createCustomToken(user.firebaseUid, { role: user.role });
      }
    } catch {}

    const { password: _pwd, ...safeUser } = user;
    res.json({
      success: true,
      token,
      user: safeUser,
      needsProfile: !user.name || user.name === '',
      ...(firebaseToken && { firebaseToken }),
    });
  } catch (err) { next(err); }
};

const ALLOWED_ROLES = ['PASSENGER', 'DRIVER'];

const register = async (req, res, next) => {
  try {
    const { name, email, role } = req.body;
    if (!name?.trim()) return res.status(400).json({ success: false, message: 'Nom requis' });
    const safeRole = ALLOWED_ROLES.includes(role) ? role : 'PASSENGER';
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { name: name.trim(), email: email?.trim() || undefined, role: safeRole },
    });
    if (safeRole === 'DRIVER') {
      await prisma.wallet.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    }
    const { password: _pwd, ...safeUser } = user;
    res.json({ success: true, user: safeUser });
  } catch (err) { next(err); }
};

const refreshToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ success: false, message: 'Token requis' });
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Vérifie que l'utilisateur existe encore
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || !user.isActive) return res.status(401).json({ success: false, message: 'Compte inactif' });
    res.json({ success: true, token: generateToken(user.id, user.role) });
  } catch { res.status(401).json({ success: false, message: 'Token invalide' }); }
};

const logout = async (req, res, next) => {
  try {
    await prisma.pushToken.deleteMany({ where: { userId: req.user.id } });
    if (req.user.role === 'DRIVER') {
      await prisma.user.update({ where: { id: req.user.id }, data: { isOnline: false } });
    }
    res.json({ success: true, message: 'Déconnexion réussie' });
  } catch (err) { next(err); }
};

const signup = async (req, res, next) => {
  try {
    const { firstName, lastName, phone, email, password, role, vehicle, licenseType, licensePhoto } = req.body;

    if (!firstName || !lastName || !phone || !password)
      return res.status(400).json({ success: false, message: 'Champs obligatoires manquants' });
    if (password.length < 8)
      return res.status(400).json({ success: false, message: 'Mot de passe trop court (min. 8 caractères)' });

    const safeRole = ALLOWED_ROLES.includes(role) ? role : 'PASSENGER';
    const name = `${firstName.trim()} ${lastName.trim()}`;

    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing && existing.password)
      return res.status(409).json({ success: false, message: 'Ce numéro est déjà utilisé' });

    const hashedPwd = await bcrypt.hash(password, 12);

    let user;
    if (existing && !existing.password) {
      user = await prisma.user.update({
        where: { id: existing.id },
        data: { name, email: email?.trim() || undefined, password: hashedPwd, role: safeRole, isVerified: true },
      });
    } else {
      user = await prisma.user.create({
        data: { phone, name, email: email?.trim() || undefined, password: hashedPwd, role: safeRole, isVerified: true },
      });
    }

    if (safeRole === 'DRIVER') {
      await prisma.wallet.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });

      if (vehicle?.brand) {
        const existingVehicle = await prisma.vehicle.findFirst({ where: { driverId: user.id } });
        if (!existingVehicle) {
          await prisma.vehicle.create({
            data: {
              driverId:    user.id,
              type:        vehicle.type || 'SEDAN',
              brand:       vehicle.brand,
              model:       vehicle.model,
              plateNumber: vehicle.plateNumber,
              color:       vehicle.color,
              year:        parseInt(vehicle.year) || new Date().getFullYear(),
              photo:       vehicle.photo || null,
              licenseType: licenseType || null,
            },
          });
        }
      }

      if (licensePhoto) {
        const existingDoc = await prisma.driverDocument.findFirst({ where: { driverId: user.id, type: 'LICENSE' } });
        if (!existingDoc) {
          await prisma.driverDocument.create({
            data: { driverId: user.id, type: 'LICENSE', fileUrl: licensePhoto, status: 'PENDING' },
          });
        }
      }
    }

    const token = generateToken(user.id, user.role);
    const { password: _pwd, ...safeUser } = user;
    res.status(201).json({ success: true, token, user: safeUser });
  } catch (err) { next(err); }
};

const loginPassword = async (req, res, next) => {
  try {
    const { phone, password } = req.body;
    if (!phone || !password)
      return res.status(400).json({ success: false, message: 'Numéro et mot de passe requis' });

    const user = await prisma.user.findUnique({ where: { phone } });
    // Message générique pour éviter l'énumération de comptes
    if (!user || !user.password) {
      return res.status(401).json({ success: false, message: 'Identifiants incorrects' });
    }
    if (!user.isActive) {
      return res.status(401).json({ success: false, message: 'Compte désactivé' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ success: false, message: 'Identifiants incorrects' });

    const token = generateToken(user.id, user.role);
    const { password: _pwd, ...safeUser } = user;
    res.json({ success: true, token, user: safeUser, needsProfile: !user.name || user.name === '' });
  } catch (err) { next(err); }
};

module.exports = { sendOtp, verifyOtp, register, signup, loginPassword, refreshToken, logout };
