const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const CurrenciesSchema = new Schema({
  name: { type: String },
  symbol: { type: String },
  xml: { type: String },
  shortname: { type: String },
  decimal: { type: Number, default: 8 },
  active: { type: Boolean, default: true },
  deleted: { type: Boolean, default: false },
  popular: { type: Boolean, default: false },
  type: { type: String, enum: ['crypto', 'fiat', 'cash'], default: 'crypto' },
  subtype: { type: String },
  bank: { type: String },
  positionIn: { type: Number, default: 0 },
  positionOut: { type: Number, default: 0 },
  image: {
    _id: { type: Schema.Types.ObjectId },
    files: { type: Array },
    type_storage: { type: String }
  },
  reserve: {
    amount: { type: mongoose.Schema.Types.Decimal, default: 0 }
  },
  usd: {
    auto: { type: Boolean, default: false },
    manual: {
      rate: { type: mongoose.Schema.Types.Decimal, default: 0 },
      updateAt: { type: Date }
    },
    parser: {
      rate_buy: { type: Number }
    }
  },
  verification: {
    enable: { type: Boolean, default: false },
    text: { type: String }
  },
  verificationPayout: {
    enable: { type: Boolean, default: false },
    text: { type: String }
  },
  paymentDetails: {
    merchantEnabled: { type: Boolean, default: false },
    merchant: { type: String },
    amlEnabled: { type: Boolean, default: false },
    aml: { type: String },
    payoutEnabled: { type: Boolean, default: false },
    payout: { type: String },
    amlPayoutEnabled: { type: Boolean, default: false },
    amlPayout: { type: String },
    manualPaymentTextEnabled: { type: Boolean, default: false },
    manualPaymentText: { type: String },
    account: { type: String },
    commentTemplate: { type: String },
    linkPS: { type: String },
    showStepLink: { type: Boolean, default: false },
    showStepComment: { type: Boolean, default: false },
    showIPaidBtn: { type: Boolean, default: false }
  },
  fields: [{ type: Schema.Types.ObjectId, ref: 'ExchangeFields' }]
}, { timestamps: true });

module.exports = mongoose.model('Currencies', CurrenciesSchema);

