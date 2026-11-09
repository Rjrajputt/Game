# Velvet Royale - container build for Northflank (or any Docker host).
# The repository holds just two files: this Dockerfile and velvet-app.zip.
FROM node:22-bookworm-slim
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends unzip ca-certificates python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY velvet-app.zip /tmp/velvet-app.zip
RUN unzip -q /tmp/velvet-app.zip -d /app && rm /tmp/velvet-app.zip \
    && npm ci --omit=dev --ignore-scripts=false \
    && node -e "new (require('better-sqlite3'))(':memory:').close();console.log('SQLite OK')" \
    && apt-get purge -y python3 make g++ && apt-get autoremove -y && rm -rf /root/.npm
ENV PORT=8080 TRUST_PROXY=1 DATA_DIR=/data NODE_OPTIONS=--max-old-space-size=320
EXPOSE 8080
VOLUME ["/data"]
CMD ["node", "nf-start.js"]
