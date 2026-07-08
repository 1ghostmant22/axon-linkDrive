const request = require('supertest');
const app = require('../src/app');

describe('Wallet API', () => {
  let passengerToken;

  beforeAll(async () => {
    const otp = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790005001' });
    const ver = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790005001', code: otp.body.devCode });
    passengerToken = ver.body.token;
    await request(app)
      .post('/api/v1/auth/register')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({ name: 'Wallet Test User', role: 'PASSENGER' });
  });

  describe('GET /api/v1/wallet/balance', () => {
    it('should reject unauthenticated request', async () => {
      const res = await request(app).get('/api/v1/wallet/balance');
      expect(res.status).toBe(401);
    });

    it('should return balance and transactions inside data', async () => {
      const res = await request(app)
        .get('/api/v1/wallet/balance')
        .set('Authorization', `Bearer ${passengerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(typeof res.body.data.balance).toBe('number');
      expect(Array.isArray(res.body.data.transactions)).toBe(true);
    });
  });

  describe('POST /api/v1/wallet/topup', () => {
    it('should reject amount below minimum (100 FCFA)', async () => {
      const res = await request(app)
        .post('/api/v1/wallet/topup')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ amount: 50 });
      expect(res.status).toBe(422);
    });

    it('should reject amount above maximum', async () => {
      const res = await request(app)
        .post('/api/v1/wallet/topup')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ amount: 200000 });
      expect(res.status).toBe(400);
    });

    it('should accept valid topup amount (returns 200 or 502 if Mynita not configured)', async () => {
      const res = await request(app)
        .post('/api/v1/wallet/topup')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ amount: 500 });
      expect([200, 201, 502]).toContain(res.status);
      expect(res.body.success !== undefined).toBe(true);
    });
  });

  describe('GET /api/v1/wallet', () => {
    it('should return full wallet details', async () => {
      const res = await request(app)
        .get('/api/v1/wallet')
        .set('Authorization', `Bearer ${passengerToken}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });
  });
});
