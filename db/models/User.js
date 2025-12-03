const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const UserSchema = new Schema({
  email: { type: String, trim: true },
  first_name: { type: String },
  last_name: { type: String },
  affiliate: {
    type: { type: String, enum: ['byAmount', 'byServiceFee'], default: 'byAmount' },
    rate: { type: mongoose.Schema.Types.Decimal, default: 0.00 },
    minReward: { type: mongoose.Schema.Types.Decimal, default: 0.00 },
    discount: { type: mongoose.Schema.Types.Decimal, default: 0.00 },
    link: { type: String, trim: true },
    rateKey: { type: String, trim: true },
    totalReceived: {
      usd: { type: mongoose.Schema.Types.Decimal, default: 0.0000 }
    },
    balance: {
      usd: { type: mongoose.Schema.Types.Decimal, default: 0.0000 }
    }
  },
  adminLvl: { type: Number, default: 0 }
}, { timestamps: true });

module.exports = mongoose.model('User', UserSchema);

