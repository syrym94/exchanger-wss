const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const PromocodesSchema = new Schema({
  name: { type: String, trim: true },
  promocode: { type: String, trim: true },
  discountPercent: { type: mongoose.Schema.Types.Decimal, default: 0 },
  min: { type: mongoose.Schema.Types.Decimal, default: 0 },
  max: { type: mongoose.Schema.Types.Decimal, default: 0 },
  startDate: { type: Date, default: Date.now },
  finishDate: { type: Date, default: Date.now },
  isActive: { type: Boolean, default: false },
  fiatCurrency: {
    select: true,
    type: String,
    enum: ['USD', 'GEL', 'RUB']
  },
  type: {
    type: String,
    enum: ['SINGLE', 'MULTI'],
    default: 'MULTI'
  },
  usedBy: [{
    type: Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

PromocodesSchema.index({ promocode: 1, fiatCurrency: 1 }, { unique: true });

module.exports = mongoose.model('Promocodes', PromocodesSchema);

