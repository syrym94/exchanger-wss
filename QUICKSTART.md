# Quick Start Guide

Get the Exchanger WebSocket Service running in 5 minutes!

## 🚀 Fast Track (Docker)

```bash
# 1. Setup
./scripts/setup.sh

# 2. Configure (edit these values)
nano .env

# 3. Start
docker-compose up -d

# 4. Check logs
docker-compose logs -f exchanger-wss
```

## ⚙️ Minimum Configuration

Edit `.env` file with these required values:

```env
MONGO_URI=mongodb://your-host:27017/exchanger
REDIS_URI=redis://your-host:6379/0
SESSION_SECRET=your-session-secret-from-main-api
```

**Important:** Use the same `SESSION_SECRET` as your main exchanger API!

## ✅ Test It

```bash
# Install wscat
npm install -g wscat

# Connect
wscat -c ws://localhost:8080

# Test get_route (replace with real route ID)
{"type":"get_route","routeId":"507f1f77bcf86cd799439011"}

# Test calculate
{"type":"calculate","routeId":"507f1f77bcf86cd799439011","inAmount":100}
```

Or use the test script:

```bash
node scripts/test-connection.js 507f1f77bcf86cd799439011
```

## 🐛 Troubleshooting

### Service won't start?

```bash
# Check logs
docker-compose logs exchanger-wss

# Common fixes:
# - Check MongoDB/Redis connection in .env
# - Ensure ports are not in use
# - Verify Docker is running
```

### Can't authenticate users?

1. Check `SESSION_SECRET` matches main API
2. Check `SESSION_NAME` (should be `connect.sid`)
3. Verify Redis is shared with main API
4. Test: `redis-cli keys "sess:*"`

## 📊 Monitoring

```bash
# Service status
docker-compose ps

# Resource usage
docker stats exchanger-wss

# Live logs
tail -f logs/combined.log
```

## 🔄 Updates

```bash
# Pull latest
git pull

# Rebuild
docker-compose build

# Restart
docker-compose up -d
```

## 📚 Full Documentation

- [README.md](README.md) - Complete documentation
- [DEPLOYMENT.md](DEPLOYMENT.md) - Production deployment guide

## 🆘 Need Help?

1. Check logs: `docker-compose logs exchanger-wss`
2. Review [README.md](README.md) troubleshooting section
3. Contact BoxExchanger Team

---

**That's it!** Your WebSocket service should now be running and ready to accept connections.

