require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();
const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key';

app.use(cors());
app.use(express.json());

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access denied' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// --- AUTH ROUTES ---
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword },
    });
    res.json({ message: 'User created successfully' });
  } catch (error) {
    res.status(400).json({ error: 'User already exists' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return res.status(400).json({ error: 'Invalid credentials' });

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) return res.status(400).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

// --- TRANSACTION ROUTES ---
app.get('/api/transactions', authenticateToken, async (req, res) => {
  const transactions = await prisma.transaction.findMany({
    where: { userId: req.user.id },
    orderBy: { date: 'desc' }
  });
  res.json(transactions);
});

app.post('/api/transactions', authenticateToken, async (req, res) => {
  const { title, amount, type, category, date } = req.body;
  try {
    const transaction = await prisma.transaction.create({
      data: {
        title, amount, type, category, date: new Date(date || Date.now()),
        userId: req.user.id
      }
    });
    res.json(transaction);
  } catch (error) {
    res.status(400).json({ error: 'Failed to create transaction' });
  }
});

// --- BUDGET ROUTES ---
app.get('/api/budgets', authenticateToken, async (req, res) => {
  const budgets = await prisma.budget.findMany({ where: { userId: req.user.id } });
  res.json(budgets);
});

app.post('/api/budgets', authenticateToken, async (req, res) => {
  const { category, limit } = req.body;
  try {
    const budget = await prisma.budget.upsert({
      where: { userId_category: { userId: req.user.id, category } },
      update: { limit },
      create: { category, limit, userId: req.user.id }
    });
    res.json(budget);
  } catch (error) {
    res.status(400).json({ error: 'Failed to save budget' });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
