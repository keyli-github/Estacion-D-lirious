FROM node:22-bookworm-slim
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@11.17.0 --activate
COPY . .
RUN if [ -f pnpm-lock.yaml ]; then pnpm install --frozen-lockfile --filter @estacion/api...; else pnpm install --no-frozen-lockfile --filter @estacion/api...; fi
RUN pnpm --filter @estacion/shared build && pnpm --filter @estacion/api build
ENV NODE_ENV=production
EXPOSE 4000
USER node
CMD ["node","apps/api/dist/main.js"]
