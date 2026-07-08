const request = require('supertest');
const app = require('../src/app');

describe('Offers API', () => {
  let passengerToken, driverToken, rideId;

  beforeAll(async () => {
    const otpP = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790004001' });
    const verP = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790004001', code: otpP.body.devCode });
    passengerToken = verP.body.token;
    await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${passengerToken}`).send({ name: 'Passager Offre', role: 'PASSENGER' });

    const otpD = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790004002' });
    const verD = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790004002', code: otpD.body.devCode });
    driverToken = verD.body.token;
    await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${driverToken}`).send({ name: 'Chauffeur Offre', role: 'DRIVER' });

    const rideRes = await request(app)
      .post('/api/v1/rides')
      .set('Authorization', `Bearer ${passengerToken}`)
      .send({
        pickupAddress: 'Rond-point Université', dropoffAddress: 'Grand Marché',
        pickupLat: 13.5, pickupLng: 2.1, dropoffLat: 13.52, dropoffLng: 2.12,
        passengerBudget: 2000,
      });
    rideId = rideRes.body.data?.id;
  });

  describe('POST /api/v1/offers', () => {
    it('should reject offer with invalid price', async () => {
      const res = await request(app)
        .post('/api/v1/offers')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ rideId, price: 50 });
      expect(res.status).toBe(400);
    });

    it('should create valid offer', async () => {
      const res = await request(app)
        .post('/api/v1/offers')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ rideId, price: 1800, message: 'Je suis à 5 min' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.price).toBe(1800);
    });
  });

  describe('Authorization on accept/reject', () => {
    it('should block driver from accepting own offer', async () => {
      const rideRes = await request(app)
        .post('/api/v1/rides')
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({
          pickupAddress: 'Plateau Dosso', dropoffAddress: 'Université Abdou',
          pickupLat: 13.5, pickupLng: 2.1, dropoffLat: 13.52, dropoffLng: 2.12,
          passengerBudget: 1500,
        });

      const offerRes = await request(app)
        .post('/api/v1/offers')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ rideId: rideRes.body.data?.id, price: 1400 });

      const res = await request(app)
        .patch(`/api/v1/offers/${offerRes.body.data?.id}/accept`)
        .set('Authorization', `Bearer ${driverToken}`);
      expect(res.status).toBe(403);
    });
  });
});
