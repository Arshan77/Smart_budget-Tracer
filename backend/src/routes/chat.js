const express = require('express');
const { prisma } = require('../lib/db');
const { format } = require('../lib/money');
const { summarize } = require('../lib/ledger');
const { asyncRoute, bad, notFound, clampStr, isNonEmptyString } = require('../lib/http');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// The Gemini key stays on the server. The browser never sees it.
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

async function buildContext(userId) {
  const [user, txs, budgets, goals] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { name: true } }),
    prisma.transaction.findMany({ where: { userId }, orderBy: { date: 'desc' }, take: 30 }),
    prisma.budget.findMany({ where: { userId } }),
    prisma.savingsGoal.findMany({ where: { userId } }),
  ]);
  const s = summarize(txs);
  const lines = [
    `You are a warm, encouraging personal finance assistant inside SmartSaver. Be concise, plain text, amounts in Indian Rupees (₹).`,
    `User name: ${user?.name || 'User'}`,
    `Total income: ₹${format(s.incomeCents)} | Total expenses: ₹${format(s.expenseCents)} | Balance: ₹${format(s.balanceCents)}`,
    `Recent transactions:`,
    ...txs.slice(0, 12).map((t) => `- ${t.type === 'income' ? '+' : '-'}₹${format(t.amountCents)} ${t.category} (${t.title}) ${new Date(t.date).toISOString().slice(0, 10)}`),
    `Budgets: ${budgets.map((b) => `${b.category}: ₹${format(b.limitCents)}`).join(', ') || 'none'}`,
    `Savings goals: ${goals.map((g) => `${g.title}: ₹${format(g.savedCents)} of ₹${format(g.targetCents)}`).join(', ') || 'none'}`,
  ];
  return lines.join('\n');
}

router.get('/sessions', asyncRoute(async (req, res) => {
  const sessions = await prisma.chatSession.findMany({
    where: { userId: req.user.id },
    orderBy: { updatedAt: 'desc' },
    take: 50,
    include: { messages: { orderBy: { createdAt: 'asc' }, take: 200 } },
  });
  res.json({ sessions });
}));

router.post('/sessions', asyncRoute(async (req, res) => {
  const title = clampStr(req.body?.title, 60) || 'New chat';
  const session = await prisma.chatSession.create({ data: { userId: req.user.id, title } });
  res.status(201).json({ session: { ...session, messages: [] } });
}));

router.delete('/sessions/:id', asyncRoute(async (req, res) => {
  const del = await prisma.chatSession.deleteMany({ where: { id: req.params.id, userId: req.user.id } });
  if (del.count === 0) throw notFound('Chat not found');
  res.json({ ok: true });
}));

/** POST /api/chat/sessions/:id/messages — persists the user message and streams the reply as SSE. */
router.post('/sessions/:id/messages', asyncRoute(async (req, res) => {
  const text = clampStr(req.body?.message, 2000);
  if (!isNonEmptyString(text)) throw bad('Type a message first');
  const session = await prisma.chatSession.findFirst({ where: { id: req.params.id, userId: req.user.id }, include: { messages: { orderBy: { createdAt: 'asc' }, take: 30 } } });
  if (!session) throw notFound('Chat not found');

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: 'AI assistant is not configured on the server yet (GEMINI_API_KEY missing).' });
    return;
  }

  await prisma.chatMessage.create({ data: { sessionId: session.id, role: 'user', text } });
  if (session.messages.filter((m) => m.role === 'user').length === 0 && session.title === 'New chat') {
    await prisma.chatSession.update({ where: { id: session.id }, data: { title: text.split(/\s+/).slice(0, 4).join(' ').slice(0, 50) } });
  }

  const context = await buildContext(req.user.id);
  const contents = [
    ...session.messages.slice(-12).map((m) => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text }] })),
    { role: 'user', parts: [{ text: `${context}\n\nUser question: ${text}` }] },
  ];

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let botText = '';
  try {
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents, generationConfig: { maxOutputTokens: 1024, temperature: 0.7 } }),
    });
    if (!upstream.ok || !upstream.body) {
      const err = await upstream.text().catch(() => '');
      throw new Error(upstream.status === 429 ? 'AI is busy right now, try again shortly.' : `AI request failed (${upstream.status})${err ? '' : ''}`);
    }
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const data = JSON.parse(payload);
          const part = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (part) {
            botText += part;
            res.write(`data: ${JSON.stringify({ text: part })}\n\n`);
          }
        } catch { /* ignore malformed chunk */ }
      }
    }
    if (botText.trim()) {
      await prisma.chatMessage.create({ data: { sessionId: session.id, role: 'model', text: botText } });
      await prisma.chatSession.update({ where: { id: session.id }, data: { updatedAt: new Date() } });
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  } catch (e) {
    res.write(`data: ${JSON.stringify({ error: e.message || 'AI request failed' })}\n\n`);
  } finally {
    res.end();
  }
}));

module.exports = router;
