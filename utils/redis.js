const redis = require('redis');
const logger = require('./logger');

const REDIS_URI = process.env.REDIS_URI || 'redis://localhost:6379/0';

const client = redis.createClient({
  url: REDIS_URI,
  socket: {
    connectTimeout: 60000
  }
});

client.on('error', (err) => {
  logger.error('Redis error:', err);
});

client.on('connect', () => {
  logger.info('Connected to Redis');
});

client.connect().catch((err) => {
  logger.error('Failed to connect to Redis:', err);
});

module.exports = {
  client,
  
  async get(key) {
    try {
      const value = await client.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Redis GET error for key ${key}:`, error);
      return null;
    }
  },
  
  async set(key, value, ttl = null) {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await client.setEx(key, ttl, serialized);
      } else {
        await client.set(key, serialized);
      }
      return true;
    } catch (error) {
      logger.error(`Redis SET error for key ${key}:`, error);
      return false;
    }
  },
  
  async del(key) {
    try {
      await client.del(key);
      return true;
    } catch (error) {
      logger.error(`Redis DEL error for key ${key}:`, error);
      return false;
    }
  },
  
  async disconnect() {
    await client.quit();
    logger.info('Disconnected from Redis');
  }
};

