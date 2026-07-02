const request = require('supertest');
const app = require('../src/app');

describe('Admin API', () => {
  let adminToken, passengerToken;

  beforeAll(async () => {
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();

    // Créer et enregistrer un passager normal
    const otpP = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790003002' });
    const verP = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790003002', code: otpP.body.devCode });
    passengerToken = verP.body.token;
    await request(app)
      .post('/api/v1/auth/register')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ name: 'Passager Normal', role: 'PASSENGER' });

    // Créer un compte futur admin
    const otp = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790003001' });
    const ver = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790003001', code: otp.body.devCode });
    const userId = ver.body.user?.id;
    await request(app)
      .post('/api/v1/auth/register')
      .set('Authorization', `Bearer ${ver.body.token}`)
      .send({ name: 'Admin Test', role: 'PASSENGER' });

    // Élever en ADMIN dans la DB
    if (userId) {
      await prisma.user.update({ where: { id: userId }, data: { role: 'ADMIN' } });
    }

    // Re-login pour avoir un token avec rôle ADMIN
    const otp2 = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790003001' });
    const ver2 = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790003001', code: otp2.body.devCode });
    adminToken = ver2.body.token;

    await prisma.$disconnect();
  });

  describe('Authorization guards', () => {
    it('should reject unauthenticated access to dashboard', async () => {
      const res = await request(app).get('/api/v1/admin/dashboard');
      expect(res.status).toBe(401);
    });

    it('should reject non-admin access to dashboard', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${passengerToken}`);
      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/admin/dashboard', () => {
    it('should return structured dashboard KPIs', async () => {
      const res = await request(app)
        .get('/api/v1/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // Nested structure: data.rides.total, data.users.total, etc.
      expect(res.body.data.rides).toHaveProperty('total');
      expect(res.body.data.users).toHaveProperty('total');
      expect(res.body.data.realtime).toHaveProperty('onlineDrivers');
      expect(res.body.data.realtime).toHaveProperty('pendingRides');
      expect(typeof res.body.data.rides.total).toBe('number');
    });
  });

  describe('GET /api/v1/admin/analytics', () => {
    it('should return 30-day analytics nested inside data', async () => {
      const res = await request(app)
        .get('/api/v1/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary).toHaveProperty('total');
      expect(res.body.data.summary).toHaveProperty('completed');
      expect(res.body.data.summary).toHaveProperty('convRate');
      expect(Array.isArray(res.body.data.byHour)).toBe(true);
      expect(res.body.data.byHour).toHaveLength(24);
      expect(Array.isArray(res.body.data.byDay)).toBe(true);
      expect(res.body.data.byDay).toHaveLength(7);
      expect(Array.isArray(res.body.data.daily)).toBe(true);
    });
  });

  describe('GET /api/v1/admin/drivers', () => {
    it('should return driver list inside data.drivers', async () => {
      const res = await request(app)
        .get('/api/v1/admin/drivers')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.drivers)).toBe(true);
      expect(res.body.data).toHaveProperty('pagination');
    });
  });

  describe('GET /api/v1/admin/rides', () => {
    it('should return ride list', async () => {
      const res = await request(app)
        .get('/api/v1/admin/rides')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/v1/admin/revenue', () => {
    it('should return revenue stats', async () => {
      const res = await request(app)
        .get('/api/v1/admin/revenue')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/v1/admin/subscriptions', () => {
    it('should return subscription list inside data.subscriptions', async () => {
      const res = await request(app)
        .get('/api/v1/admin/subscriptions')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.subscriptions)).toBe(true);
      expect(res.body.data).toHaveProperty('pagination');
    });
  });

  describe('GET /api/v1/admin/settings', () => {
    it('should return app settings for admin', async () => {
      const res = await request(app)
        .get('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('should reject non-admin settings access', async () => {
      const res = await request(app)
        .get('/api/v1/admin/settings')
        .set('Authorization', `Bearer ${passengerToken}`);
      expect(res.status).toBe(403);
    });
  });
});
