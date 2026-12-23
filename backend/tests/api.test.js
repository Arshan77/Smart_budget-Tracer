// Integration tests against the real Express app + SQLite test DB.
// Uses backend/prisma/test.db (auto-created), and cleans up test users afterwards.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

// Prisma resolves relative SQLite paths from the schema directory (prisma/).
const TEST_DB = path.resolve(__dirname, '../prisma/test.db');
process.env.DATABASE_URL = 'file:' + TEST_DB.replace(/\\/g, '/');
if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32) {
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-' + 'x'.repeat(40);
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-' + 'y'.repeat(40);
}
if (process.env.SMARTSAVER_TEST_BOOTSTRAP !== '1') {
  // bootstrap DB synchronously in a child, then re-run this file with the flag
  fs.rmSync(TEST_DB, { force: true });
  execSync('npx prisma db push --schema prisma/schema.sqlite.prisma --skip-generate', { cwd: path.resolve(__dirname, '..'), env: process.env, stdio: 'pipe' });
  const r = require('child_process').spawnSync(process.execPath, ['--test-concurrency=1', __filename], { env: { ...process.env, SMARTSAVER_TEST_BOOTSTRAP: '1' }, stdio: 'inherit' });
  process.exit(r.status ?? 1);
}
const bcrypt = require('bcryptjs');
const { prisma } = require('../src/lib/db');
const app = require('../src/app');

let server, base;
const run = Date.now();

async function req(method, p, { token, body, cookie } = {}) {
  const r = await fetch(base + p, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = r.headers.getSetCookie?.() || [];
  let json = null;
  try { json = await r.json(); } catch {}
  return { status: r.status, json, cookies: setCookie };
}

test.before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  server.close();
  await prisma.user.deleteMany({ where: { email: { contains: `t${run}@` } } });
  await prisma.$disconnect();
});

const u1 = { name: 'Test One', email: `t${run}@one.test`, password: 'Password123' };
const u2 = { name: 'Test Two', email: `t${run}@two.test`, password: 'Password123' };
let t1, t2, adminToken, u1Id;

test('register creates a normal USER and returns token', async () => {
  const r = await req('POST', '/api/auth/register', { body: u1 });
  assert.equal(r.status, 201);
  assert.equal(r.json.user.role, 'USER');
  assert.ok(r.json.token);
  t1 = r.json.token;
  u1Id = r.json.user.id;
  assert.ok(r.cookies.some((c) => c.startsWith('ss_refresh=') && c.includes('HttpOnly')));
});

test('register ignores attempt to self-assign ADMIN', async () => {
  const r = await req('POST', '/api/auth/register', { body: { ...u2, role: 'ADMIN' } });
  assert.equal(r.status, 201);
  assert.equal(r.json.user.role, 'USER');
  t2 = r.json.token;
});

test('weak password and duplicate email rejected', async () => {
  assert.equal((await req('POST', '/api/auth/register', { body: { name: 'X', email: `t${run}@weak.test`, password: 'short' } })).status, 400);
  assert.equal((await req('POST', '/api/auth/register', { body: u1 })).status, 400);
});

test('normal user cannot reach admin routes', async () => {
  assert.equal((await req('GET', '/api/admin/users', { token: t1 })).status, 403);
  assert.equal((await req('GET', '/api/admin/stats', { token: t1 })).status, 403);
  const fake = await req('GET', '/api/admin/users', { cookie: 'isAdminLoggedIn=true' });
  assert.equal(fake.status, 401);
});

test('admin login refuses non-admin', async () => {
  const r = await req('POST', '/api/auth/admin/login', { body: { email: u1.email, password: u1.password } });
  assert.equal(r.status, 401);
});

test('seed admin can log in and list users', async () => {
  const email = `t${run}@admin.test`;
  await prisma.user.create({ data: { email, name: 'Admin', passwordHash: await bcrypt.hash('AdminPass123', 4), role: 'ADMIN' } });
  const r = await req('POST', '/api/auth/admin/login', { body: { email, password: 'AdminPass123' } });
  assert.equal(r.status, 200);
  adminToken = r.json.token;
  const list = await req('GET', `/api/admin/users?q=t${run}@`, { token: adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.json.total >= 2);
});

test('goal: adding more than target is capped at target', async () => {
  const g = await req('POST', '/api/savings', { token: t1, body: { title: 'Phone', targetAmount: 1000, icon: 'target' } });
  assert.equal(g.status, 201);
  const id = g.json.goal.id;
  const a1 = await req('POST', `/api/savings/${id}/allocate`, { token: t1, body: { amount: 400 } });
  assert.equal(a1.json.goal.savedCents, 40000);
  const a2 = await req('POST', `/api/savings/${id}/allocate`, { token: t1, body: { amount: 900 } });
  assert.equal(a2.json.goal.savedCents, 100000);
  assert.equal(a2.json.capped, true);
  assert.equal(a2.json.appliedCents, 60000);
  const a3 = await req('POST', `/api/savings/${id}/allocate`, { token: t1, body: { amount: 50 } });
  assert.equal(a3.status, 400);
  const w = await req('POST', `/api/savings/${id}/allocate`, { token: t1, body: { amount: -5000 } });
  assert.equal(w.json.goal.savedCents, 0);
  assert.equal(w.json.capped, true);
});

test('goal: target cannot go below saved amount', async () => {
  const g = await req('POST', '/api/savings', { token: t1, body: { title: 'Bike', targetAmount: 5000 } });
  const id = g.json.goal.id;
  await req('POST', `/api/savings/${id}/allocate`, { token: t1, body: { amount: 3000 } });
  const bad = await req('PUT', `/api/savings/${id}`, { token: t1, body: { targetAmount: 2000 } });
  assert.equal(bad.status, 400);
});

test('transactions: rejects bad amounts, enforces ownership', async () => {
  assert.equal((await req('POST', '/api/transactions', { token: t1, body: { title: 'x', amount: -5, type: 'expense', category: 'food' } })).status, 400);
  assert.equal((await req('POST', '/api/transactions', { token: t1, body: { title: 'x', amount: 10, type: 'expense', category: 'salary' } })).status, 400);
  const t = await req('POST', '/api/transactions', { token: t1, body: { title: 'Lunch', amount: 250.5, type: 'expense', category: 'food', date: '2026-12-20' } });
  assert.equal(t.status, 201);
  const id = t.json.transaction.id;
  assert.equal(t.json.transaction.amountCents, 25050);
  // other user cannot delete or edit
  assert.equal((await req('DELETE', `/api/transactions/${id}`, { token: t2 })).status, 404);
  assert.equal((await req('PUT', `/api/transactions/${id}`, { token: t2, body: { title: 'hack' } })).status, 404);
  assert.equal((await req('DELETE', `/api/transactions/${id}`, { token: t1 })).status, 200);
});

test('budgets: summary math and over-budget detection', async () => {
  await req('POST', '/api/budgets', { token: t1, body: { category: 'food', limit: 1000 } });
  await req('POST', '/api/transactions', { token: t1, body: { title: 'Dinner', amount: 1250, type: 'expense', category: 'food', date: new Date().toISOString() } });
  const b = await req('GET', '/api/budgets', { token: t1 });
  const food = b.json.budgets.find((x) => x.category === 'food');
  assert.equal(food.status, 'over');
  assert.equal(food.overCents, 25000);
});

test('admin can disable a user and their token stops working immediately', async () => {
  const r = await req('PATCH', `/api/admin/users/${u1Id}/status`, { token: adminToken, body: { status: 'DISABLED' } });
  assert.equal(r.status, 200);
  assert.equal(r.json.user.status, 'DISABLED');
  const me = await req('GET', '/api/auth/me', { token: t1 });
  assert.equal(me.status, 401);
  // re-enable for cleanup
  await req('PATCH', `/api/admin/users/${u1Id}/status`, { token: adminToken, body: { status: 'ACTIVE' } });
});

test('admin cannot delete or disable self', async () => {
  const me = await req('GET', '/api/auth/me', { token: adminToken });
  assert.equal((await req('PATCH', `/api/admin/users/${me.json.user.id}/status`, { token: adminToken, body: { status: 'DISABLED' } })).status, 400);
  assert.equal((await req('DELETE', `/api/admin/users/${me.json.user.id}`, { token: adminToken })).status, 400);
});

test('refresh rotates token and old one is rejected', async () => {
  const login = await req('POST', '/api/auth/login', { body: { email: u1.email, password: u1.password } });
  const c1 = login.cookies.find((c) => c.startsWith('ss_refresh=')).split(';')[0];
  const r1 = await req('POST', '/api/auth/refresh', { cookie: c1 });
  assert.equal(r1.status, 200);
  const c2 = r1.cookies.find((c) => c.startsWith('ss_refresh=')).split(';')[0];
  assert.notEqual(c1, c2);
  assert.equal((await req('POST', '/api/auth/refresh', { cookie: c1 })).status, 401); // replay rejected
  assert.equal((await req('POST', '/api/auth/refresh', { cookie: c2 })).status, 200);
});

test('account lockout after 5 failed attempts', async () => {
  for (let i = 0; i < 5; i++) await req('POST', '/api/auth/login', { body: { email: u2.email, password: 'WrongPass123' } });
  const r = await req('POST', '/api/auth/login', { body: { email: u2.email, password: u2.password } });
  assert.equal(r.status, 429);
  await prisma.user.update({ where: { email: u2.email }, data: { lockedUntil: null, failedAttempts: 0 } });
});
