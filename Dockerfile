# Node runs the TypeScript directly, so there is nothing to build.
FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 DATA_DIR=/data
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force && mkdir /data && chown node:node /data
COPY public ./public
COPY src ./src
USER node
EXPOSE 3000
CMD ["node", "src/server.ts"]
