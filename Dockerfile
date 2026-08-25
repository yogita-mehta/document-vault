FROM oven/bun:1-alpine AS base
WORKDIR /app

# Install system dependencies needed for Prisma
RUN apk add --no-cache openssl

FROM base AS install
RUN mkdir -p /temp/dev
COPY package.json /temp/dev/
RUN cd /temp/dev && bun install

FROM base AS prerelease
COPY --from=install /temp/dev/node_modules node_modules
COPY . .
RUN bun x prisma generate

FROM base AS release
COPY --from=prerelease /app/node_modules node_modules
COPY --from=prerelease /app/src src
COPY --from=prerelease /app/prisma prisma
COPY --from=prerelease /app/package.json package.json

EXPOSE 4000
ENTRYPOINT [ "bun", "run", "src/index.ts" ]
