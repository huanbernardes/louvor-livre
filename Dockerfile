FROM node:22-alpine
WORKDIR /app
COPY . .
RUN node build.js && mkdir -p /app/.data && chown -R node:node /app
ENV HOST=0.0.0.0 PORT=4176
USER node
EXPOSE 4176
VOLUME ["/app/.data"]
CMD ["node", "local.js"]
