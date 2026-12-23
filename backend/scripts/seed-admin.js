// Create or update an ADMIN account from env vars. Never hardcode credentials in code.
// Usage: ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='StrongPass123' npm run seed:admin
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { prisma } = require('../src/lib/db');

(async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'Administrator').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    console.error('Set ADMIN_EMAIL to a valid email');
    process.exit(1);
  }
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    console.error('ADMIN_PASSWORD must be 12+ characters with a letter and a number');
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, role: 'ADMIN', status: 'ACTIVE', name, tokenVersion: { increment: 1 }, failedAttempts: 0, lockedUntil: null },
    create: { email, passwordHash, name, role: 'ADMIN', status: 'ACTIVE' },
  });
  console.log(`Admin ready: ${user.email} (id ${user.id})`);
  await prisma.$disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
