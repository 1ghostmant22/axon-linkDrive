const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Créer l'admin par défaut
  const adminPhone = process.env.ADMIN_PHONE || '+22790000000';

  const admin = await prisma.user.upsert({
    where: { phone: adminPhone },
    update: { role: 'ADMIN', name: 'Admin Axon Link', isVerified: true },
    create: {
      phone: adminPhone,
      name: 'Admin Axon Link',
      role: 'ADMIN',
      isVerified: true,
      isActive: true,
    },
  });

  console.log(`✅ Admin créé/mis à jour : ${admin.name} (${admin.phone})`);
  console.log(`   ID: ${admin.id}`);
  console.log(`   Rôle: ${admin.role}`);
  console.log('');
  console.log('Pour changer le numéro admin, utilisez :');
  console.log('  ADMIN_PHONE=+227XXXXXXXX npm run seed');
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error('❌ Erreur seed:', e);
    prisma.$disconnect();
    process.exit(1);
  });
