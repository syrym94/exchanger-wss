# Deployment Guide - Exchanger WSS Service

This guide provides step-by-step instructions for deploying the Exchanger WebSocket Service to a development server.

## Prerequisites

- Dev server with Docker and Docker Compose installed
- SSH access to the dev server
- MongoDB and Redis instances (can be deployed with docker-compose)
- Session secret key matching the main API

## Quick Deployment

### 1. Prepare the Server

SSH into your dev server:
```bash
ssh user@dev-server.example.com
```

Create deployment directory:
```bash
sudo mkdir -p /opt/exchanger-wss
sudo chown $USER:$USER /opt/exchanger-wss
cd /opt/exchanger-wss
```

### 2. Copy Files

From your local machine, copy the service files to the server:

```bash
# Using scp
scp -r exchanger-wss/* user@dev-server.example.com:/opt/exchanger-wss/

# OR using rsync (recommended)
rsync -avz --exclude 'node_modules' --exclude '.git' --exclude 'logs' \
  exchanger-wss/ user@dev-server.example.com:/opt/exchanger-wss/
```

### 3. Configure Environment

SSH back into the server and create the environment file:

```bash
cd /opt/exchanger-wss
cp .env.example .env
nano .env
```

Configure the following variables (replace with your actual values):

```env
# MongoDB Connection (use your existing MongoDB)
MONGO_URI=mongodb://your-mongo-host:27017/exchanger

# Redis Connection (use your existing Redis)
REDIS_URI=redis://your-redis-host:6379/0

# WebSocket Server
WSS_PORT=8080
WSS_HOST=0.0.0.0

# Session Configuration (MUST match your main API)
SESSION_SECRET=your-session-secret-key-from-main-api
SESSION_NAME=connect.sid

# Environment
NODE_ENV=production
LOG_LEVEL=info
```

**Important:** The `SESSION_SECRET` and `SESSION_NAME` must match exactly with your main exchanger API to ensure authentication works correctly.

### 4. Deploy with Docker Compose

Build and start the service:

```bash
docker-compose up -d
```

Check if the service is running:

```bash
docker-compose ps
```

View logs:

```bash
docker-compose logs -f exchanger-wss
```

### 5. Verify Deployment

Test the WebSocket connection:

```bash
# Install wscat if not already installed
npm install -g wscat

# Test connection
wscat -c ws://localhost:8080
```

You should see a connection message:
```json
{"type":"connected","clientId":"abc123","authenticated":false}
```

Test getting a route (replace with a valid routeId from your database):

```json
{"type":"get_route","routeId":"507f1f77bcf86cd799439011"}
```

### 6. Configure Reverse Proxy (Nginx)

For production use, set up Nginx as a reverse proxy with WSS (secure WebSocket) support:

```bash
sudo nano /etc/nginx/sites-available/exchanger-wss
```

Add the following configuration:

```nginx
upstream websocket {
    server localhost:8080;
}

server {
    listen 443 ssl http2;
    server_name wss.yourdomain.com;

    ssl_certificate /etc/ssl/certs/your-cert.pem;
    ssl_certificate_key /etc/ssl/private/your-key.pem;

    location / {
        proxy_pass http://websocket;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts
        proxy_connect_timeout 7d;
        proxy_send_timeout 7d;
        proxy_read_timeout 7d;
        
        # Buffer settings
        proxy_buffering off;
    }
}
```

Enable the site and reload Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/exchanger-wss /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

## Alternative: Deployment with Existing Infrastructure

If you already have MongoDB and Redis running (shared with the main API):

### 1. Use Minimal Docker Compose

Create a `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  exchanger-wss:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: exchanger-wss
    restart: unless-stopped
    ports:
      - "8080:8080"
    environment:
      - NODE_ENV=production
      - MONGO_URI=${MONGO_URI}
      - REDIS_URI=${REDIS_URI}
      - WSS_PORT=8080
      - WSS_HOST=0.0.0.0
      - SESSION_SECRET=${SESSION_SECRET}
      - SESSION_NAME=${SESSION_NAME}
      - LOG_LEVEL=info
    volumes:
      - ./logs:/app/logs
    extra_hosts:
      - "host.docker.internal:host-gateway"
```

### 2. Deploy

```bash
docker-compose -f docker-compose.prod.yml up -d
```

## PM2 Deployment (Alternative to Docker)

If you prefer using PM2 instead of Docker:

### 1. Install Dependencies

```bash
cd /opt/exchanger-wss
npm install --production
```

### 2. Create PM2 Ecosystem File

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'exchanger-wss',
    script: './server.js',
    instances: 2,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      MONGO_URI: 'mongodb://localhost:27017/exchanger',
      REDIS_URI: 'redis://localhost:6379/0',
      WSS_PORT: 8080,
      WSS_HOST: '0.0.0.0',
      SESSION_SECRET: 'your-secret-here',
      SESSION_NAME: 'connect.sid',
      LOG_LEVEL: 'info'
    },
    error_file: './logs/pm2-error.log',
    out_file: './logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true
  }]
};
```

### 3. Start with PM2

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## Monitoring

### Docker Deployment

Check service status:
```bash
docker-compose ps
docker-compose logs -f exchanger-wss
```

Monitor resource usage:
```bash
docker stats exchanger-wss
```

### PM2 Deployment

Check service status:
```bash
pm2 status
pm2 logs exchanger-wss
```

Monitor:
```bash
pm2 monit
```

## Maintenance

### Update the Service

```bash
cd /opt/exchanger-wss

# Pull latest changes (if using git)
git pull origin main

# Rebuild and restart with Docker
docker-compose build
docker-compose up -d

# OR restart with PM2
pm2 restart exchanger-wss
```

### View Logs

Docker:
```bash
docker-compose logs -f exchanger-wss
tail -f logs/combined.log
tail -f logs/error.log
```

PM2:
```bash
pm2 logs exchanger-wss
```

### Backup

Backup configuration:
```bash
tar -czf exchanger-wss-backup-$(date +%Y%m%d).tar.gz \
  .env \
  docker-compose.yml \
  ecosystem.config.js
```

## Troubleshooting

### Service Won't Start

Check logs:
```bash
docker-compose logs exchanger-wss
# or
pm2 logs exchanger-wss --lines 100
```

Common issues:
- MongoDB connection failed: Check MONGO_URI
- Redis connection failed: Check REDIS_URI
- Port already in use: Change WSS_PORT or stop conflicting service
- Permission denied: Check file permissions

### Authentication Not Working

1. Verify SESSION_SECRET matches main API
2. Verify SESSION_NAME matches main API (usually `connect.sid`)
3. Check Redis is shared between services
4. Verify session data exists in Redis:
```bash
redis-cli keys "sess:*"
```

### High Memory Usage

Check current usage:
```bash
docker stats exchanger-wss
```

Restart service:
```bash
docker-compose restart exchanger-wss
```

### Connection Timeouts

Increase Nginx timeout (if using reverse proxy):
```nginx
proxy_connect_timeout 7d;
proxy_send_timeout 7d;
proxy_read_timeout 7d;
```

## Security Checklist

- [ ] Strong SESSION_SECRET configured
- [ ] Firewall rules configured (only allow necessary ports)
- [ ] Nginx reverse proxy with SSL configured
- [ ] MongoDB authentication enabled
- [ ] Redis password protection enabled
- [ ] Log files properly rotated
- [ ] Service running as non-root user
- [ ] Docker images regularly updated

## Production Checklist

- [ ] Environment variables properly configured
- [ ] SSL/TLS certificates installed and valid
- [ ] Reverse proxy (Nginx) configured
- [ ] Log rotation configured
- [ ] Monitoring and alerting set up
- [ ] Backup strategy implemented
- [ ] Documentation updated
- [ ] Team trained on operations

## Support

For deployment issues:
1. Check logs first
2. Review configuration
3. Test connectivity to MongoDB and Redis
4. Contact BoxExchanger Team if issues persist

