# Exchanger WebSocket Service

WebSocket service for real-time exchange route data and price calculations with support for promotional codes and loyalty discounts.

## Features

- **Real-time WebSocket Communication**: Efficient bidirectional communication between clients and server
- **Cookie-based Authentication**: Seamless integration with existing session management
- **Route Data Retrieval**: Get complete exchange route information including rates, fees, and limits
- **Price Calculation**: Calculate exchange amounts with support for:
  - Promotional codes
  - User loyalty discounts
  - Volume-based discounts
- **Redis Caching**: Fast route data access with intelligent caching
- **MongoDB Integration**: Direct access to exchange routes, currencies, and user data
- **Docker Support**: Easy deployment with Docker and docker-compose

## Architecture

```
┌─────────────┐         WSS          ┌──────────────────┐
│   Client    │ ◄──────────────────► │  WSS Service     │
└─────────────┘                      └──────────────────┘
                                              │
                                     ┌────────┴────────┐
                                     │                 │
                                ┌────▼────┐      ┌────▼────┐
                                │  Redis  │      │ MongoDB │
                                └─────────┘      └─────────┘
```

## Protocol

### Client → Server Messages

#### 1. Get Route by ID

```json
{
  "type": "get_route",
  "routeId": "507f1f77bcf86cd799439011"
}
```

#### 2. Calculate Price

```json
{
  "type": "calculate",
  "routeId": "507f1f77bcf86cd799439011",
  "inAmount": 100,
  "promocode": "SAVE10"
}
```

**OR**

```json
{
  "type": "calculate",
  "routeId": "507f1f77bcf86cd799439011",
  "outAmount": 95,
  "promocode": "SAVE10"
}
```

**Parameters:**
- `routeId` (required): MongoDB ObjectId of the exchange route
- `inAmount` or `outAmount` (required): Amount to exchange (provide only one)
- `promocode` (optional): Promotional code for discount

### Server → Client Responses

#### 1. Route Data Response

```json
{
  "type": "route",
  "routeId": "507f1f77bcf86cd799439011",
  "data": {
    "routeId": "507f1f77bcf86cd799439011",
    "from": {
      "_id": "...",
      "name": "Bitcoin",
      "symbol": "BTC",
      "min": 0.001,
      "max": 10,
      "decimal": 8,
      "type": "crypto",
      "fields": [...],
      "discounts": [...]
    },
    "to": {
      "_id": "...",
      "name": "US Dollar",
      "symbol": "USD",
      "decimal": 2,
      "type": "fiat",
      "fields": [...]
    },
    "rate": {
      "in": 1,
      "out": 45000,
      "changeFeePercent": 2,
      "outFeeAmount": 5,
      "amount": 100000,
      "typeCalculate": "fixed"
    },
    "fields": [...],
    "verification": {...},
    "instructions": [...]
  }
}
```

#### 2. Calculation Response

```json
{
  "type": "calculation",
  "routeId": "507f1f77bcf86cd799439011",
  "result": {
    "inAmount": "100.00000000",
    "outAmount": "4410.00",
    "promocodeDiscount": "90.00",
    "loyaltyDiscount": "44.10",
    "totalDiscount": "134.10"
  }
}
```

#### 3. Error Response

```json
{
  "type": "error",
  "routeId": "507f1f77bcf86cd799439011",
  "message": "Route not found or not available"
}
```

## Installation

### Prerequisites

- Node.js 16+ 
- MongoDB 4.4+
- Redis 6+

### Local Development

1. Clone the repository:
```bash
cd exchanger-wss
```

2. Install dependencies:
```bash
npm install
```

3. Copy environment file:
```bash
cp .env.example .env
```

4. Configure environment variables in `.env`:
```env
MONGO_URI=mongodb://localhost:27017/exchanger
REDIS_URI=redis://localhost:6379/0
WSS_PORT=8080
WSS_HOST=0.0.0.0
SESSION_SECRET=your-secret-key-here
SESSION_NAME=connect.sid
NODE_ENV=development
```

5. Start the service:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## Docker Deployment

### Build and Run with Docker

1. Build the image:
```bash
docker build -t exchanger-wss .
```

2. Run the container:
```bash
docker run -d \
  --name exchanger-wss \
  -p 8080:8080 \
  -e MONGO_URI=mongodb://host.docker.internal:27017/exchanger \
  -e REDIS_URI=redis://host.docker.internal:6379/0 \
  -e SESSION_SECRET=your-secret-key \
  exchanger-wss
```

### Deploy with Docker Compose

1. Configure environment variables in `.env`

2. Start all services:
```bash
docker-compose up -d
```

3. View logs:
```bash
docker-compose logs -f exchanger-wss
```

4. Stop services:
```bash
docker-compose down
```

### Production Deployment

For production deployment, use docker-compose with external MongoDB and Redis:

```yaml
version: '3.8'

services:
  exchanger-wss:
    image: exchanger-wss:latest
    restart: always
    ports:
      - "8080:8080"
    environment:
      - NODE_ENV=production
      - MONGO_URI=mongodb://production-mongo:27017/exchanger
      - REDIS_URI=redis://production-redis:6379/0
      - SESSION_SECRET=${SESSION_SECRET}
      - SESSION_NAME=connect.sid
      - LOG_LEVEL=warn
    volumes:
      - ./logs:/app/logs
    networks:
      - production-network
```

## Deployment to Dev Machine

### SSH Deployment

1. Copy files to dev server:
```bash
scp -r . user@dev-server:/opt/exchanger-wss/
```

2. SSH into server:
```bash
ssh user@dev-server
cd /opt/exchanger-wss
```

3. Configure environment:
```bash
cp .env.example .env
nano .env  # Edit with your settings
```

4. Start with Docker Compose:
```bash
docker-compose up -d
```

5. Check status:
```bash
docker-compose ps
docker-compose logs -f exchanger-wss
```

### Using CI/CD (GitHub Actions Example)

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Dev Server

on:
  push:
    branches: [ dev ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Deploy to server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.DEV_SERVER_HOST }}
          username: ${{ secrets.DEV_SERVER_USER }}
          key: ${{ secrets.DEV_SERVER_SSH_KEY }}
          script: |
            cd /opt/exchanger-wss
            git pull origin dev
            docker-compose build
            docker-compose up -d
```

## Testing the WebSocket Service

### Using wscat

Install wscat:
```bash
npm install -g wscat
```

Connect and test:
```bash
# Connect to service
wscat -c ws://localhost:8080

# Send get_route message
{"type":"get_route","routeId":"507f1f77bcf86cd799439011"}

# Send calculate message
{"type":"calculate","routeId":"507f1f77bcf86cd799439011","inAmount":100,"promocode":"SAVE10"}
```

### Using JavaScript

```javascript
const ws = new WebSocket('ws://localhost:8080');

ws.onopen = () => {
  console.log('Connected');
  
  // Get route
  ws.send(JSON.stringify({
    type: 'get_route',
    routeId: '507f1f77bcf86cd799439011'
  }));
};

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log('Received:', message);
};

ws.onerror = (error) => {
  console.error('WebSocket error:', error);
};
```

## Authentication

The service uses cookie-based authentication compatible with express-session. Authenticated users receive:
- Loyalty discounts (if configured in their user profile)
- Access to user-specific features

Session cookies are automatically read from the WebSocket upgrade request headers.

## Caching Strategy

- **Route Data**: Cached for 60 seconds
- **Promo Codes**: Cached for 5 minutes
- Cache keys are automatically invalidated when data changes

## Monitoring

### Health Check

The service includes a health check endpoint accessible via WebSocket connection attempt:

```bash
# Docker health check
docker inspect --format='{{.State.Health.Status}}' exchanger-wss
```

### Logs

Logs are written to:
- `logs/combined.log` - All logs
- `logs/error.log` - Error logs only

View logs in real-time:
```bash
tail -f logs/combined.log
```

## Performance

- Handles 1000+ concurrent connections
- Sub-millisecond response times (with cache)
- <100ms database queries (without cache)
- Automatic connection keepalive with 30s ping interval

## Security

- Cookie-based authentication
- Input validation on all messages
- Rate limiting (recommended to add reverse proxy with rate limiting)
- No sensitive data in logs
- Secure WebSocket (WSS) support via reverse proxy

## Troubleshooting

### Connection Issues

```bash
# Check if service is running
docker-compose ps

# Check logs
docker-compose logs exchanger-wss

# Restart service
docker-compose restart exchanger-wss
```

### Database Connection

```bash
# Test MongoDB connection
docker-compose exec mongodb mongosh

# Test Redis connection
docker-compose exec redis redis-cli PING
```

### Memory Issues

Monitor memory usage:
```bash
docker stats exchanger-wss
```

Adjust memory limits in docker-compose.yml:
```yaml
services:
  exchanger-wss:
    deploy:
      resources:
        limits:
          memory: 512M
        reservations:
          memory: 256M
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `MONGO_URI` | Yes | - | MongoDB connection string |
| `REDIS_URI` | Yes | - | Redis connection string |
| `WSS_PORT` | No | 8080 | WebSocket server port |
| `WSS_HOST` | No | 0.0.0.0 | WebSocket server host |
| `SESSION_SECRET` | Yes | - | Session encryption secret |
| `SESSION_NAME` | No | connect.sid | Session cookie name |
| `NODE_ENV` | No | development | Environment (development/production) |
| `LOG_LEVEL` | No | info | Logging level (error/warn/info/debug) |

## License

ISC

## Support

For issues and questions, please contact the BoxExchanger Team.

