# SmartSaver

Live demo: **https://smartsaver-nine.vercel.app** (admin panel at `/admin`)

A personal finance app — track income and expenses, set monthly budgets, save towards goals, and talk to an AI assistant about your spending. There's also an admin panel for managing users.

## Demo video

A quick walkthrough after login: dashboard, adding an expense, budgets, creating a goal and adding more than the target (it gets capped), the AI assistant, dark mode, settings, and the admin panel.

![SmartSaver demo](docs/demo.gif)

If the GIF doesn't load, the full quality video is here: [docs/demo.mp4](docs/demo.mp4)

## What's inside

- **Dashboard** – balance, monthly income/expense, cash flow chart, category breakdown, and how your spending is pacing this month.
- **Transactions** – add income or expenses, filter by category, search and delete.
- **Budgets** – set a monthly limit per category and see how much is left or over.
- **Savings goals** – pick an icon, set a target, and add or withdraw money. You can't go over the target: if a goal is ₹1,000 and you add ₹1,500, only ₹1,000 is taken and you get a message saying so.
- **AI assistant** – chat about your finances. Needs a Gemini key, otherwise it shows as off.
- **Admin panel** – at `/admin`. View stats, search users, disable/enable accounts, reset passwords, delete users, send an announcement, and read the audit log.
- **Light and dark mode**, works on mobile.

## Run it locally

You need Node 20+.

Backend:

```bash
cd backend
cp .env.example .env
npm install
npx prisma db push
npm run seed:admin
npm run dev
```

Before running, open `backend/.env` and fill in `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (the file has the command to generate them), plus `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the admin account. `GEMINI_API_KEY` is optional.

Frontend (second terminal):

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The login page links to the admin login at `/admin`.

## Tests

```bash
cd backend && npm test
cd frontend && npm run lint
```

## Deploying

The repo is set up for [Vercel](https://vercel.com) with a Neon Postgres database. `vercel.json` defines two services: `frontend/` (Vite) and `backend/` (Express). The backend's build runs Prisma generate and `prisma db push` against `DATABASE_URL`, so the schema is applied on deploy.

Required environment variables (production): `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGIN` (the public URL), optional `GEMINI_API_KEY`. Create the admin once with `ADMIN_EMAIL` / `ADMIN_PASSWORD` running `npm run seed:admin` against the production database.

The repo also has a `Dockerfile` and `docker-compose.yml` for a single-container deploy (Express serves the built SPA). Set `NODE_ENV=production`, use HTTPS, and give it a Postgres `DATABASE_URL`. SQLite is only used for local development (`backend/prisma/schema.sqlite.prisma`).

## Notes

- All money is stored in paise as integers, so there are no floating point rounding issues.
- The AI key stays on the server; the browser never sees it.
- Admin accounts are created with `npm run seed:admin`, not hardcoded.
- `PROJECT_ANALYSIS.md` has the notes from the original audit, `design/mockup.html` is the design mockup, `scripts/record-demo.js` is the script used to record the demo.
