const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const adminPhone    = process.env.ADMIN_PHONE    || '+22790000000';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@2026';

  const hashedPwd = await bcrypt.hash(adminPassword, 10);

  const admin = await prisma.user.upsert({
    where:  { phone: adminPhone },
    update: { role: 'ADMIN', name: 'Admin Axon Link', isVerified: true, password: hashedPwd },
    create: {
      phone:      adminPhone,
      name:       'Admin Axon Link',
      role:       'ADMIN',
      isVerified: true,
      isActive:   true,
      password:   hashedPwd,
    },
  });

  // Wallet admin (facultatif mais évite des erreurs si on l'utilise)
  await prisma.wallet.upsert({
    where:  { userId: admin.id },
    update: {},
    create: { userId: admin.id, balance: 0 },
  });

  console.log('');
  console.log('✅ Compte admin créé / mis à jour');
  console.log('─────────────────────────────────────');
  console.log(`   Téléphone : ${adminPhone}`);
  console.log(`   Mot de passe : ${adminPassword}`);
  console.log(`   Rôle : ${admin.role}`);
  console.log(`   ID : ${admin.id}`);
  console.log('─────────────────────────────────────');
  console.log('');
  console.log('Connexion admin panel : OTP avec ce numéro');
  console.log('Connexion app mobile  : mot de passe avec ce numéro');
  console.log('');
  console.log('Pour personnaliser :');
  console.log('  ADMIN_PHONE=+227XXXXXXXX ADMIN_PASSWORD=MonPwd npm run seed');
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error('❌ Erreur seed:', e);
    prisma.$disconnect();
    process.exit(1);
  });
