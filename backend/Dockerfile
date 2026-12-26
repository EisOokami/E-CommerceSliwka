FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN [ -f migrations/baseline/0000_initial.sql ] || npx tsx scripts/generate-baseline.mjs


FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY assets ./assets
COPY scripts ./scripts
COPY docs ./docs
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/migrations ./migrations

RUN mkdir -p /var/logs/app /app/uploads && chown -R node:node /var/logs/app /app/uploads
USER node

EXPOSE 3001

CMD ["node", "dist/app.js"]
