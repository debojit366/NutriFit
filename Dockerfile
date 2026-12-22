FROM node:24-slim AS frontend-build
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV VITE_API_BASE_URL=/api
RUN npm run build

FROM node:24-slim AS application
WORKDIR /app
ENV NODE_ENV=production PORT=5000 APP_STATIC_DIR=/app/public
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY backend/ ./
COPY --from=frontend-build /build/dist ./public
USER node
EXPOSE 5000
CMD ["node", "server.js"]
