FROM node:22-alpine
LABEL org.opencontainers.image.source=https://github.com/ShadyApp/ShadyGames \
      org.opencontainers.image.description="Tableau de bord du studio Shady Games"
WORKDIR /app
ENV NODE_ENV=production DATA_DIR=/data PORT=8080
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server ./server
COPY public ./public
COPY config.example.yml .env.example ./
EXPOSE 8080
VOLUME /data
HEALTHCHECK --interval=60s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
CMD ["node", "server/index.js"]
