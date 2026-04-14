const { PrismaClient } = require('@prisma/client');
const { PrismaMysql } = require('@prisma/adapter-mysql');
const mysql = require('mysql2/promise');
try {
  const connectionString = process.env.DATABASE_URL || "mysql://johndoe:randompassword@localhost:3306/mydb";
  const pool = mysql.createPool(connectionString);
  const adapter = new PrismaMysql(pool);
  const prisma = new PrismaClient({ adapter });
  require('fs').writeFileSync('init_err.json', JSON.stringify({status: "ok"}));
} catch (e) {
  require('fs').writeFileSync('init_err.json', JSON.stringify({msg: e.message, name: e.name, stack: e.stack}));
}
