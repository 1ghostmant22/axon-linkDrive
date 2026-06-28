const request = require('supertest');
const app = require('../src/app');

describe('Auth API', () => {
  describe('POST /api/v1/auth/send-otp', () => {
    it('should reject empty phone', async () => {
      const res = await request(app).post('/api/v1/auth/send-otp').send({});
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should send OTP for valid phone (dev mode)', async () => {
      const res = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790000001' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.devCode).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/verify-otp', () => {
    it('should reject invalid code', async () => {
      const res = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790000001', code: '000000' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('should verify correct OTP and return token', async () => {
      // Envoyer un OTP d'abord
      const otpRes = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790000099' });
      const code = otpRes.body.devCode;

      const res = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790000099', code });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/register', () => {
    it('should block ADMIN role escalation', async () => {
      // Créer un user pour obtenir un token
      const otpRes = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790000098' });
      const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790000098', code: otpRes.body.devCode });
      const token = verifyRes.body.token;

      const res = await request(app)
        .post('/api/v1/auth/register')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Hacker', role: 'ADMIN' });

      expect(res.status).toBe(200);
      expect(res.body.user.role).not.toBe('ADMIN');
      expect(['PASSENGER', 'DRIVER']).toContain(res.body.user.role);
    });

    it('should accept DRIVER role', async () => {
      const otpRes = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790000097' });
      const verifyRes = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790000097', code: otpRes.body.devCode });

      const res = await request(app)
        .post('/api/v1/auth/register')
        .set('Authorization', `Bearer ${verifyRes.body.token}`)
        .send({ name: 'Moussa Chauffeur', role: 'DRIVER' });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe('DRIVER');
    });
  });
});
