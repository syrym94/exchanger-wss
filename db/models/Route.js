const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const RouteSchema = new Schema({
  from: {
    currency: {
      type: Schema.Types.ObjectId,
      ref: 'Currencies'
    },
    min: { type: mongoose.Schema.Types.Decimal },
    max: { type: mongoose.Schema.Types.Decimal },
    feePercent: { type: mongoose.Schema.Types.Decimal },
    feeAmount: { type: mongoose.Schema.Types.Decimal },
    minFee: { type: mongoose.Schema.Types.Decimal },
    discounts: [{
      amountMoreThan: { type: mongoose.Schema.Types.Decimal },
      discountPercent: { type: mongoose.Schema.Types.Decimal }
    }]
  },
  to: {
    currency: {
      type: Schema.Types.ObjectId,
      ref: 'Currencies'
    },
    min: { type: mongoose.Schema.Types.Decimal },
    max: { type: mongoose.Schema.Types.Decimal },
    feePercent: { type: mongoose.Schema.Types.Decimal },
    feeAmount: { type: mongoose.Schema.Types.Decimal },
    minFee: { type: mongoose.Schema.Types.Decimal }
  },
  rate: {
    typeCalculate: {
      type: String,
      enum: ["fixed", 'float']
    },
    enableParser: { type: Boolean, default: false },
    parsers: [{
      type: Schema.Types.ObjectId,
      ref: 'Rates',
    }],
    manual: {
      from: { type: mongoose.Schema.Types.Decimal },
      to: { type: mongoose.Schema.Types.Decimal },
      updateAt: { type: Date, default: Date.now }
    },
    changePercentReCalculate: { type: mongoose.Schema.Types.Decimal, default: 0 },
    changePercentReCalculateUp: { type: mongoose.Schema.Types.Decimal, default: 0 },
    limitPercentFromStartToReCalculate: { type: mongoose.Schema.Types.Decimal, default: 0 },
    changeFeeAmount: { type: mongoose.Schema.Types.Decimal, default: 0 },
    changeFeePercent: { type: mongoose.Schema.Types.Decimal, default: 0 },
    lossFeeAmount: { type: mongoose.Schema.Types.Decimal, default: 0 },
    lossFeePercent: { type: mongoose.Schema.Types.Decimal, default: 0 },
    fixedFee: { type: mongoose.Schema.Types.Decimal, default: 0 }
  },
  insuranceRate: {
    enableInsurance: { type: Boolean, default: false },
    action: { type: String, enum: ['disableRoute', 'setMaxRate', 'setThisRate'], default: 'disableRoute' },
    enableParser: { type: Boolean, default: false },
    parsers: [{ type: Schema.Types.ObjectId, ref: 'Rates' }],
    manual: {
      from: { type: mongoose.Schema.Types.Decimal, default: 0 },
      to: { type: mongoose.Schema.Types.Decimal, default: 0 }
    },
    defaultPercent: { type: mongoose.Schema.Types.Decimal, default: 0 },
    allowDifferencePercent: { type: mongoose.Schema.Types.Decimal, default: 0 },
    lossFeePercent: { type: mongoose.Schema.Types.Decimal, default: 0 }
  },
  additionalReserve: { type: mongoose.Schema.Types.Decimal, default: 0 },
  active: { type: Boolean, default: true },
  deleted: { type: Boolean, default: false },
  disableByServer: { type: Boolean, default: false },
  disableBySchedule: { type: Boolean, default: false },
  fields: [{ type: Schema.Types.ObjectId, ref: 'ExchangeFields' }],
  verification: {
    enable: { type: Boolean, default: false },
    text: { type: String, default: '' },
    requiredImagesCount: { type: Number, default: 1 }
  },
  requiredVerificationUser: {
    enable: { type: Boolean, default: false },
    minAmount: { type: mongoose.Schema.Types.Decimal, default: 0 },
    currency: { type: String, enum: ["in", 'out', 'usd'], default: 'out' }
  },
  requiredVerificationPhone: {
    enable: { type: Boolean, default: false },
    currency: { type: String, enum: ["in", 'out', 'usd'], default: 'out' },
    minAmount: { type: mongoose.Schema.Types.Decimal, default: 0 }
  },
  requiredOnlyForAuthed: {
    enable: { type: Boolean, default: false }
  },
  priorityPaymentDetails: {
    enableDeposit: { type: Boolean, default: false },
    enablePayout: { type: Boolean, default: false },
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
    showIPaidBtn: { type: Boolean, default: false },
    enableAml: { type: Boolean, default: false },
    enableAmlPayout: { type: Boolean, default: false }
  },
  instructions: [{
    content: { type: String },
    lang: { type: String, default: 'en' },
    step: { type: String },
    status: { type: Boolean, default: true }
  }],
  requiredDocuments: [{
    title: { type: String, default: '' },
    text: { type: String, default: '' },
    status: { type: String },
    requiredImagesCount: { type: Number, default: 1 }
  }],
  schedule: { type: Schema.Types.ObjectId, ref: 'Schedule' },
  visible: { default: true, type: Boolean },
  isAutoPayout: { type: Boolean, default: false },
  isShowBot: { type: Boolean, default: true },
  isShowWeb: { type: Boolean, default: true },
  isExport: { type: Boolean, default: true },
  orderTTL: { type: Number },
  seo: { type: Object }
}, { timestamps: true });

RouteSchema.index({ active: 1, deleted: 1, disableByServer: 1 });
RouteSchema.index({ 'from.currency': 1 });
RouteSchema.index({ 'to.currency': 1 });

module.exports = mongoose.model('Route', RouteSchema);

