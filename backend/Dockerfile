# Backend runtime image with the full local toolchain:
# - gcc / g++      : C and C++ execution
# - gdb (Python)   : step-by-step C/C++ visualization tracer
# - python3        : Python execution and visualization
# - default JDK    : Java execution
FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    g++ \
    gdb \
    python3 \
    default-jdk-headless \
    which \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install --include=dev

COPY . .
RUN npm run build

ENV NODE_ENV=production
EXPOSE 10000

CMD ["node", "dist/server.js"]
