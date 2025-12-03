const getRouteHandler = require('./getRoute');
const calculateHandler = require('./calculate');
const logger = require('../utils/logger');

/**
 * Main message handler dispatcher
 * @param {WebSocket} ws - WebSocket connection
 * @param {object} message - Parsed message object
 */
async function handle(ws, message) {
  if (!message || !message.type) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Message type is required'
    }));
    return;
  }

  try {
    switch (message.type) {
      case 'get_route':
        await getRouteHandler(ws, message);
        break;
      
      case 'calculate':
        await calculateHandler(ws, message);
        break;
      
      default:
        ws.send(JSON.stringify({
          type: 'error',
          message: `Unknown message type: ${message.type}`
        }));
    }
  } catch (error) {
    logger.error('Error handling message:', error);
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Internal server error',
      error: error.message
    }));
  }
}

module.exports = {
  handle
};

