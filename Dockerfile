# Multi-stage Dockerfile for RPL-3.0 Web (Next.js 15)
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . ./

# Goes into the pages when they are built. The other values are in .env.production.
ARG NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=""
ENV NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=${NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET}

RUN npm run build

# Stage 2: Production
FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production

# Copy built assets and dependencies
COPY --from=builder /app/package.json /app/package-lock.json ./
# The server reads it when it starts too: without it, it compresses the live results and holds them back.
COPY --from=builder /app/next.config.mjs ./
COPY --from=builder /app/.next /app/.next
COPY --from=builder /app/public /app/public
COPY --from=builder /app/node_modules /app/node_modules

# The port of kubernetes/services/web.yaml, the same one as the old app's nginx: while the new version
# starts, the service keeps reaching the old one.
EXPOSE 80

# Longer than the 600 seconds that Google's load balancer keeps its connections. With Next's 5 seconds, it can
# send a request through a connection that has just been closed, and the browser gets a 502.
CMD ["node_modules/.bin/next", "start", "-p", "80", "--keepAliveTimeout", "620000"]
