const BigNumber = require('bignumber.js');

function toNumberSafe(value) {
  if (value == null) return NaN;
  if (typeof value === 'object') {
    if (typeof value.$numberDecimal === 'string') return Number(value.$numberDecimal);
    if (value._bsontype === 'Decimal128' && typeof value.toString === 'function') 
      return Number(value.toString());
  }
  const n = Number(value);
  return isNaN(n) ? NaN : n;
}

function toBigNumberSafe(value) {
  if (value == null) return new BigNumber(0);
  if (typeof value === 'object') {
    if (typeof value.$numberDecimal === 'string') return new BigNumber(value.$numberDecimal);
    if (value._bsontype === 'Decimal128' && typeof value.toString === 'function') 
      return new BigNumber(value.toString());
  }
  return new BigNumber(value);
}

function parseField(jsonOrString, locale) {
  if (!locale) locale = "en";
  try {
    const jsObj = JSON.parse(jsonOrString);
    return jsObj[locale] || jsObj['en'] || '';
  } catch (e) {
    return jsonOrString || '';
  }
}

/**
 * Calculate route data
 * @param {object} el - Route object from database
 * @param {object} options - Calculation options
 * @returns {object|null} - Calculated route or null
 */
const routeCalculate = (el, options) => {
  if (!options) {
    options = { lang: "en" };
  }
  if (options.returnBigNumber === undefined) {
    options.returnBigNumber = false;
  }

  if (!el || !el.to || !el.to.currency || !el.from || !el.from.currency) {
    return null;
  }

  const reserveAmount = el.to.currency.reserve?.amount;
  if (!el.to.currency.reserve || reserveAmount == null || isNaN(toNumberSafe(reserveAmount)) || 
      !el.from.currency.active || !el.to.currency.active || 
      el.from.currency.deleted || el.to.currency.deleted) {
    if (!options.ignoreError) return null;
  }

  let _in, _out;
  let _minamount = new BigNumber(0);
  let _maxamount = new BigNumber(0);
  let additionalReserve = new BigNumber(el.additionalReserve || 0);
  let amount = toBigNumberSafe(el.to.currency?.reserve?.amount).plus(additionalReserve);
  
  const numberCoefFeePercent = new BigNumber(el.rate.changeFeePercent || 0).div(100);
  let invalidParser = false;

  if (el.rate && el.rate.enableParser) {
    _in = new BigNumber(1);
    _out = (el.rate.parsers || []).reduce((currentRate, currentItem) => {
      if (!currentItem || !currentItem.rate_buy || isNaN(currentItem.rate_buy)) {
        invalidParser = true;
        return new BigNumber(0);
      }
      if (new BigNumber(currentItem.rate_buy || 0).isZero() || 
          !(new BigNumber(currentItem.rate_buy || 0).isFinite())) {
        invalidParser = true;
      }
      return currentRate.multipliedBy(currentItem.rate_buy);
    }, _in);

    if (invalidParser && !options.ignoreError) return null;
  } else if (el.rate.manual.from && el.rate.manual.to) {
    _in = new BigNumber(el.rate.manual.from || 0);
    _out = new BigNumber(el.rate.manual.to || 0);
  }

  // Adjust rates if parser enabled
  if (el.rate.enableParser) {
    if (_out.lt(1)) {
      _in = new BigNumber(1).div(_out);
      _out = new BigNumber(1);
    }
  }

  // Validate rates
  if (!_in || !_out || _in.lte(0) || _out.lte(0)) {
    if (!options.ignoreError) return null;
  }

  // Validate reserve
  if (amount.lte(0)) {
    if (!options.ignoreError) return null;
  }

  // Calculate min/max amounts
  if (el.from && el.from.min && !isNaN(el.from.min)) {
    _minamount = new BigNumber(el.from.min);
  }

  if (el.from && el.from.max && !isNaN(el.from.max)) {
    _maxamount = new BigNumber(el.from.max);
  }

  // Convert to.max to from currency
  if (el.to && el.to.max && !isNaN(el.to.max)) {
    const _inWithFee = _in.plus(_in.multipliedBy(numberCoefFeePercent));
    let newValueMax = new BigNumber(el.to.max).div(_out.div(_inWithFee));
    if (!newValueMax.isZero() && (_maxamount.isZero() || _maxamount.gt(newValueMax))) {
      _maxamount = newValueMax;
    }
  }

  // Convert to.min to from currency
  if (el.to && el.to.min && !isNaN(el.to.min)) {
    const _inWithFee = _in.plus(_in.multipliedBy(numberCoefFeePercent));
    let newValueMin = new BigNumber(el.to.min)
      .plus(el.rate.changeFeeAmount || 0)
      .div(_out.div(_inWithFee));
    if (_minamount.lt(newValueMin) && !newValueMin.isZero()) {
      _minamount = newValueMin;
    }
  }

  // Validate min/max
  if (_minamount.gt(_maxamount) && _maxamount.gt(0)) {
    if (!options.ignoreError) return null;
  }

  // Build rate object
  let rate = {
    fixedFee: Number(el.rate.fixedFee || 0),
    typeCalculate: el.rate.typeCalculate,
    changePercentReCalculate: Number(el.rate.changePercentReCalculate || 0),
    changePercentReCalculateUp: Number(el.rate.changePercentReCalculateUp || 0),
    limitPercentFromStartToReCalculate: Number(el.rate.limitPercentFromStartToReCalculate || 0),
    in: options.returnBigNumber ? _in : Number(_in.dp(el.from.currency.decimal || 8, 0)),
    out: options.returnBigNumber ? _out : Number(_out.dp(el.to.currency.decimal || 8, 1)),
    changeFeePercent: Number(el.rate.changeFeePercent || 0),
    outFeeAmount: Number(el.rate.changeFeeAmount || 0),
    lossFeeAmount: Number(el.rate.lossFeeAmount || 0),
    lossFeePercent: Number(el.rate.lossFeePercent || 0),
    amount: options.returnBigNumber ? amount : Number(amount.toFixed(el.to.currency.decimal || 8, 1)),
    specialReserve: options.returnBigNumber ? additionalReserve : Number(additionalReserve.toFixed(el.from.currency.decimal || 8, 1)),
    sourceType: 'mainRate'
  };

  // Build USD rate
  let usdRate = new BigNumber(0);
  if (el.to.currency && el.to.currency.usd) {
    if (el.to.currency.usd.auto === true && el.to.currency.usd.parser && el.to.currency.usd.parser.rate_buy) {
      usdRate = new BigNumber(el.to.currency.usd.parser.rate_buy);
    }
    if (el.to.currency.usd.auto === false && el.to.currency.usd.manual && el.to.currency.usd.manual.rate) {
      usdRate = new BigNumber(el.to.currency.usd.manual.rate);
    }
  }

  // Build result object
  const result = {
    routeId: el._id,
    active: el.active,
    from: {
      _id: el.from.currency._id,
      xml: el.from.currency.xml,
      name: el.from.currency.name,
      symbol: el.from.currency.symbol,
      bank: el.from.currency.bank,
      image: el.from.currency.image,
      decimal: el.from.currency.decimal,
      currencyId: el.from.currency._id,
      discounts: (el.from.discounts || []).map(item => ({
        amountMoreThan: options.returnBigNumber ? new BigNumber(item.amountMoreThan || 0) : Number(item.amountMoreThan || 0),
        discountPercent: options.returnBigNumber ? new BigNumber(item.discountPercent || 0) : Number(item.discountPercent || 0)
      })).sort((a, b) => Number(b.amountMoreThan) - Number(a.amountMoreThan)),
      shortname: el.from.currency.shortname || null,
      verification: el.from.currency.verification ? el.from.currency.verification.enable : undefined,
      fields: (el.from.currency.fields || [])
        .filter(item => item && item._id && item.type === 'if-currency-deposit')
        .map(item => ({
          _id: item._id,
          name: parseField(item.name, options.lang),
          placeholder: parseField(item.placeholder, options.lang),
          regexp: item.regexp,
          regexp_error: parseField(item.regexp_error, options.lang),
          required: item.required
        })),
      min: options.returnBigNumber ? _minamount.dp(el.from.currency.decimal || 8, 0) : Number(_minamount.dp(el.from.currency.decimal || 8, 0)),
      max: options.returnBigNumber ? _maxamount.dp(el.from.currency.decimal || 8, 1) : Number(_maxamount.dp(el.from.currency.decimal || 8, 1)),
      popular: el.from.currency.popular,
      type: el.from.currency.type,
      subtype: el.from.currency.subtype
    },
    to: {
      _id: el.to.currency._id,
      xml: el.to.currency.xml,
      name: el.to.currency.name,
      symbol: el.to.currency.symbol,
      bank: el.to.currency.bank,
      image: el.to.currency.image,
      decimal: el.to.currency.decimal,
      shortname: el.to.currency.shortname || null,
      verification: el.to.currency.verification ? el.to.currency.verification.enable : undefined,
      currencyId: el.to.currency._id,
      usd: el.to.currency.usd,
      usdRate: options.returnBigNumber ? usdRate : usdRate.toString(),
      fields: (el.to.currency.fields || [])
        .filter(item => item && item._id && item.type === 'if-currency-withdraw')
        .map(item => ({
          _id: item._id,
          name: parseField(item.name, options.lang),
          placeholder: parseField(item.placeholder, options.lang),
          regexp: item.regexp,
          regexp_error: parseField(item.regexp_error, options.lang),
          required: item.required
        })),
      popular: el.to.currency.popular,
      type: el.to.currency.type,
      subtype: el.to.currency.subtype
    },
    rate,
    fields: (el.fields || [])
      .filter(item => item && item._id && item.type === 'route')
      .map(item => ({
        _id: item._id,
        name: parseField(item.name, options.lang),
        placeholder: parseField(item.placeholder, options.lang),
        regexp: item.regexp,
        regexp_error: parseField(item.regexp_error, options.lang),
        required: item.required
      })),
    instructions: (el.instructions || [])
      .filter(item => item.status)
      .map(item => ({
        content: String(item.content),
        lang: item.lang,
        step: item.step,
        _id: item._id
      })),
    requiredDocuments: (el.requiredDocuments || []).map(item => ({
      title: String(item.title),
      text: String(item.text),
      status: String(item.status),
      requiredImagesCount: Number(item.requiredImagesCount || 1)
    })),
    payType: "manual",
    isAutoPayout: Boolean(el.isAutoPayout),
    visible: Boolean(el.visible),
    verification: el.verification ? el.verification.enable : undefined,
    requiredVerificationUser: {
      enable: el.requiredVerificationUser ? el.requiredVerificationUser.enable : false,
      currency: el.requiredVerificationUser ? el.requiredVerificationUser.currency : "out",
      minAmount: toNumberSafe(el.requiredVerificationUser?.minAmount) || 0
    },
    requiredVerificationPhone: {
      enable: el.requiredVerificationPhone ? el.requiredVerificationPhone.enable : false,
      currency: el.requiredVerificationPhone ? el.requiredVerificationPhone.currency : "out",
      minAmount: toNumberSafe(el.requiredVerificationPhone?.minAmount) || 0
    },
    requiredOnlyForAuthed: {
      enable: el.requiredOnlyForAuthed ? el.requiredOnlyForAuthed.enable : false
    },
    verificationText: el.verification ? el.verification.text : undefined,
    verificationRequiredImagesCount: el.verification ? el.verification.requiredImagesCount : 1,
    orderTTL: el.orderTTL,
    isShowBot: el.isShowBot,
    isShowWeb: el.isShowWeb,
    isExport: el.isExport,
    seo: el.seo
  };

  return result;
};

module.exports = {
  routeCalculate,
  toBigNumberSafe,
  toNumberSafe
};

