# =========================================================================
# Dockerfile Production — Mây Travel & Mây AI (TOUR-12 / WBS 6.1 - Cường)
# Kiến trúc MVC + Prisma ORM + Supabase PostgreSQL Cloud
# =========================================================================
FROM node:20-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src/models/prisma/schema.prisma ./src/models/prisma/schema.prisma
RUN npx prisma generate --schema=src/models/prisma/schema.prisma

COPY src ./src
COPY public ./public

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "src/server.js"]
