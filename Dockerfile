# ---- build stage ----
# Angular 17 needs Node 18.13 or newer
FROM node:22 AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npx ng build

# ---- runtime stage ----
FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
# Writes assets/config.json from API_URL when the container starts
COPY docker/40-runtime-config.sh /docker-entrypoint.d/40-runtime-config.sh
RUN chmod +x /docker-entrypoint.d/40-runtime-config.sh
# the application builder writes the site to the browser/ folder
COPY --from=build /app/dist/order-registration-frontend/browser/ /usr/share/nginx/html/

ENV API_URL=http://localhost:8080
EXPOSE 80
