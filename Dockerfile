FROM caddy:2-alpine AS proxy
COPY Caddyfile /etc/caddy/Caddyfile


FROM node:24-alpine AS mensajero
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node server.js cli.js ./
COPY --chown=node:node public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
