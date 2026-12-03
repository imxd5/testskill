FROM node:22-alpine

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./backend/
RUN cd backend && npm ci --omit=dev

COPY backend/src ./backend/src
COPY database ./database

WORKDIR /app/backend

EXPOSE 4000

CMD ["node", "src/index.js"]
