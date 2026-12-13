# Timestamp: 2026-12-13 | Version: 1.0-beta.2-dev | Author & Credits: https://www.alawise.es/1-s
FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run lint && npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 T42_HOST_LABEL=excalibur
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
# Keep the downloadable web sources in sync with the running service.
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/deploy ./deploy
COPY --from=builder /app/*.ts /app/*.json /app/*.md /app/index.html /app/.env.example /app/.dockerignore /app/.gitignore ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1 || exit 1
CMD ["node", "server.ts"]
