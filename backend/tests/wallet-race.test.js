const request = require('supertest');
const app = require('../src/app');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Ces tests couvrent les correctifs de race condition sur l'argent :
// débit de wallet (retrait, paiement course) rendu atomique via un
// updateMany conditionnel (WHERE balance >= amount) dans une transaction
// Prisma, au lieu d'un "lire le solde puis écrire" qui pouvait laisser
// deux requêtes concurrentes passer le contrôle avant que l'une des deux
// ait débité.
describe('Wallet — race conditions concurrentes', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('POST /api/v1/wallet/withdraw', () => {
    let driverToken, driverId, walletId;

    beforeAll(async () => {
      const otp = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790007001' });
      const ver = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790007001', code: otp.body.devCode });
      driverToken = ver.body.token;
      driverId = ver.body.user.id;
      await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${driverToken}`).send({ name: 'Chauffeur Race Retrait', role: 'DRIVER' });

      // Financer le wallet directement (le topup passe par MyNita, indisponible en test)
      const wallet = await prisma.wallet.upsert({
        where: { userId: driverId },
        update: { balance: 2000 },
        create: { userId: driverId, balance: 2000 },
      });
      walletId = wallet.id;
    });

    it('ne doit jamais permettre à deux retraits concurrents de débiter plus que le solde disponible', async () => {
      // 2000 FCFA de solde, deux retraits de 1400 FCFA en parallèle (2800 > 2000) :
      // un seul doit pouvoir débiter, l'autre doit être bloqué avant tout débit.
      const amount = 1400;
      const phone = '+22790009999';

      const countBefore = await prisma.walletTransaction.count({
        where: { walletId, type: { in: ['WITHDRAWAL_PENDING', 'WITHDRAWAL', 'WITHDRAWAL_FAILED'] } },
      });

      const [resA, resB] = await Promise.all([
        request(app).post('/api/v1/wallet/withdraw').set('Authorization', `Bearer ${driverToken}`).send({ amount, phone }),
        request(app).post('/api/v1/wallet/withdraw').set('Authorization', `Bearer ${driverToken}`).send({ amount, phone }),
      ]);

      // Un seul des deux a pu passer le débit atomique (l'autre doit échouer
      // immédiatement, avant tout appel MyNita — 400 solde insuffisant ou
      // 409 retrait déjà en cours selon le timing exact de la course).
      const blocked = [resA, resB].filter(r => r.status === 400 || r.status === 409);
      expect(blocked.length).toBeGreaterThanOrEqual(1);

      // Preuve directe et déterministe (indépendante du résultat de l'appel
      // MyNita externe) : une seule transaction de retrait a été créée.
      const countAfter = await prisma.walletTransaction.count({
        where: { walletId, type: { in: ['WITHDRAWAL_PENDING', 'WITHDRAWAL', 'WITHDRAWAL_FAILED'] } },
      });
      expect(countAfter - countBefore).toBe(1);

      // Le solde ne doit jamais être négatif, quel que soit l'état final
      // (remboursé si MyNita a échoué, débité sinon).
      const walletAfter = await prisma.wallet.findUnique({ where: { id: walletId } });
      expect(walletAfter.balance).toBeGreaterThanOrEqual(0);
    }, 25000);

    it('doit rejeter un retrait sous le solde disponible', async () => {
      const wallet = await prisma.wallet.findUnique({ where: { id: walletId } });
      const res = await request(app)
        .post('/api/v1/wallet/withdraw')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ amount: wallet.balance + 5000, phone: '+22790009999' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/insuffisant/i);
    });
  });

  describe('POST /api/v1/rides/:id/pay (wallet)', () => {
    let passengerToken, passengerId, driverToken, rideId, walletId, finalPrice;

    beforeAll(async () => {
      const otpP = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790007002' });
      const verP = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790007002', code: otpP.body.devCode });
      passengerToken = verP.body.token;
      passengerId = verP.body.user.id;
      await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${passengerToken}`).send({ name: 'Passager Race Paiement', role: 'PASSENGER' });

      const otpD = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790007003' });
      const verD = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790007003', code: otpD.body.devCode });
      driverToken = verD.body.token;
      await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${driverToken}`).send({ name: 'Chauffeur Race Paiement', role: 'DRIVER' });

      // Financer le wallet passager directement (le topup passe par MyNita, indisponible en test)
      const wallet = await prisma.wallet.upsert({
        where: { userId: passengerId },
        update: { balance: 5000 },
        create: { userId: passengerId, balance: 5000 },
      });
      walletId = wallet.id;

      // Cycle de vie complet jusqu'à COMPLETED pour obtenir un finalPrice
      const rideRes = await request(app).post('/api/v1/rides').set('Authorization', `Bearer ${passengerToken}`).send({
        pickupAddress: 'Plateau', dropoffAddress: 'Wadata',
        pickupLat: 13.5, pickupLng: 2.1, dropoffLat: 13.52, dropoffLng: 2.12,
        passengerBudget: 2000,
      });
      rideId = rideRes.body.data.id;
      finalPrice = 1800;

      const offerRes = await request(app).post('/api/v1/offers').set('Authorization', `Bearer ${driverToken}`).send({ rideId, price: finalPrice });
      await request(app).patch(`/api/v1/offers/${offerRes.body.data.id}/accept`).set('Authorization', `Bearer ${passengerToken}`);
      await request(app).patch(`/api/v1/rides/${rideId}/start`).set('Authorization', `Bearer ${driverToken}`);
      await request(app).patch(`/api/v1/rides/${rideId}/complete`).set('Authorization', `Bearer ${driverToken}`);
    });

    it('ne doit jamais débiter deux fois le passager pour la même course en cas de double paiement concurrent', async () => {
      const [resA, resB] = await Promise.all([
        request(app).post(`/api/v1/rides/${rideId}/pay`).set('Authorization', `Bearer ${passengerToken}`).send({ method: 'wallet' }),
        request(app).post(`/api/v1/rides/${rideId}/pay`).set('Authorization', `Bearer ${passengerToken}`).send({ method: 'wallet' }),
      ]);

      const succeeded = [resA, resB].filter(r => r.status === 200);
      expect(succeeded.length).toBe(1);

      const failed = [resA, resB].filter(r => r.status === 400);
      expect(failed.length).toBe(1);
      expect(failed[0].body.message).toMatch(/déjà été payée|insuffisant/i);

      // Une seule transaction de débit créée pour cette course
      const debitCount = await prisma.walletTransaction.count({
        where: { walletId, type: 'DEBIT', label: { contains: rideId.slice(0, 8) } },
      });
      expect(debitCount).toBe(1);

      // Le solde n'a été débité qu'une seule fois
      const walletAfter = await prisma.wallet.findUnique({ where: { id: walletId } });
      expect(walletAfter.balance).toBe(5000 - finalPrice);
    }, 15000);

    it('doit rejeter un second paiement sur une course déjà payée', async () => {
      const res = await request(app)
        .post(`/api/v1/rides/${rideId}/pay`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ method: 'wallet' });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/déjà été payée/i);
    });
  });

  describe('PATCH /api/v1/rides/:id/cancel — garde-fou d\'état', () => {
    it('doit refuser d\'annuler une course déjà COMPLETED', async () => {
      const otpP = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790007004' });
      const verP = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790007004', code: otpP.body.devCode });
      const passengerToken = verP.body.token;
      await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${passengerToken}`).send({ name: 'Passager Annulation', role: 'PASSENGER' });

      const otpD = await request(app).post('/api/v1/auth/send-otp').send({ phone: '+22790007005' });
      const verD = await request(app).post('/api/v1/auth/verify-otp').send({ phone: '+22790007005', code: otpD.body.devCode });
      const driverToken = verD.body.token;
      await request(app).post('/api/v1/auth/register').set('Authorization', `Bearer ${driverToken}`).send({ name: 'Chauffeur Annulation', role: 'DRIVER' });

      const rideRes = await request(app).post('/api/v1/rides').set('Authorization', `Bearer ${passengerToken}`).send({
        pickupAddress: 'Plateau', dropoffAddress: 'Wadata',
        pickupLat: 13.5, pickupLng: 2.1, dropoffLat: 13.52, dropoffLng: 2.12,
        passengerBudget: 1500,
      });
      const rideId = rideRes.body.data.id;

      const offerRes = await request(app).post('/api/v1/offers').set('Authorization', `Bearer ${driverToken}`).send({ rideId, price: 1400 });
      await request(app).patch(`/api/v1/offers/${offerRes.body.data.id}/accept`).set('Authorization', `Bearer ${passengerToken}`);
      await request(app).patch(`/api/v1/rides/${rideId}/start`).set('Authorization', `Bearer ${driverToken}`);
      await request(app).patch(`/api/v1/rides/${rideId}/complete`).set('Authorization', `Bearer ${driverToken}`);

      const res = await request(app)
        .patch(`/api/v1/rides/${rideId}/cancel`)
        .set('Authorization', `Bearer ${passengerToken}`)
        .send({ reason: 'Test' });
      expect(res.status).toBe(400);

      const ride = await prisma.ride.findUnique({ where: { id: rideId } });
      expect(ride.status).toBe('COMPLETED');
    });
  });

  describe('POST /api/v1/auth/verify-otp — compte désactivé', () => {
    it('doit bloquer la connexion OTP d\'un compte désactivé', async () => {
      const phone = '+22790007006';
      const otp = await request(app).post('/api/v1/auth/send-otp').send({ phone });

      await prisma.user.update({ where: { phone }, data: { isActive: false } });

      const res = await request(app).post('/api/v1/auth/verify-otp').send({ phone, code: otp.body.devCode });
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/désactivé/i);
    });
  });
});
