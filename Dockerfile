# SmartSaver 2.0 — single container: Express API + built React SPA
FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM node:22-alpine AS backend
WORKDIR /app/backend
ENV NODE_ENV=production
COPY backend/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/ ./
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist
# Prisma schema lives outside backend/prisma in prod image path resolution: keep ../frontend/dist reachable
RUN npx prisma generate
EXPOSE 5000
# Apply schema on start (idempotent), then run the server.
CMD ["sh", "-c", "npx prisma db push --skip-generate && node server.js"]
