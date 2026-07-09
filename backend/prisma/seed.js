const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  // ── Admin ──────────────────────────────────────────────────
  const adminPhone    = process.env.ADMIN_PHONE    || '+22790000000';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@2026';
  const hashedAdmin   = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where:  { phone: adminPhone },
    update: { role: 'ADMIN', name: 'Admin Axon Link', isVerified: true, password: hashedAdmin },
    create: {
      phone:      adminPhone,
      name:       'Admin Axon Link',
      role:       'ADMIN',
      isVerified: true,
      isActive:   true,
      password:   hashedAdmin,
    },
  });

  await prisma.wallet.upsert({
    where:  { userId: admin.id },
    update: {},
    create: { userId: admin.id, balance: 0 },
  });

  // ── Chauffeur de test ──────────────────────────────────────
  const driverPhone    = process.env.DRIVER_PHONE    || '+22791000000';
  const driverPassword = process.env.DRIVER_PASSWORD || 'Driver@2026';
  const hashedDriver   = await bcrypt.hash(driverPassword, 10);

  const driver = await prisma.user.upsert({
    where:  { phone: driverPhone },
    update: {
      role: 'DRIVER', name: 'Moussa Diallo', isVerified: true,
      isActive: true, isApproved: true, password: hashedDriver,
    },
    create: {
      phone:      driverPhone,
      name:       'Moussa Diallo',
      role:       'DRIVER',
      isVerified: true,
      isActive:   true,
      isApproved: true,
      password:   hashedDriver,
      rating:     4.8,
      totalTrips: 0,
    },
  });

  await prisma.wallet.upsert({
    where:  { userId: driver.id },
    update: {},
    create: { userId: driver.id, balance: 5000 },
  });

  // Véhicule du chauffeur de test
  const existingVehicle = await prisma.vehicle.findUnique({ where: { driverId: driver.id } });
  if (!existingVehicle) {
    await prisma.vehicle.create({
      data: {
        driverId:    driver.id,
        type:        'SEDAN',
        brand:       'Toyota',
        model:       'Corolla',
        plateNumber: 'NI-1234-AB',
        color:       'Blanc',
        year:        2019,
        licenseType: 'B',
        isActive:    true,
      },
    });
  }

  // Document permis approuvé (pour pouvoir accepter des courses)
  const existingDoc = await prisma.driverDocument.findFirst({
    where: { driverId: driver.id, type: 'LICENSE' },
  });
  if (!existingDoc) {
    await prisma.driverDocument.create({
      data: {
        driverId: driver.id,
        type:     'LICENSE',
        fileUrl:  'https://placehold.co/400x250/E8593C/fff?text=Permis+Moussa',
        status:   'APPROVED',
      },
    });
  }

  // ── Passager de test ───────────────────────────────────────
  const passengerPhone    = process.env.PASSENGER_PHONE    || '+22792000000';
  const passengerPassword = process.env.PASSENGER_PASSWORD || 'Passager@2026';
  const hashedPassenger   = await bcrypt.hash(passengerPassword, 10);

  const passenger = await prisma.user.upsert({
    where:  { phone: passengerPhone },
    update: {
      role: 'PASSENGER', name: 'Fatima Wane', isVerified: true,
      isActive: true, password: hashedPassenger,
    },
    create: {
      phone:      passengerPhone,
      name:       'Fatima Wane',
      role:       'PASSENGER',
      isVerified: true,
      isActive:   true,
      password:   hashedPassenger,
      rating:     5.0,
      totalTrips: 0,
    },
  });

  await prisma.wallet.upsert({
    where:  { userId: passenger.id },
    update: {},
    create: { userId: passenger.id, balance: 10000 },
  });

  // ── Résumé ─────────────────────────────────────────────────
  console.log('');
  console.log('✅ Comptes de test créés / mis à jour');
  console.log('═══════════════════════════════════════════');
  console.log('');
  console.log('👤 ADMIN');
  console.log(`   Téléphone : ${adminPhone}`);
  console.log(`   Mot de passe : ${adminPassword}`);
  console.log(`   → Connexion admin panel (OTP ou mot de passe)`);
  console.log('');
  console.log('🚗 CHAUFFEUR');
  console.log(`   Téléphone : ${driverPhone}  →  saisir : 91000000`);
  console.log(`   Mot de passe : ${driverPassword}`);
  console.log(`   Véhicule : Toyota Corolla 2019 • NI-1234-AB`);
  console.log(`   Solde wallet : 5 000 FCFA`);
  console.log('');
  console.log('🧍 PASSAGER');
  console.log(`   Téléphone : ${passengerPhone}  →  saisir : 92000000`);
  console.log(`   Mot de passe : ${passengerPassword}`);
  console.log(`   Solde wallet : 10 000 FCFA`);
  console.log('');
  console.log('═══════════════════════════════════════════');
  console.log('');
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error('❌ Erreur seed:', e);
    prisma.$disconnect();
    process.exit(1);
  });
