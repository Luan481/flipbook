FROM node:24-alpine

ENV NODE_ENV=production

WORKDIR /app/api
COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev
COPY shared /app/shared
COPY api .

USER node
EXPOSE 8000
CMD ["node", "src/server.ts"]
