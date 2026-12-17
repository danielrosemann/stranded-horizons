FROM node:22-alpine
WORKDIR /app
# Build context is the repo root (see docker-compose.yml): server code
# imports ../../shared/*.js, so shared/ must ship alongside server/.
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY shared ./shared
COPY server/src ./server/src
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "server/src/index.js"]
