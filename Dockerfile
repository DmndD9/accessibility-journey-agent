FROM mcr.microsoft.com/playwright:v1.61.1-noble

WORKDIR /app
ENV CI=true

RUN corepack enable && corepack prepare pnpm@11.7.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN mkdir -p /app/runs && chown -R pwuser:pwuser /app/runs

ENV NODE_ENV=production
EXPOSE 3000
USER pwuser

CMD ["./node_modules/.bin/tsx", "src/server.ts"]
