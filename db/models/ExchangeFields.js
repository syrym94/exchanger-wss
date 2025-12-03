const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const ExchangeFieldsSchema = new Schema({
  name: { type: String },
  placeholder: { type: String },
  regexp: { type: String },
  regexp_error: { type: String },
  required: { type: Boolean, default: false },
  type: { type: String, enum: ['route', 'if-currency-deposit', 'if-currency-withdraw'] }
}, { timestamps: true });

module.exports = mongoose.model('ExchangeFields', ExchangeFieldsSchema);

