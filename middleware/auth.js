const cookie = require('cookie');
const redisClient = require('../utils/redis');
const logger = require('../utils/logger');

const SESSION_NAME = process.env.SESSION_NAME || 'connect.sid';
const SESSION_SECRET = process.env.SESSION_SECRET;

/**
 * Parse session ID from signed cookie
 * @param {string} signedCookie - Signed session cookie value
 * @returns {string|null} - Session ID or null
 */
function parseSessionId(signedCookie) {
  if (!signedCookie) return null;
  
  // Remove 's:' prefix from signed cookie
  if (signedCookie.startsWith('s:')) {
    const unsigned = signedCookie.slice(2);
    const dotIndex = unsigned.indexOf('.');
    if (dotIndex === -1) return unsigned;
    return unsigned.slice(0, dotIndex);
  }
  
  return signedCookie;
}

/**
 * Verify WebSocket connection and extract user info from session
 * @param {object} req - HTTP request object
 * @returns {Promise<object|null>} - User object or null
 */
async function verifyConnection(req) {
  try {
    const cookies = cookie.parse(req.headers.cookie || '');
    const sessionCookie = cookies[SESSION_NAME];
    
    if (!sessionCookie) {
      logger.debug('No session cookie found');
      return null;
    }
    
    const sessionId = parseSessionId(sessionCookie);
    if (!sessionId) {
      logger.debug('Invalid session ID');
      return null;
    }
    
    // Try to get session from Redis
    const sessionKey = `sess:${sessionId}`;
    const sessionData = await redisClient.get(sessionKey);
    
    if (!sessionData) {
      logger.debug('Session not found in Redis');
      return null;
    }
    
    // Check if user is authenticated
    if (!sessionData.userAuth || !sessionData.userId) {
      logger.debug('User not authenticated in session');
      return null;
    }
    
    return {
      _id: sessionData.userId,
      sessionId: sessionId
    };
  } catch (error) {
    logger.error('Error verifying connection:', error);
    return null;
  }
}

module.exports = {
  verifyConnection,
  parseSessionId
};

