require('dotenv').config();
const WebSocket = require('ws');
const http = require('http');
const logger = require('./utils/logger');
const authMiddleware = require('./middleware/auth');
const messageHandler = require('./handlers/messageHandler');
const db = require('./db');
const redisClient = require('./utils/redis');

const PORT = process.env.WSS_PORT || 8080;
const HOST = process.env.WSS_HOST || '0.0.0.0';

// Create HTTP server
const server = http.createServer();

// Create WebSocket server
const wss = new WebSocket.Server({ 
  server,
  verifyClient: async (info, callback) => {
    try {
      // Extract user from cookies
      const user = await authMiddleware.verifyConnection(info.req);
      info.req.user = user;
      callback(true);
    } catch (error) {
      logger.error('Connection verification failed:', error);
      callback(true); // Allow connection but mark as unauthenticated
    }
  }
});

wss.on('connection', (ws, req) => {
  const clientId = Math.random().toString(36).substring(7);
  const user = req.user || null;
  
  ws.clientId = clientId;
  ws.user = user;
  ws.isAlive = true;

  logger.info(`Client connected: ${clientId}, authenticated: ${!!user}`);

  // Handle pong messages for keepalive
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  // Handle incoming messages
  ws.on('message', async (data) => {
    try {
      const message = JSON.parse(data.toString());
      logger.debug(`Message from ${clientId}:`, message);
      
      await messageHandler.handle(ws, message);
    } catch (error) {
      logger.error(`Error processing message from ${clientId}:`, error);
      ws.send(JSON.stringify({
        type: 'error',
        message: 'Invalid message format',
        error: error.message
      }));
    }
  });

  ws.on('close', () => {
    logger.info(`Client disconnected: ${clientId}`);
  });

  ws.on('error', (error) => {
    logger.error(`WebSocket error for client ${clientId}:`, error);
  });

  // Send welcome message
  ws.send(JSON.stringify({
    type: 'connected',
    clientId,
    authenticated: !!user
  }));
});

// Keepalive - ping clients every 30 seconds
const keepaliveInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      logger.warn(`Terminating inactive client: ${ws.clientId}`);
      return ws.terminate();
    }
    
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('close', () => {
  clearInterval(keepaliveInterval);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, closing connections...');
  clearInterval(keepaliveInterval);
  
  wss.clients.forEach((ws) => {
    ws.close();
  });
  
  await db.disconnect();
  await redisClient.disconnect();
  
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, closing connections...');
  clearInterval(keepaliveInterval);
  
  wss.clients.forEach((ws) => {
    ws.close();
  });
  
  await db.disconnect();
  await redisClient.disconnect();
  
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

// Start server
server.listen(PORT, HOST, () => {
  logger.info(`WebSocket server is running on ws://${HOST}:${PORT}`);
});

