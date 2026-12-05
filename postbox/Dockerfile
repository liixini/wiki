FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app/postbox
COPY postbox/package.json postbox/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY postbox/*.mjs postbox/*.css ./
COPY site/wikitext.js /app/site/wikitext.js
USER node
EXPOSE 8080
CMD ["node", "main.mjs"]
