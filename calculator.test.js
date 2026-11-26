'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const calc = require('./calculator.js');

const {
  CALCULATION_MODES,
  ROUNDING_MODES,
  round2,
  applyPriceRounding,
  formatINR,
  calculateSwiggyPricing,
} = calc;

test('₹100 puff selling price with 32% commission and 0% GST yields ₹68 net', () => {
  const res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_NET,
    productName: 'Puff',
    sellingPrice: 100,
    commissionPct: 32,
    gstOnCommissionPct: 0,
    otherCharges: 0,
    gstOnOtherPct: 0,
    manufacturingCost: 0,
  });

  assert.equal(res.valid, true);
  assert.equal(res.breakdown.commission, 32);
  assert.equal(res.breakdown.gstOnCommission, 0);
  assert.equal(res.breakdown.totalDeductions, 32);
  assert.equal(res.netSettlement, 68);
});

test('Desired ₹100 net without GST gives exact Swiggy price ₹147.06', () => {
  const res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: 'Puff',
    desiredNet: 100,
    commissionPct: 32,
    gstOnCommissionPct: 0,
    otherCharges: 0,
    gstOnOtherPct: 0,
    roundingMode: ROUNDING_MODES.EXACT,
  });

  assert.equal(res.valid, true);
  assert.equal(res.sellingPrice, 147.06);
  assert.equal(res.netSettlement, 100);
  assert.equal(res.targetAchieved, true);
});

test('Desired ₹80 net with 32% commission + 18% GST gives exact ₹128.53 and _9 rounded ₹129', () => {
  const exactRes = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: 'Puff',
    desiredNet: 80,
    commissionPct: 32,
    gstOnCommissionPct: 18,
    otherCharges: 0,
    gstOnOtherPct: 18,
    roundingMode: ROUNDING_MODES.EXACT,
  });

  assert.equal(exactRes.rates.effectiveCommissionPct, 37.76);
  assert.equal(exactRes.sellingPrice, 128.53);
  assert.equal(exactRes.netSettlement, 80);

  const ending9Res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: 'Puff',
    desiredNet: 80,
    commissionPct: 32,
    gstOnCommissionPct: 18,
    otherCharges: 0,
    gstOnOtherPct: 18,
    roundingMode: ROUNDING_MODES.ENDING_9,
  });

  assert.equal(ending9Res.sellingPrice, 129);
  assert.equal(ending9Res.breakdown.commission, 41.28);
  assert.equal(ending9Res.breakdown.gstOnCommission, 7.43);
  assert.equal(ending9Res.netSettlement, 80.29);
  assert.equal(ending9Res.targetAchieved, true);
});

test('Bread example: ₹90 desired net, 32% comm, 18% GST, ₹2 other charges (0% GST on other) -> ₹148.00', () => {
  const res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: 'Bread',
    desiredNet: 90,
    commissionPct: 32,
    gstOnCommissionPct: 18,
    otherCharges: 2,
    gstOnOtherPct: 0,
    roundingMode: ROUNDING_MODES.ROUND_UP_1,
  });

  assert.equal(res.sellingPrice, 148);
  assert.equal(res.breakdown.commission, 47.36);
  assert.equal(res.breakdown.gstOnCommission, 8.52);
  assert.equal(res.breakdown.otherCharges, 2);
  assert.equal(res.breakdown.gstOnOtherCharges, 0);
  assert.equal(res.netSettlement, 90.12);
});

test('Spec default: ₹180 desired net, 32% comm, 18% GST -> ₹290.00, ₹109.50 deductions, ₹180.50 net, 62.24% margin', () => {
  const res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: 'Cake',
    desiredNet: 180,
    commissionPct: 32,
    gstOnCommissionPct: 18,
    otherCharges: 0,
    gstOnOtherPct: 18,
    manufacturingCost: 0,
    roundingMode: ROUNDING_MODES.ROUND_UP_1,
  });

  assert.equal(res.valid, true);
  assert.equal(res.sellingPrice, 290);
  assert.equal(res.breakdown.commission, 92.8);
  assert.equal(res.breakdown.gstOnCommission, 16.7);
  assert.equal(res.breakdown.otherCharges, 0);
  assert.equal(res.breakdown.gstOnOtherCharges, 0);
  assert.equal(res.breakdown.totalDeductions, 109.5);
  assert.equal(res.netSettlement, 180.5);
  assert.equal(res.estimatedProfit, 180.5);
  assert.equal(res.profitMarginOnSellingPct, 62.24);
  assert.equal(res.targetAchieved, true);
});

test('Other charges with 18% GST and manufacturing cost reconcile accurately', () => {
  const res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: 'Chocolate Cake',
    desiredNet: 200,
    commissionPct: 32,
    gstOnCommissionPct: 18,
    otherCharges: 10,
    gstOnOtherPct: 18,
    manufacturingCost: 110,
    roundingMode: ROUNDING_MODES.ROUND_UP_1,
  });

  // (200 + 11.80) / 0.6224 = 340.2956 -> ceil = 341
  assert.equal(res.sellingPrice, 341);
  assert.equal(res.breakdown.commission, 109.12);
  assert.equal(res.breakdown.gstOnCommission, 19.64);
  assert.equal(res.breakdown.otherCharges, 10);
  assert.equal(res.breakdown.gstOnOtherCharges, 1.8);
  assert.equal(res.breakdown.totalDeductions, 140.56);
  assert.equal(res.netSettlement, 200.44);
  assert.equal(res.estimatedProfit, 90.44);
  assert.equal(res.profitMarginOnSellingPct, 26.52);
  assert.equal(res.markupOnCostPct, 82.22);
});

test('Loss calculation when manufacturing cost exceeds net settlement', () => {
  const res = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_NET,
    productName: 'Cookie Box',
    sellingPrice: 120,
    commissionPct: 32,
    gstOnCommissionPct: 18,
    otherCharges: 5,
    gstOnOtherPct: 18,
    manufacturingCost: 80,
  });

  assert.equal(res.valid, true);
  // comm 38.40, gst 6.91, other 5.00, gstOther 0.90 -> deductions 51.21 -> net 68.79
  assert.equal(res.breakdown.totalDeductions, 51.21);
  assert.equal(res.netSettlement, 68.79);
  assert.equal(res.estimatedProfit, -11.21);
  assert.equal(res.profitMarginOnSellingPct, -9.34);
});

test('Rounding modes handle boundary and psychological _9 pricing properly', () => {
  assert.equal(applyPriceRounding(147.0588, ROUNDING_MODES.ENDING_9), 149);
  assert.equal(applyPriceRounding(129.0, ROUNDING_MODES.ENDING_9), 129);
  assert.equal(applyPriceRounding(129.01, ROUNDING_MODES.ENDING_9), 139);
  assert.equal(applyPriceRounding(289.203, ROUNDING_MODES.ROUND_UP_5), 290);
  assert.equal(applyPriceRounding(117.65, ROUNDING_MODES.ROUND_UP_5), 120);
  assert.equal(applyPriceRounding(0, ROUNDING_MODES.ROUND_UP_1), 0);
  assert.equal(round2(1.005), 1.01);
});

test('Guards against >=100% effective commission and negative inputs', () => {
  const over100 = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_PRICE,
    desiredNet: 100,
    commissionPct: 85,
    gstOnCommissionPct: 18,
  });
  assert.equal(over100.valid, false);
  assert.match(over100.error, /100% or more/);

  const negative = calculateSwiggyPricing({
    mode: CALCULATION_MODES.FIND_NET,
    sellingPrice: -50,
  });
  assert.equal(negative.valid, false);
  assert.match(negative.error, /zero or a positive number/);
});

test('formatINR uses Indian numbering and crisp minus sign', () => {
  assert.equal(formatINR(290), '₹290.00');
  assert.equal(formatINR(125000.5), '₹1,25,000.50');
  assert.equal(formatINR(-92.8), '−₹92.80');
  assert.equal(formatINR(12.5, { showSign: true }), '+₹12.50');
});
