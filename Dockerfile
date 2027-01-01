# The whole app in one image: the API, which also serves the built frontend.
# Everything installed is plain JavaScript, so it can be built on any computer.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm ci --omit=dev -w backend --no-audit --no-fund

FROM node:24-alpine
LABEL org.opencontainers.image.source=https://github.com/faridramyy/F-wallet
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/backend backend
COPY --from=build /app/shared shared
COPY --from=build /app/frontend/dist frontend/dist
USER node
CMD ["node", "backend/src/server.js"]
