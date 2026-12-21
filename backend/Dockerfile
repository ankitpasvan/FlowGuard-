FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
RUN addgroup -S flowguard && adduser -S flowguard -G flowguard
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
USER flowguard
EXPOSE 4000 4001 4002
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${HEALTH_PORT:-4000}/health || exit 1
CMD ["node", "src/gateway/server.js"]
