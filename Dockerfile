FROM node:18-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application files
COPY . .

# Create logs directory
RUN mkdir -p logs

# Expose WebSocket port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "const ws = require('ws'); \
    const client = new ws('ws://localhost:8080'); \
    client.on('open', () => { client.close(); process.exit(0); }); \
    client.on('error', () => { process.exit(1); });"

# Start the service
CMD ["node", "server.js"]

