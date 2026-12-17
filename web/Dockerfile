FROM node:24-alpine

WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm install
COPY shared /app/shared
COPY web .

EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
