const db = require('../db');
const redisClient = require('../utils/redis');
const logger = require('../utils/logger');
const { routeCalculate } = require('../utils/exchangeCalculator');

/**
 * Handle get_route request
 * @param {WebSocket} ws - WebSocket connection
 * @param {object} message - Message object with routeId
 */
async function getRouteHandler(ws, message) {
  const { routeId } = message;

  if (!routeId) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'routeId is required'
    }));
    return;
  }

  try {
    // Try cache first
    const cacheKey = `route:${routeId}`;
    let routeData = await redisClient.get(cacheKey);

    if (!routeData) {
      // Fetch from database with all necessary population
      const route = await db.Route.findOne({
        _id: routeId,
        active: true,
        deleted: false,
        disableByServer: false
      })
        .populate({
          path: 'from.currency',
          populate: { path: 'fields' }
        })
        .populate({
          path: 'to.currency',
          populate: { path: 'fields' }
        })
        .populate('fields')
        .populate({
          path: 'rate.parsers',
          select: 'route_name from_currency to_currency rate_buy parser_id updatedAt'
        })
        .populate({
          path: 'insuranceRate.parsers',
          select: 'route_name from_currency to_currency rate_buy parser_id updatedAt'
        })
        .lean();

      if (!route) {
        ws.send(JSON.stringify({
          type: 'error',
          routeId,
          message: 'Route not found or not available'
        }));
        return;
      }

      // Calculate route with exchange calculator
      routeData = routeCalculate(route, {
        lang: 'en',
        returnBigNumber: false,
        ignoreError: false
      });

      if (!routeData) {
        ws.send(JSON.stringify({
          type: 'error',
          routeId,
          message: 'Route calculation failed - route may be invalid'
        }));
        return;
      }

      // Cache for 60 seconds
      await redisClient.set(cacheKey, routeData, 60);
      logger.debug(`Route ${routeId} cached`);
    } else {
      logger.debug(`Route ${routeId} retrieved from cache`);
    }

    // Send response
    ws.send(JSON.stringify({
      type: 'route',
      routeId,
      data: routeData
    }));
  } catch (error) {
    logger.error('Error in getRouteHandler:', error);
    ws.send(JSON.stringify({
      type: 'error',
      routeId,
      message: 'Failed to retrieve route',
      error: error.message
    }));
  }
}

module.exports = getRouteHandler;

