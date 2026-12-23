require('dotenv').config();
const app = require('./src/app');
const { prisma } = require('./src/lib/db');

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`SmartSaver API running on http://localhost:${PORT}`);
});

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 8000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => console.error('[unhandledRejection]', err));
