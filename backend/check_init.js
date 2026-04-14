const { PrismaClient } = require('@prisma/client');
try {
  const prisma = new PrismaClient();
} catch (e) {
  require('fs').writeFileSync('init_err.json', JSON.stringify({msg: e.message, name: e.name, stack: e.stack}));
}
