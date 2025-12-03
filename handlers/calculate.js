const BigNumber = require('bignumber.js');
const db = require('../db');
const redisClient = require('../utils/redis');
const logger = require('../utils/logger');
const { routeCalculate } = require('../utils/exchangeCalculator');

/**
 * Convert Decimal128 to BigNumber
 */
function toBigNumberSafe(value) {
  if (value == null) return new BigNumber(0);
  if (typeof value === 'object') {
    if (typeof value.$numberDecimal === 'string') return new BigNumber(value.$numberDecimal);
    if (value._bsontype === 'Decimal128' && typeof value.toString === 'function') 
      return new BigNumber(value.toString());
  }
  return new BigNumber(value);
}

/**
 * Handle calculate request
 * @param {WebSocket} ws - WebSocket connection
 * @param {object} message - Message object with routeId and amount
 */
async function calculateHandler(ws, message) {
  const { routeId, inAmount, outAmount, promocode } = message;

  if (!routeId) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'routeId is required'
    }));
    return;
  }

  if (inAmount === undefined && outAmount === undefined) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Either inAmount or outAmount is required'
    }));
    return;
  }

  if (inAmount !== undefined && outAmount !== undefined) {
    ws.send(JSON.stringify({
      type: 'error',
      message: 'Provide only one of inAmount or outAmount, not both'
    }));
    return;
  }

  try {
    // Fetch route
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

    // Calculate route
    const calculatedRoute = routeCalculate(route, {
      lang: 'en',
      returnBigNumber: true,
      ignoreError: false
    });

    if (!calculatedRoute) {
      ws.send(JSON.stringify({
        type: 'error',
        routeId,
        message: 'Route calculation failed'
      }));
      return;
    }

    // Determine fiat currency for promo code
    let fiatCurrency = 'USD';
    if (route.from.currency.type === 'fiat') {
      fiatCurrency = route.from.currency.symbol;
    } else if (route.to.currency.type === 'fiat') {
      fiatCurrency = route.to.currency.symbol;
    }

    // Get user discount (loyalty)
    let userDiscount = new BigNumber(0);
    if (ws.user && ws.user._id) {
      try {
        const user = await db.User.findById(ws.user._id)
          .select('affiliate.discount')
          .lean();
        
        if (user && user.affiliate && user.affiliate.discount) {
          userDiscount = toBigNumberSafe(user.affiliate.discount);
        }
      } catch (err) {
        logger.error('Error fetching user discount:', err);
      }
    }

    // Validate and get promo code
    let promocodeData = null;
    let promocodeValid = false;
    
    if (promocode) {
      try {
        const cacheKey = `promo:${fiatCurrency}:${promocode.toLowerCase()}`;
        promocodeData = await redisClient.get(cacheKey);
        
        if (!promocodeData) {
          promocodeData = await db.Promocodes.findOne({
            promocode: { $regex: new RegExp('^' + promocode + '$', 'i') },
            fiatCurrency: fiatCurrency,
            isActive: true
          })
            .select('discountPercent startDate finishDate min max')
            .lean();
          
          if (promocodeData) {
            await redisClient.set(cacheKey, promocodeData, 300);
          }
        }
        
        if (promocodeData) {
          const now = new Date();
          const startDate = new Date(promocodeData.startDate);
          const finishDate = new Date(promocodeData.finishDate);
          
          promocodeValid = now >= startDate && now <= finishDate;
        }
      } catch (err) {
        logger.error('Error fetching promocode:', err);
      }
    }

    // Perform calculation
    const result = performCalculation({
      route: calculatedRoute,
      inAmount: inAmount !== undefined ? new BigNumber(inAmount) : null,
      outAmount: outAmount !== undefined ? new BigNumber(outAmount) : null,
      promocode: promocodeValid ? promocodeData : null,
      userDiscount,
      fiatCurrency
    });

    if (result.error) {
      ws.send(JSON.stringify({
        type: 'error',
        routeId,
        message: result.error
      }));
      return;
    }

    // Send response
    ws.send(JSON.stringify({
      type: 'calculation',
      routeId,
      result: {
        inAmount: result.inAmount.toFixed(calculatedRoute.from.decimal, BigNumber.ROUND_DOWN),
        outAmount: result.outAmount.toFixed(calculatedRoute.to.decimal, BigNumber.ROUND_DOWN),
        promocodeDiscount: result.promocodeDiscount ? 
          result.promocodeDiscount.toFixed(calculatedRoute.to.decimal, BigNumber.ROUND_DOWN) : '0',
        loyaltyDiscount: result.loyaltyDiscount ? 
          result.loyaltyDiscount.toFixed(calculatedRoute.to.decimal, BigNumber.ROUND_DOWN) : '0',
        totalDiscount: result.totalDiscount ? 
          result.totalDiscount.toFixed(calculatedRoute.to.decimal, BigNumber.ROUND_DOWN) : '0'
      }
    }));
  } catch (error) {
    logger.error('Error in calculateHandler:', error);
    ws.send(JSON.stringify({
      type: 'error',
      routeId,
      message: 'Failed to calculate',
      error: error.message
    }));
  }
}

/**
 * Perform the actual calculation with discounts
 */
function performCalculation({ route, inAmount, outAmount, promocode, userDiscount, fiatCurrency }) {
  const rateIn = route.rate.in;
  const rateOut = route.rate.out;
  const changeFeePercent = new BigNumber(route.rate.changeFeePercent);
  const changeFeeAmount = new BigNumber(route.rate.outFeeAmount || 0);
  const fixedFee = new BigNumber(route.rate.fixedFee || 0);

  let calculatedIn, calculatedOut;
  let promocodeDiscount = new BigNumber(0);
  let loyaltyDiscount = new BigNumber(0);

  // Calculate rate
  const exchangeRate = rateOut.div(rateIn);
  
  if (inAmount !== null) {
    // Calculate from inAmount
    calculatedIn = inAmount;
    
    // Apply exchange rate
    calculatedOut = inAmount.multipliedBy(exchangeRate);
    
    // Apply fee
    const percentFee = calculatedOut.multipliedBy(changeFeePercent).div(100);
    const appliedFee = BigNumber.max(percentFee, fixedFee);
    calculatedOut = calculatedOut.minus(appliedFee).minus(changeFeeAmount);
    
    // Apply promo code discount
    if (promocode) {
      const promoMin = toBigNumberSafe(promocode.min);
      const promoMax = toBigNumberSafe(promocode.max);
      const promoPercent = toBigNumberSafe(promocode.discountPercent);
      
      const checkAmount = route.from.currency.type === 'fiat' ? calculatedIn : calculatedOut;
      
      if (checkAmount.gte(promoMin) && checkAmount.lte(promoMax)) {
        promocodeDiscount = appliedFee.multipliedBy(promoPercent).div(100);
        calculatedOut = calculatedOut.plus(promocodeDiscount);
      }
    }
    
    // Apply loyalty discount
    if (userDiscount.gt(0)) {
      loyaltyDiscount = calculatedOut.multipliedBy(userDiscount).div(100);
      calculatedOut = calculatedOut.plus(loyaltyDiscount);
    }
    
    // Apply volume discount
    const volumeDiscount = route.from.discounts.find(d => 
      toBigNumberSafe(d.amountMoreThan).lte(calculatedIn)
    );
    
    if (volumeDiscount) {
      const volumeDiscountAmount = calculatedOut
        .multipliedBy(toBigNumberSafe(volumeDiscount.discountPercent))
        .div(100);
      calculatedOut = calculatedOut.plus(volumeDiscountAmount);
    }
    
    // Validate
    if (calculatedIn.lt(route.from.min) && !route.from.min.isZero()) {
      return { 
        error: `Amount is less than minimum ${route.from.min.toString()} ${route.from.symbol}` 
      };
    }
    
    if (calculatedIn.gt(route.from.max) && !route.from.max.isZero()) {
      return { 
        error: `Amount is greater than maximum ${route.from.max.toString()} ${route.from.symbol}` 
      };
    }
    
    if (calculatedOut.gt(route.rate.amount)) {
      return { 
        error: `Not enough reserve. Available: ${route.rate.amount.toString()} ${route.to.symbol}` 
      };
    }
    
  } else {
    // Calculate from outAmount
    calculatedOut = outAmount;
    
    // Reverse calculate: add fees first
    let tempOut = calculatedOut;
    
    // Reverse volume discount
    const volumeDiscount = route.from.discounts.find(d => true); // We need to iterate
    if (volumeDiscount) {
      const discountPercent = toBigNumberSafe(volumeDiscount.discountPercent);
      tempOut = tempOut.div(new BigNumber(1).plus(discountPercent.div(100)));
    }
    
    // Reverse loyalty discount
    if (userDiscount.gt(0)) {
      loyaltyDiscount = tempOut.multipliedBy(userDiscount).div(new BigNumber(100).plus(userDiscount));
      tempOut = tempOut.minus(loyaltyDiscount);
    }
    
    // Reverse promo code discount (approximation)
    if (promocode) {
      const promoPercent = toBigNumberSafe(promocode.discountPercent);
      promocodeDiscount = tempOut.multipliedBy(promoPercent).div(new BigNumber(100).plus(promoPercent));
      tempOut = tempOut.minus(promocodeDiscount);
    }
    
    // Add fees back
    tempOut = tempOut.plus(changeFeeAmount);
    
    // Calculate fee
    const percentFee = tempOut.multipliedBy(changeFeePercent).div(100);
    const appliedFee = BigNumber.max(percentFee, fixedFee);
    tempOut = tempOut.plus(appliedFee);
    
    // Reverse exchange rate
    calculatedIn = tempOut.div(exchangeRate);
    
    // Validate
    if (calculatedIn.lt(route.from.min) && !route.from.min.isZero()) {
      return { 
        error: `Calculated input amount is less than minimum ${route.from.min.toString()} ${route.from.symbol}` 
      };
    }
    
    if (calculatedIn.gt(route.from.max) && !route.from.max.isZero()) {
      return { 
        error: `Calculated input amount is greater than maximum ${route.from.max.toString()} ${route.from.symbol}` 
      };
    }
    
    if (calculatedOut.gt(route.rate.amount)) {
      return { 
        error: `Not enough reserve. Available: ${route.rate.amount.toString()} ${route.to.symbol}` 
      };
    }
  }

  return {
    inAmount: calculatedIn,
    outAmount: calculatedOut,
    promocodeDiscount,
    loyaltyDiscount,
    totalDiscount: promocodeDiscount.plus(loyaltyDiscount)
  };
}

module.exports = calculateHandler;

