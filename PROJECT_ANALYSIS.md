# SmartSaver 2.0 — Project Analysis

Analyzed: 2026-12-22. Scope: `backend/` (Express + Prisma), `frontend/` (Vite + React 19).

## 1. What exists today

```
smart saving 2.0/
├─ backend/                 Express 5 + Prisma 5 (SQLite schema, MySQL in .env)
│  ├─ server.js             ALL backend code: 101 lines, 8 routes
│  ├─ prisma/schema.prisma  User, Transaction, Budget, SavingsGoal
│  ├─ prisma/dev.db         committed to git (empty, 0 users)
│  ├─ .env                  only DATABASE_URL (mysql://...) — gitignored
│  ├─ check_*.js, test*.js  throwaway antigravity scratch files
│  └─ *_err.txt, *.log      stale error logs
└─ frontend/                Vite 8 + React 19 + react-router 7 + recharts + lucide
   ├─ src/context/AuthContext.jsx     "auth" = localStorage array, plaintext passwords
   ├─ src/context/BudgetContext.jsx   ALL user data = localStorage per email
   ├─ src/pages/  Login, Dashboard, Transactions, Budgets, Savings, ChatPage
   ├─ src/pages/  AdminLogin, AdminDashboard (untracked, new)
   └─ src/components/  Layout, AIChatbot (unused)
```

### The core finding: two disconnected apps

- **Frontend never calls the backend.** Zero `fetch` to `localhost:5000` / `/api/*`. The only `fetch` in the repo goes straight to Google Gemini from the browser.
- **Auth, transactions, budgets, savings, admin** all read/write `localStorage`. Every user's data lives only in their own browser. Clearing storage = data gone. Another device = empty account.
- **Backend** is a half-finished skeleton (register/login/transactions/budgets only; no savings routes, no update/delete, no admin routes, no CORS config, no rate limiting, no tests).
- **Admin panel is fake security:** hardcoded `arshanadmin01@gmail.com` / `admin123` in `AdminLogin.jsx:15`, gate is `sessionStorage.isAdminLoggedIn = 'true'`. Anyone can set it from devtools. User list is read from `localStorage` — the admin only sees users on their own machine.
- `backend/prisma/schema.prisma` uses `provider = "sqlite"` with `url = "file:./dev.db"` while `.env` has a MySQL URL; `prisma.config.ts` (Prisma 7 format) conflicts with installed Prisma 5.22 — `prisma_err.txt` shows a failed attempt. DB target is undecided/broken.

## 2. Security findings (ranked)

| # | Severity | Issue | Where |
|---|---|---|---|
| 1 | Critical | Passwords stored in plaintext in localStorage (`users` array) | `AuthContext.jsx:44`, `AdminLogin.jsx:15` |
| 2 | Critical | Admin credentials hardcoded in client bundle; auth = sessionStorage flag | `AdminLogin.jsx:12-18`, `AdminDashboard.jsx:12` |
| 3 | Critical | JWT fallback secret `'super-secret-key'`; tokens never expire (`jwt.sign` no `expiresIn`) | `server.js:11,51` |
| 4 | Critical | Backend trusts client entirely: no input validation on register/login/transactions/budgets; `password` can be undefined → bcrypt throws; negative/NaN amounts accepted | `server.js:30-97` |
| 5 | High | `cors()` wide open (`*`) | `server.js:13` |
| 6 | High | No rate limiting anywhere → brute-force login/register, Gemini key abuse | `server.js`, `Login.jsx` |
| 7 | High | Gemini API key stored in `localStorage` and sent from browser (`?key=...` in URL) — leaks via XSS, browser history, extensions. Both `ChatPage.jsx:215` and `AIChatbot.jsx:121` | `ChatPage.jsx:44`, `AIChatbot.jsx:16` |
| 8 | High | No `helmet`, no security headers, no HTTPS/HSTS config, no request size limit | `server.js` |
| 9 | High | User-scoped data in localStorage keyed by email → no real isolation; XSS = full financial data theft | `BudgetContext.jsx:10` |
| 10 | Medium | Admin delete has no confirmation modal consistency; user deletion hard-deletes rows with FK children (will fail on Postgres once wired) | `AdminDashboard.jsx:35`, `schema.prisma` |
| 11 | Medium | No session expiry / logout doesn't clear token (`Layout.jsx:32` only navigates) | `Layout.jsx:32` |
| 12 | Medium | `.env` in repo folder; only gitignored — `dev.db` is tracked in git (may later hold real user data) | `git ls-files` |
| 13 | Medium | `AdminDashboard` renders users with `user.name.toLowerCase()` → crash if name null | `AdminDashboard.jsx:31` |
| 14 | Low | Error messages leak existence (`User already exists`, `Invalid credentials` vs `Access denied`) | `server.js` |
| 15 | Low | No CSRF strategy if cookies adopted; no password policy; no email verification | — |
| 16 | Low | `prisma.$disconnect`/process error handlers missing; unhandled async throws crash Express 5 process | `server.js` |

## 3. Production-readiness gaps

- **No deployment config**: no Dockerfile, no build/start scripts in backend `package.json` (only placeholder `test`), no `prisma migrate` history, no `.env.example`.
- **No structured logging / health endpoint / graceful shutdown.**
- **Frontend**: no route guards (`Layout` renders for anonymous users — `/dashboard` accessible without login, shows `smartSaver_anon_` data); `AIChatbot.jsx` dead code; `App.css`, `hero.png`, `react.svg`, `vite.svg` unused; `vite_error.log`, `start_err.txt` clutter.
- **No error boundary, no loading states, no toasts** (uses `alert()` in ChatPage/AIChatbot).
- **Accessibility**: clickable `div`s without keyboard handlers (avatar, password eye), no labels on icon buttons, emoji-as-icons.
- **Mobile**: sidebar fixed 250px, `height: 100vh` sticky, grids hardcode 300–350px min → breaks under 480px. No hamburger.
- **Theme**: dark-only palette + light override partially missing tokens (e.g. `--success/--danger` fine, but many hardcoded `rgba(139,92,246,…)` purple glows remain → won't follow new palette).
- **Performance**: Dashboard recomputes all aggregates in `useMemo` fine, but ChatPage stores all sessions in localStorage and re-writes whole blob every stream chunk (O(n²) during streaming).
- **Tests**: none.

## 4. Feature inventory (what to keep, what to add)

Current user features: login/register, dashboard (balance/income/expense, area + pie charts, date filter, smart insight), transactions (add income/expense, delete), budgets (set/delete per category, progress), savings goals (create, allocate funds, delete), AI chat (Gemini, voice in/out, sessions), admin (list users, toggle active, delete).

Requested admin panel "lots of things" — proposed scope for phase 2:
- Real admin accounts with role (`ADMIN`) in DB, bcrypt-hashed, JWT with short expiry + refresh, separate admin login, audit log of admin actions.
- Metrics: total users, active today, new signups chart, total transactions volume, AI usage, storage.
- User management: search/paginate, view detail, activate/deactivate, force logout, reset password, soft-delete + restore, export CSV.
- Content: manage categories, broadcast announcement, feature flags.
- System: health, DB backup trigger, error log viewer, rate-limit config.

## 5. Proposed production architecture

```
Browser (Vite React SPA, static on Vercel/Netlify)
   │  HTTPS, fetch /api/* (same-origin via rewrite or VITE_API_URL)
   ▼
Express API (Node 24, hosted Railway/Render/Fly/VPS behind Caddy/Nginx TLS)
   ├─ helmet, cors(origin allowlist), express-rate-limit, zod validation
   ├─ auth: bcrypt(12), JWT 15m access in memory + httpOnly refresh cookie (SameSite=Strict, Secure)
   ├─ /api/auth, /api/transactions, /api/budgets, /api/savings, /api/admin/*, /api/ai/chat (proxy)
   └─ Prisma → PostgreSQL (managed: Neon/Supabase/Railway)
AI: server-side proxy holds GEMINI_API_KEY; browser never sees key.
```

Security baseline checklist: input validation (zod), parameterized via Prisma (already), ownership checks `where: { id, userId }`, rate limits per IP+route, helmet + strict CORS, no secrets in code, `.env.example`, HTTPS only, secure cookies, account lockout/backoff, audit trail, least-privilege DB user, dependency audit (`npm audit`), remove committed `dev.db` + scratch logs, error handler that never leaks stack in prod.

## 6. Proposed roadmap

1. **Design approval** (now): review `design/mockup.html` + palette below.
2. **Backend rebuild**: Postgres schema + migrations, modular routes, zod, auth hardening, admin API, AI proxy, tests.
3. **Frontend data layer**: replace localStorage contexts with API client + auth guards + admin routes protected by role.
4. **Design implementation**: new palette tokens, replace emoji with lucide icons, responsive sidebar, mobile pass.
5. **Admin panel build-out** per scope above.
6. **Hardening & deploy**: Docker, envs, CI, live deploy, smoke tests.

## 7. New palette

From your swatch (used as-is) + derived shades:

| Token | Hex | Use |
|---|---|---|
| Amber (primary) | `#D98327` | primary actions, highlights, active nav |
| Cream | `#ECE8AF` | light surface, subtle accent |
| Leaf | `#4A943E` | success, income, positive progress |
| Forest (ink) | `#186049` | deep surface, headings, dark base |
| Forest 900 | `#0E3B2E` | dark bg |
| Forest 800 | `#12493A` | dark card |
| Amber 600 | `#B86B1B` | hover/pressed |
| Amber 100 | `#F6E3CB` | tint bg |
| Leaf 700 | `#3A7A31` | hover success |
| Coral | `#C94F3D` | danger/expense (warm, fits amber) |
| Sand | `#F7F4E6` | light bg |
| Charcoal | `#1F2A24` | dark text on light |

Contrast notes: white on `#D98327` ≈ 3.0:1 → use dark `#1F2A24` text on amber for large buttons or darken to `#B86B1B` (4.2:1) for small text. White on `#186049` ≈ 7.5:1 ✓. `#4A943E` with white ≈ 3.4:1 → use for icons/bars, text on light bg only with Leaf 700.

## 8. Emoji replacement plan

Current emoji usage: Dashboard insight (🎉🔥⭐🌱🎯🧠), Transactions/Budgets categories (🍔🏠🚗🎉💡📦📝💰📈💼🎁), Savings icons (💰🚗🏖️🏠💍🎓🏥🚀).
Replace with lucide-react line icons stored as category keys (`food`, `housing`, `transport`, …) instead of emoji strings; old records map by stripping leading emoji on migration. New savings goals pick icon from a lucide set. Mockup shows target look.
