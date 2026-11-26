(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SaiphCalculator = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var CALCULATION_MODES = {
    FIND_PRICE: 'find-price',
    FIND_NET: 'find-net',
  };

  var ROUNDING_MODES = {
    ROUND_UP_1: 'round-up-1',
    EXACT: 'exact',
    ROUND_UP_5: 'round-up-5',
    ENDING_9: 'ending-9',
  };

  /**
   * Round a numeric value to 2 decimal places (paise precision),
   * guarding against IEEE-754 representation drift such as 1.005 -> 1.00.
   *
   * @param {number} value
   * @returns {number}
   */
  function round2(value) {
    if (!Number.isFinite(value)) return 0;
    var sign = value < 0 ? -1 : 1;
    var abs = Math.abs(value);
    var rounded = Math.round((abs + 1e-12) * 100) / 100;
    return rounded === 0 ? 0 : sign * rounded;
  }

  /**
   * Apply menu price rounding to a computed exact Swiggy selling price.
   *
   * @param {number} exactPrice
   * @param {string} roundingMode
   * @returns {number}
   */
  function applyPriceRounding(exactPrice, roundingMode) {
    if (!Number.isFinite(exactPrice) || exactPrice <= 0) return 0;

    switch (roundingMode) {
      case ROUNDING_MODES.EXACT:
        return Math.max(0, round2(exactPrice));
      case ROUNDING_MODES.ROUND_UP_5:
        return Math.ceil((exactPrice - 1e-9) / 5) * 5;
      case ROUNDING_MODES.ENDING_9: {
        var ceilInt = Math.ceil(exactPrice - 1e-9);
        var rem = ceilInt % 10;
        return ceilInt + (9 - rem);
      }
      case ROUNDING_MODES.ROUND_UP_1:
      default:
        return Math.ceil(exactPrice - 1e-9);
    }
  }

  /**
   * Format a number as Indian Rupees (e.g., ₹1,290.00 or −₹92.80).
   *
   * @param {number} amount
   * @param {{ showSign?: boolean }} [options]
   * @returns {string}
   */
  function formatINR(amount, options) {
    var opts = options || {};
    var safe = round2(Number.isFinite(amount) ? amount : 0);
    var abs = Math.abs(safe);
    var formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs);

    if (safe < 0) {
      return '−₹' + formatted;
    }
    if (opts.showSign && safe > 0) {
      return '+₹' + formatted;
    }
    return '₹' + formatted;
  }

  /**
   * Format a percentage to 2 decimal places (e.g., 62.24%).
   *
   * @param {number} pct
   * @returns {string}
   */
  function formatPct(pct) {
    var safe = round2(Number.isFinite(pct) ? pct : 0);
    return safe.toFixed(2) + '%';
  }

  function toNonNegativeNumber(value, fallback) {
    if (value === '' || value === null || value === undefined) {
      return fallback;
    }
    var num = Number(value);
    if (!Number.isFinite(num)) return NaN;
    return num;
  }

  /**
   * Compute itemized invoice deductions, net settlement, and profitability
   * for a given Swiggy selling price and fee parameters.
   *
   * @param {object} params
   * @returns {object}
   */
  function calculateSwiggyPricing(params) {
    var input = params || {};
    var mode =
      input.mode === CALCULATION_MODES.FIND_NET
        ? CALCULATION_MODES.FIND_NET
        : CALCULATION_MODES.FIND_PRICE;
    var roundingMode = Object.values(ROUNDING_MODES).includes(input.roundingMode)
      ? input.roundingMode
      : ROUNDING_MODES.ROUND_UP_1;
    var productName =
      typeof input.productName === 'string' && input.productName.trim()
        ? input.productName.trim()
        : 'Bakery Item';

    var desiredNet = toNonNegativeNumber(input.desiredNet, 0);
    var inputSellingPrice = toNonNegativeNumber(input.sellingPrice, 0);
    var commissionPct = toNonNegativeNumber(input.commissionPct, 32);
    var gstOnCommissionPct = toNonNegativeNumber(input.gstOnCommissionPct, 18);
    var otherChargesInput = toNonNegativeNumber(input.otherCharges, 0);
    var gstOnOtherPct = toNonNegativeNumber(input.gstOnOtherPct, 18);
    var manufacturingCost = toNonNegativeNumber(input.manufacturingCost, 0);

    var numericFields = [
      { label: 'Desired net settlement', value: desiredNet },
      { label: 'Swiggy selling price', value: inputSellingPrice },
      { label: 'Commission (%)', value: commissionPct },
      { label: 'GST on commission (%)', value: gstOnCommissionPct },
      { label: 'Other charges', value: otherChargesInput },
      { label: 'GST on other charges (%)', value: gstOnOtherPct },
      { label: 'Manufacturing cost', value: manufacturingCost },
    ];

    for (var i = 0; i < numericFields.length; i++) {
      var field = numericFields[i];
      if (!Number.isFinite(field.value) || field.value < 0) {
        return {
          valid: false,
          error: field.label + ' must be zero or a positive number.',
          mode: mode,
          productName: productName,
          roundingMode: roundingMode,
        };
      }
    }

    var commRate = commissionPct / 100;
    var gstCommRate = gstOnCommissionPct / 100;
    var gstOtherRate = gstOnOtherPct / 100;
    var effectiveCommissionRate = commRate * (1 + gstCommRate);
    var effectiveCommissionPct = round2(effectiveCommissionRate * 100);

    var exactSellingPrice = null;
    var sellingPrice = 0;

    if (mode === CALCULATION_MODES.FIND_PRICE) {
      var denominator = 1 - effectiveCommissionRate;
      if (denominator <= 0) {
        return {
          valid: false,
          error:
            'Commission plus GST on commission reaches ' +
            formatPct(effectiveCommissionPct) +
            ' (100% or more), so no Swiggy price can leave a positive net settlement.',
          mode: mode,
          productName: productName,
          roundingMode: roundingMode,
          rates: {
            commissionPct: round2(commissionPct),
            gstOnCommissionPct: round2(gstOnCommissionPct),
            effectiveCommissionPct: effectiveCommissionPct,
            otherChargesInput: round2(otherChargesInput),
            gstOnOtherPct: round2(gstOnOtherPct),
          },
        };
      }

      var otherWithGstExact = otherChargesInput * (1 + gstOtherRate);
      exactSellingPrice = (desiredNet + otherWithGstExact) / denominator;
      sellingPrice = round2(applyPriceRounding(exactSellingPrice, roundingMode));
    } else {
      sellingPrice = round2(inputSellingPrice);
    }

    // Round each invoice line item to paise so displayed rows always reconcile cleanly.
    var commission = round2(sellingPrice * commRate);
    var gstOnCommission = round2(commission * gstCommRate);
    var otherCharges = round2(otherChargesInput);
    var gstOnOtherCharges = round2(otherCharges * gstOtherRate);
    var totalDeductions = round2(
      commission + gstOnCommission + otherCharges + gstOnOtherCharges
    );
    var netSettlement = round2(sellingPrice - totalDeductions);
    var mfgCost = round2(manufacturingCost);
    var estimatedProfit = round2(netSettlement - mfgCost);

    var profitMarginOnSellingPct =
      sellingPrice > 0 ? round2((estimatedProfit / sellingPrice) * 100) : 0;
    var effectiveDeductionOnPricePct =
      sellingPrice > 0 ? round2((totalDeductions / sellingPrice) * 100) : 0;
    var markupOnCostPct =
      mfgCost > 0 ? round2((estimatedProfit / mfgCost) * 100) : null;

    var roundedDesired = round2(desiredNet);
    var targetDiff =
      mode === CALCULATION_MODES.FIND_PRICE
        ? round2(netSettlement - roundedDesired)
        : null;
    var targetAchieved =
      mode === CALCULATION_MODES.FIND_PRICE
        ? netSettlement >= roundedDesired
        : null;

    return {
      valid: true,
      error: null,
      mode: mode,
      productName: productName,
      roundingMode: roundingMode,
      rates: {
        commissionPct: round2(commissionPct),
        gstOnCommissionPct: round2(gstOnCommissionPct),
        effectiveCommissionPct: effectiveCommissionPct,
        otherChargesInput: round2(otherChargesInput),
        gstOnOtherPct: round2(gstOnOtherPct),
      },
      desiredNet: roundedDesired,
      exactSellingPrice: exactSellingPrice,
      sellingPrice: sellingPrice,
      breakdown: {
        commission: commission,
        gstOnCommission: gstOnCommission,
        otherCharges: otherCharges,
        gstOnOtherCharges: gstOnOtherCharges,
        totalDeductions: totalDeductions,
        effectiveDeductionOnPricePct: effectiveDeductionOnPricePct,
      },
      netSettlement: netSettlement,
      manufacturingCost: mfgCost,
      estimatedProfit: estimatedProfit,
      profitMarginOnSellingPct: profitMarginOnSellingPct,
      markupOnCostPct: markupOnCostPct,
      targetDiff: targetDiff,
      targetAchieved: targetAchieved,
    };
  }

  return {
    CALCULATION_MODES: CALCULATION_MODES,
    ROUNDING_MODES: ROUNDING_MODES,
    round2: round2,
    applyPriceRounding: applyPriceRounding,
    formatINR: formatINR,
    formatPct: formatPct,
    calculateSwiggyPricing: calculateSwiggyPricing,
  };
});
