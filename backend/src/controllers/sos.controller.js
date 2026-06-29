const { PrismaClient } = require('@prisma/client');
const { sendPush, sendPushToMany } = require('../services/push.service');
const prisma = new PrismaClient();

// POST /sos/trigger — Déclencher une alerte SOS
const triggerSOS = async (req, res, next) => {
  try {
    const { rideId, latitude, longitude } = req.body;

    const alert = await prisma.sOSAlert.create({
      data: { userId: req.user.id, rideId, latitude, longitude },
    });

    // Notifier les admins
    const admins = await prisma.user.findMany({ where: { role: 'ADMIN' }, select: { id: true } });
    if (admins.length > 0) {
      sendPushToMany(
        admins.map(a => a.id),
        '🚨 ALERTE SOS',
        `${req.user.name} a déclenché un SOS${rideId ? ' pendant une course' : ''}`,
        { type: 'SOS_ALERT', alertId: alert.id, rideId }
      );
    }

    // Notifier les contacts d'urgence par push (s'ils sont utilisateurs)
    const contacts = await prisma.emergencyContact.findMany({ where: { userId: req.user.id } });
    for (const c of contacts) {
      const contactUser = await prisma.user.findFirst({ where: { phone: c.phone } });
      if (contactUser) {
        sendPush(contactUser.id, '🚨 Alerte urgence', `${req.user.name} a déclenché un SOS. Contactez-le immédiatement.`, { type: 'SOS_CONTACT' });
      }
    }

    // Partager la position avec l'autre partie de la course
    if (rideId) {
      const ride = await prisma.ride.findUnique({ where: { id: rideId }, select: { passengerId: true, driverId: true } });
      if (ride) {
        const otherId = req.user.id === ride.passengerId ? ride.driverId : ride.passengerId;
        if (otherId) {
          sendPush(otherId, '🚨 SOS déclenché', `${req.user.name} a déclenché une alerte d'urgence`, { type: 'SOS_ALERT', rideId });
        }
      }
    }

    res.status(201).json({ success: true, data: alert, message: 'Alerte SOS envoyée' });
  } catch (err) { next(err); }
};

// GET /sos/contacts — Lister les contacts d'urgence
const getContacts = async (req, res, next) => {
  try {
    const contacts = await prisma.emergencyContact.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: contacts });
  } catch (err) { next(err); }
};

// POST /sos/contacts — Ajouter un contact d'urgence
const addContact = async (req, res, next) => {
  try {
    const { name, phone, relation } = req.body;
    if (!name || !phone) return res.status(400).json({ success: false, message: 'Nom et téléphone requis' });

    const count = await prisma.emergencyContact.count({ where: { userId: req.user.id } });
    if (count >= 5) return res.status(400).json({ success: false, message: 'Maximum 5 contacts d\'urgence' });

    const contact = await prisma.emergencyContact.create({
      data: { userId: req.user.id, name, phone, relation: relation || 'Autre' },
    });
    res.status(201).json({ success: true, data: contact });
  } catch (err) { next(err); }
};

// DELETE /sos/contacts/:id — Supprimer un contact
const deleteContact = async (req, res, next) => {
  try {
    const contact = await prisma.emergencyContact.findUnique({ where: { id: req.params.id } });
    if (!contact || contact.userId !== req.user.id) return res.status(404).json({ success: false, message: 'Contact non trouvé' });
    await prisma.emergencyContact.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Contact supprimé' });
  } catch (err) { next(err); }
};

// GET /admin/sos — Liste des alertes SOS (admin)
const getAlerts = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const status = req.query.status;

    const where = status ? { status } : {};
    const [alerts, total] = await Promise.all([
      prisma.sOSAlert.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.sOSAlert.count({ where }),
    ]);

    // Enrichir avec les infos utilisateur
    const enriched = await Promise.all(alerts.map(async (a) => {
      const user = await prisma.user.findUnique({ where: { id: a.userId }, select: { name: true, phone: true, role: true } });
      return { ...a, user };
    }));

    res.json({ success: true, data: { alerts: enriched, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (err) { next(err); }
};

// PATCH /admin/sos/:id/resolve — Résoudre une alerte
const resolveAlert = async (req, res, next) => {
  try {
    const { note, status } = req.body;
    const alert = await prisma.sOSAlert.update({
      where: { id: req.params.id },
      data: { status: status || 'RESOLVED', resolvedBy: req.user.id, resolvedAt: new Date(), note },
    });
    res.json({ success: true, data: alert });
  } catch (err) { next(err); }
};

module.exports = { triggerSOS, getContacts, addContact, deleteContact, getAlerts, resolveAlert };
