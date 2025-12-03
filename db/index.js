const mongoose = require('mongoose');
const logger = require('../utils/logger');

const MONGO_URI = process.env.MONGO_URI;

if (!MONGO_URI) {
  throw new Error('MONGO_URI environment variable is not defined');
}

// Connect to MongoDB
mongoose.connect(MONGO_URI)
  .then(() => {
    logger.info('Connected to MongoDB');
  })
  .catch((error) => {
    logger.error('MongoDB connection error:', error);
    process.exit(1);
  });

// Import models
const Route = require('./models/Route');
const Promocodes = require('./models/Promocodes');
const User = require('./models/User');
const Currencies = require('./models/Currencies');
const ExchangeFields = require('./models/ExchangeFields');

module.exports = {
  Route,
  Promocodes,
  User,
  Currencies,
  ExchangeFields,
  disconnect: async () => {
    await mongoose.disconnect();
    logger.info('Disconnected from MongoDB');
  }
};

