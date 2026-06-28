const request = require('supertest');
const app = require('../src/app');

describe('Rides API', () => {
  let passengerToken, driverToken;

  beforeAll(async () => {
    // Créer un passager
    const otpP = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790001001' });
    const verP = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790001001', code: otpP.body.devCode });
    passengerToken = verP.body.token;
    await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${passengerToken}`).send({ name: 'Passager Test', role: 'PASSENGER' });

    // Créer un chauffeur
    const otpD = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790001002' });
    const verD = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790001002', code: otpD.body.devCode });
    driverToken = verD.body.token;
    await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${driverToken}`).send({ name: 'Chauffeur Test', role: 'DRIVER' });
  });

  describe('POST /api/v1/rides', () => {
    it('should reject ride with missing fields', async () => {
      const res = await request(app)
        .post('/api/v1/rides')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ pickupAddress: 'Test' });
      expect(res.status).toBe(400);
    });

    it('should reject ride with invalid budget', async () => {
      const res = await request(app)
        .post('/api/v1/rides')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          pickupAddress: 'A', dropoffAddress: 'B',
          pickupLat: 13.5, pickupLng: 2.1, dropoffLat: 13.52, dropoffLng: 2.12,
          passengerBudget: 50,
        });
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Budget');
    });

    it('should create ride with valid data', async () => {
      const res = await request(app)
        .post('/api/v1/rides')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          pickupAddress: 'Rond-point Maourey', dropoffAddress: 'Grand Marché',
          pickupLat: 13.5137, pickupLng: 2.1098, dropoffLat: 13.52, dropoffLng: 2.12,
          passengerBudget: 1500,
        });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.status).toBe('PENDING');
    });
  });

  describe('Authorization checks', () => {
    it('should reject unauthenticated requests', async () => {
      const res = await request(app).post('/api/v1/rides').send({});
      expect(res.status).toBe(401);
    });

    it('should reject startRide from non-driver', async () => {
      // Créer une course
      const rideRes = await request(app)
        .post('/api/v1/rides')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          pickupAddress: 'A', dropoffAddress: 'B',
          pickupLat: 13.5, pickupLng: 2.1, dropoffLat: 13.52, dropoffLng: 2.12,
          passengerBudget: 1000,
        });

      // Le passager essaie de démarrer sa propre course
      const res = await request(app)
        .patch(`/api/v1/rides/${rideRes.body.data.id}/start`)
        .set('Authorization', `Bearer ${passengerToken}`);
      expect(res.status).toBe(403);
    });
  });
});
