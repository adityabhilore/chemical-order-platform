// Seeds the FIRST admin user, and nothing else.
// Business rule 9: no products, categories, brands or numbers are hardcoded;
// the admin adds all real data through the Admin Panel.
//
// Run:  npm run db:seed -w server
// Safe to run again: an existing user is never changed (password is not reset).
import { prisma } from '../src/lib/prisma.js';
import { hashPassword, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from '../src/utils/password.js';

function readSeedConfig() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.SEED_ADMIN_NAME?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD;

  const problems = [];
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    problems.push('SEED_ADMIN_EMAIL must be a valid email address');
  }
  if (!name) problems.push('SEED_ADMIN_NAME is required');
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    problems.push(`SEED_ADMIN_PASSWORD must be at least ${PASSWORD_MIN_LENGTH} characters`);
  } else if (Buffer.byteLength(password) > PASSWORD_MAX_LENGTH) {
    problems.push(`SEED_ADMIN_PASSWORD must be at most ${PASSWORD_MAX_LENGTH} bytes`);
  }

  if (problems.length) {
    console.error('\n❌ Cannot seed the admin user:');
    problems.forEach((p) => console.error(`   - ${p}`));
    console.error('\nSet these in server/.env (see server/.env.example).\n');
    process.exit(1);
  }
  return { email, name, password };
}

async function main() {
  const { email, name, password } = readSeedConfig();

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`ℹ️  User ${email} already exists (role: ${existing.role}). Nothing changed.`);
    return;
  }

  await prisma.user.create({
    data: { email, name, role: 'ADMIN', passwordHash: await hashPassword(password) },
  });
  console.log(`✅ Admin user created: ${email}`);
  console.log('   You can now remove SEED_ADMIN_PASSWORD from server/.env.');
}

main()
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
