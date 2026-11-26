(function () {
  'use strict';

  var calc = window.SaiphCalculator;
  if (!calc) {
    throw new Error('SaiphCalculator failed to load.');
  }

  var CALCULATION_MODES = calc.CALCULATION_MODES;
  var ROUNDING_MODES = calc.ROUNDING_MODES;
  var formatINR = calc.formatINR;
  var formatPct = calc.formatPct;
  var round2 = calc.round2;
  var calculateSwiggyPricing = calc.calculateSwiggyPricing;

  var STORAGE_KEY = 'saiph_bakes_swiggy_menu_v1';

  var ROUNDING_LABELS = {
    'round-up-1': 'Round up to ₹1',
    exact: 'Exact price',
    'round-up-5': 'Round up to ₹5',
    'ending-9': 'Swiggy _9 ending',
  };

  var DEFAULT_STATE = {
    mode: CALCULATION_MODES.FIND_PRICE,
    productName: '',
    desiredNet: '180',
    sellingPrice: '290',
    commissionPct: '32',
    gstOnCommissionPct: '18',
    otherCharges: '0',
    gstOnOtherPct: '18',
    manufacturingCost: '0',
    roundingMode: ROUNDING_MODES.ROUND_UP_1,
  };

  var state = Object.assign({}, DEFAULT_STATE);
  var userEditedSellingPrice = false;
  var lastValidResult = null;
  var menuItems = loadMenuFromStorage();

  // DOM References
  var els = {
    headerEffectiveRateVal: document.getElementById('headerEffectiveRateVal'),
    resetBtn: document.getElementById('resetBtn'),

    modeFindPriceBtn: document.getElementById('modeFindPriceBtn'),
    modeFindNetBtn: document.getElementById('modeFindNetBtn'),
    modeHelperText: document.getElementById('modeHelperText'),

    productNameInput: document.getElementById('productNameInput'),
    desiredNetGroup: document.getElementById('desiredNetGroup'),
    desiredNetInput: document.getElementById('desiredNetInput'),
    sellingPriceGroup: document.getElementById('sellingPriceGroup'),
    sellingPriceInput: document.getElementById('sellingPriceInput'),

    commissionPctInput: document.getElementById('commissionPctInput'),
    gstCommissionPctInput: document.getElementById('gstCommissionPctInput'),
    effectiveRateCallout: document.getElementById('effectiveRateCallout'),

    otherChargesInput: document.getElementById('otherChargesInput'),
    gstOtherPctInput: document.getElementById('gstOtherPctInput'),
    manufacturingCostInput: document.getElementById('manufacturingCostInput'),

    roundingFieldGroup: document.getElementById('roundingFieldGroup'),
    roundingDisabledHint: document.getElementById('roundingDisabledHint'),
    roundingRadios: Array.from(document.querySelectorAll('input[name="roundingMode"]')),

    statusBadge: document.getElementById('statusBadge'),
    errorBanner: document.getElementById('errorBanner'),
    resultsBody: document.getElementById('resultsBody'),

    heroLabel: document.getElementById('heroLabel'),
    heroValue: document.getElementById('heroValue'),
    heroSub: document.getElementById('heroSub'),
    addToMenuBtn: document.getElementById('addToMenuBtn'),
    copySummaryBtn: document.getElementById('copySummaryBtn'),

    roundingCompareBox: document.getElementById('roundingCompareBox'),
    compareChips: document.getElementById('compareChips'),

    takeHomePctLabel: document.getElementById('takeHomePctLabel'),
    barProfit: document.getElementById('barProfit'),
    barCost: document.getElementById('barCost'),
    barComm: document.getElementById('barComm'),
    barGst: document.getElementById('barGst'),
    barOther: document.getElementById('barOther'),

    resSellingPrice: document.getElementById('resSellingPrice'),
    resCommissionLabel: document.getElementById('resCommissionLabel'),
    resCommission: document.getElementById('resCommission'),
    resGstCommLabel: document.getElementById('resGstCommLabel'),
    resGstComm: document.getElementById('resGstComm'),
    resOther: document.getElementById('resOther'),
    resGstOtherLabel: document.getElementById('resGstOtherLabel'),
    resGstOther: document.getElementById('resGstOther'),
    resTotalDeductions: document.getElementById('resTotalDeductions'),
    resNetSettlement: document.getElementById('resNetSettlement'),

    resMfgCost: document.getElementById('resMfgCost'),
    resProfit: document.getElementById('resProfit'),
    resMarginPct: document.getElementById('resMarginPct'),
    roiRow: document.getElementById('roiRow'),
    resRoiPct: document.getElementById('resRoiPct'),

    formulaBody: document.getElementById('formulaBody'),

    menuCountPill: document.getElementById('menuCountPill'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    recalcAllBtn: document.getElementById('recalcAllBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    printSheetBtn: document.getElementById('printSheetBtn'),
    clearMenuBtn: document.getElementById('clearMenuBtn'),
    emptyMenuState: document.getElementById('emptyMenuState'),
    menuTableWrap: document.getElementById('menuTableWrap'),
    menuTableBody: document.getElementById('menuTableBody'),
    menuTableFoot: document.getElementById('menuTableFoot'),
  };

  function loadMenuFromStorage() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function saveMenuToStorage() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(menuItems));
    } catch (_err) {
      // Ignore storage quota or private browsing errors cleanly
    }
  }

  function syncInputsFromState() {
    var isFindPrice = state.mode === CALCULATION_MODES.FIND_PRICE;

    els.modeFindPriceBtn.classList.toggle('is-active', isFindPrice);
    els.modeFindPriceBtn.setAttribute('aria-selected', String(isFindPrice));
    els.modeFindNetBtn.classList.toggle('is-active', !isFindPrice);
    els.modeFindNetBtn.setAttribute('aria-selected', String(!isFindPrice));

    els.modeHelperText.textContent = isFindPrice
      ? 'Calculate the menu price needed to receive your desired amount after deductions.'
      : 'Enter an existing Swiggy menu price to calculate deductions, net settlement, and profit.';

    els.desiredNetGroup.classList.toggle('is-hidden', !isFindPrice);
    els.sellingPriceGroup.classList.toggle('is-hidden', isFindPrice);

    els.productNameInput.value = state.productName;
    els.desiredNetInput.value = state.desiredNet;
    els.sellingPriceInput.value = state.sellingPrice;
    els.commissionPctInput.value = state.commissionPct;
    els.gstCommissionPctInput.value = state.gstOnCommissionPct;
    els.otherChargesInput.value = state.otherCharges;
    els.gstOtherPctInput.value = state.gstOnOtherPct;
    els.manufacturingCostInput.value = state.manufacturingCost;

    els.roundingDisabledHint.textContent = isFindPrice
      ? ''
      : 'Disabled in Find Net Settlement mode';

    els.roundingRadios.forEach(function (radio) {
      var card = radio.closest('.radio-card');
      radio.checked = radio.value === state.roundingMode;
      radio.disabled = !isFindPrice;
      if (card) {
        card.classList.toggle('is-selected', radio.checked);
        card.classList.toggle('is-disabled', !isFindPrice);
      }
    });
  }

  function readStateFromInputs() {
    state.productName = els.productNameInput.value;
    state.desiredNet = els.desiredNetInput.value;
    state.sellingPrice = els.sellingPriceInput.value;
    state.commissionPct = els.commissionPctInput.value;
    state.gstOnCommissionPct = els.gstCommissionPctInput.value;
    state.otherCharges = els.otherChargesInput.value;
    state.gstOnOtherPct = els.gstOtherPctInput.value;
    state.manufacturingCost = els.manufacturingCostInput.value;

    var checked = els.roundingRadios.find(function (r) {
      return r.checked;
    });
    if (checked) {
      state.roundingMode = checked.value;
    }
  }

  function updateEffectiveRateDisplay() {
    var comm = Number(state.commissionPct === '' ? 32 : state.commissionPct);
    var gst = Number(state.gstOnCommissionPct === '' ? 18 : state.gstOnCommissionPct);
    if (!Number.isFinite(comm) || !Number.isFinite(gst) || comm < 0 || gst < 0) {
      els.headerEffectiveRateVal.textContent = '—';
      els.effectiveRateCallout.textContent = 'Enter valid non-negative rates.';
      return;
    }
    var effectivePct = round2(comm * (1 + gst / 100));
    els.headerEffectiveRateVal.textContent = formatPct(effectivePct);
    els.effectiveRateCallout.innerHTML = '';
    els.effectiveRateCallout.append('Effective commission deduction: ');
    var strong = document.createElement('strong');
    strong.textContent =
      round2(comm) + '% + (' + round2(gst) + '% of ' + round2(comm) + '%) = ' + formatPct(effectivePct);
    els.effectiveRateCallout.appendChild(strong);
  }

  function renderRoundingCompare(result) {
    var isFindPrice = result.mode === CALCULATION_MODES.FIND_PRICE;
    els.roundingCompareBox.classList.toggle('is-hidden', !isFindPrice);
    if (!isFindPrice) return;

    els.compareChips.innerHTML = '';
    var modes = [
      { key: ROUNDING_MODES.ROUND_UP_1, title: 'Round ₹1' },
      { key: ROUNDING_MODES.EXACT, title: 'Exact' },
      { key: ROUNDING_MODES.ROUND_UP_5, title: 'Round ₹5' },
      { key: ROUNDING_MODES.ENDING_9, title: 'Swiggy _9' },
    ];

    modes.forEach(function (item) {
      var variant = calculateSwiggyPricing({
        mode: CALCULATION_MODES.FIND_PRICE,
        productName: state.productName,
        desiredNet: state.desiredNet,
        commissionPct: state.commissionPct,
        gstOnCommissionPct: state.gstOnCommissionPct,
        otherCharges: state.otherCharges,
        gstOnOtherPct: state.gstOnOtherPct,
        manufacturingCost: state.manufacturingCost,
        roundingMode: item.key,
      });

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'compare-chip' + (state.roundingMode === item.key ? ' is-active' : '');
      btn.dataset.rounding = item.key;

      var titleSpan = document.createElement('span');
      titleSpan.className = 'compare-chip-title';
      titleSpan.textContent = item.title;

      var valSpan = document.createElement('span');
      valSpan.className = 'compare-chip-val';
      valSpan.textContent = variant.valid ? formatINR(variant.sellingPrice) : '—';

      btn.appendChild(titleSpan);
      btn.appendChild(valSpan);
      btn.addEventListener('click', function () {
        state.roundingMode = item.key;
        syncInputsFromState();
        renderCalculation();
      });

      els.compareChips.appendChild(btn);
    });
  }

  function renderSplitBar(result) {
    var sp = result.sellingPrice;
    var b = result.breakdown;
    var gstTotal = round2(b.gstOnCommission + b.gstOnOtherCharges);

    if (sp <= 0) {
      els.takeHomePctLabel.textContent = '0.00% net';
      els.barProfit.style.width = '0%';
      els.barCost.style.width = '0%';
      els.barComm.style.width = '0%';
      els.barGst.style.width = '0%';
      els.barOther.style.width = '0%';
      return;
    }

    var netPct = Math.max(0, round2((result.netSettlement / sp) * 100));
    els.takeHomePctLabel.textContent = formatPct(netPct) + ' net';

    var commVal = Math.max(0, b.commission);
    var gstVal = Math.max(0, gstTotal);
    var otherVal = Math.max(0, b.otherCharges);
    var profitVal = Math.max(0, result.estimatedProfit);
    var costVal =
      result.estimatedProfit >= 0
        ? Math.max(0, result.manufacturingCost)
        : Math.max(0, result.netSettlement);

    var total = profitVal + costVal + commVal + gstVal + otherVal;
    if (total <= 0) total = sp;

    els.barProfit.style.width = ((profitVal / total) * 100).toFixed(2) + '%';
    els.barCost.style.width = ((costVal / total) * 100).toFixed(2) + '%';
    els.barComm.style.width = ((commVal / total) * 100).toFixed(2) + '%';
    els.barGst.style.width = ((gstVal / total) * 100).toFixed(2) + '%';
    els.barOther.style.width = ((otherVal / total) * 100).toFixed(2) + '%';
  }

  function renderFormula(result) {
    els.formulaBody.innerHTML = '';

    var p = document.createElement('p');
    var code = document.createElement('pre');
    code.className = 'formula-code';

    var r = result.rates;
    var b = result.breakdown;

    if (result.mode === CALCULATION_MODES.FIND_PRICE) {
      p.textContent =
        'Swiggy Price = (Desired Net + Other Charges × (1 + GST_other)) ÷ (1 − Commission% × (1 + GST_comm))';
      var otherWithGst = round2(r.otherChargesInput * (1 + r.gstOnOtherPct / 100));
      var denom = 1 - r.effectiveCommissionPct / 100;
      code.textContent =
        'Effective Commission Rate = ' +
        r.commissionPct +
        '% × (1 + ' +
        r.gstOnCommissionPct +
        '%) = ' +
        formatPct(r.effectiveCommissionPct) +
        '\n' +
        'Other Charges incl. GST = ' +
        formatINR(r.otherChargesInput) +
        ' × (1 + ' +
        r.gstOnOtherPct +
        '%) = ' +
        formatINR(otherWithGst) +
        '\n' +
        'Exact Swiggy Price = (' +
        formatINR(result.desiredNet) +
        ' + ' +
        formatINR(otherWithGst) +
        ') ÷ (1 − ' +
        (r.effectiveCommissionPct / 100).toFixed(4) +
        ')\n' +
        '                   = ' +
        formatINR(result.desiredNet + otherWithGst) +
        ' ÷ ' +
        denom.toFixed(4) +
        ' = ' +
        formatINR(result.exactSellingPrice) +
        '\n' +
        'Applied Rounding (' +
        ROUNDING_LABELS[result.roundingMode] +
        ') → ' +
        formatINR(result.sellingPrice);
    } else {
      p.textContent =
        'Net Settlement = Selling Price − Commission − GST on Commission − Other Charges − GST on Other Charges';
      code.textContent =
        'Commission = ' +
        formatINR(result.sellingPrice) +
        ' × ' +
        r.commissionPct +
        '% = ' +
        formatINR(b.commission) +
        '\n' +
        'GST on Commission = ' +
        formatINR(b.commission) +
        ' × ' +
        r.gstOnCommissionPct +
        '% = ' +
        formatINR(b.gstOnCommission) +
        '\n' +
        'Other + GST = ' +
        formatINR(b.otherCharges) +
        ' + ' +
        formatINR(b.gstOnOtherCharges) +
        ' = ' +
        formatINR(b.otherCharges + b.gstOnOtherCharges) +
        '\n' +
        'Net Settlement = ' +
        formatINR(result.sellingPrice) +
        ' − ' +
        formatINR(b.totalDeductions) +
        ' = ' +
        formatINR(result.netSettlement);
    }

    els.formulaBody.appendChild(p);
    els.formulaBody.appendChild(code);
  }

  function updateStatusBadge(result) {
    els.statusBadge.className = 'status-badge';

    if (!result.valid) {
      els.statusBadge.classList.add('status-danger');
      els.statusBadge.textContent = 'Check inputs';
      return;
    }

    if (result.mode === CALCULATION_MODES.FIND_PRICE) {
      if (result.estimatedProfit < 0) {
        els.statusBadge.classList.add('status-danger');
        els.statusBadge.textContent = 'Loss after mfg cost';
      } else if (result.targetAchieved) {
        els.statusBadge.classList.add('status-success');
        els.statusBadge.textContent = 'Target achieved';
      } else {
        els.statusBadge.classList.add('status-warn');
        els.statusBadge.textContent =
          'Short by ' + formatINR(Math.abs(result.targetDiff || 0));
      }
      return;
    }

    // Find Net Settlement mode
    if (result.manufacturingCost > 0) {
      if (result.estimatedProfit > 0) {
        els.statusBadge.classList.add('status-success');
        els.statusBadge.textContent = 'Profitable';
      } else if (result.estimatedProfit === 0) {
        els.statusBadge.classList.add('status-warn');
        els.statusBadge.textContent = 'Break-even';
      } else {
        els.statusBadge.classList.add('status-danger');
        els.statusBadge.textContent = 'Loss per item';
      }
    } else if (result.netSettlement > 0) {
      els.statusBadge.classList.add('status-success');
      els.statusBadge.textContent = 'Settlement calculated';
    } else {
      els.statusBadge.classList.add('status-danger');
      els.statusBadge.textContent = 'Negative settlement';
    }
  }

  function renderCalculation() {
    updateEffectiveRateDisplay();

    var result = calculateSwiggyPricing({
      mode: state.mode,
      productName: state.productName,
      desiredNet: state.desiredNet,
      sellingPrice: state.sellingPrice,
      commissionPct: state.commissionPct,
      gstOnCommissionPct: state.gstOnCommissionPct,
      otherCharges: state.otherCharges,
      gstOnOtherPct: state.gstOnOtherPct,
      manufacturingCost: state.manufacturingCost,
      roundingMode: state.roundingMode,
    });

    updateStatusBadge(result);

    if (!result.valid) {
      els.errorBanner.textContent = result.error;
      els.errorBanner.classList.remove('is-hidden');
      els.resultsBody.classList.add('is-hidden');
      return;
    }

    lastValidResult = result;
    els.errorBanner.classList.add('is-hidden');
    els.resultsBody.classList.remove('is-hidden');

    var hasProductName = Boolean(state.productName && state.productName.trim());
    var productSuffix = hasProductName ? ' for ' + result.productName : '';

    if (result.mode === CALCULATION_MODES.FIND_PRICE) {
      els.heroLabel.textContent = 'Recommended Swiggy selling price' + productSuffix;
      els.heroValue.textContent = formatINR(result.sellingPrice);
      if (result.roundingMode === ROUNDING_MODES.EXACT) {
        els.heroSub.textContent =
          'Exact price to receive ' + formatINR(result.desiredNet) + ' net settlement';
      } else {
        els.heroSub.textContent =
          ROUNDING_LABELS[result.roundingMode] +
          ' from exact ' +
          formatINR(result.exactSellingPrice) +
          ' to meet ' +
          formatINR(result.desiredNet) +
          ' target';
      }
    } else {
      els.heroLabel.textContent = 'Net settlement received' + productSuffix;
      els.heroValue.textContent = formatINR(result.netSettlement);
      els.heroSub.textContent =
        'From ' +
        formatINR(result.sellingPrice) +
        ' Swiggy price after ' +
        formatINR(result.breakdown.totalDeductions) +
        ' total deductions';
    }

    renderRoundingCompare(result);
    renderSplitBar(result);

    var b = result.breakdown;
    var r = result.rates;
    els.resSellingPrice.textContent = formatINR(result.sellingPrice);
    els.resCommissionLabel.textContent = 'Swiggy commission (' + r.commissionPct + '%)';
    els.resCommission.textContent = formatINR(-b.commission);
    els.resGstCommLabel.textContent = 'GST on commission (' + r.gstOnCommissionPct + '%)';
    els.resGstComm.textContent = formatINR(-b.gstOnCommission);
    els.resOther.textContent = formatINR(-b.otherCharges);
    els.resGstOtherLabel.textContent = 'GST on other charges (' + r.gstOnOtherPct + '%)';
    els.resGstOther.textContent = formatINR(-b.gstOnOtherCharges);
    els.resTotalDeductions.textContent = formatINR(b.totalDeductions);
    els.resNetSettlement.textContent = formatINR(result.netSettlement);

    els.resMfgCost.textContent = formatINR(result.manufacturingCost);
    els.resProfit.textContent = formatINR(result.estimatedProfit);
    els.resProfit.className =
      'num ' + (result.estimatedProfit >= 0 ? 'is-positive' : 'is-negative');

    els.resMarginPct.textContent = formatPct(result.profitMarginOnSellingPct);
    els.resMarginPct.className =
      'num ' + (result.profitMarginOnSellingPct >= 0 ? 'is-positive' : 'is-negative');

    if (result.markupOnCostPct !== null) {
      els.roiRow.classList.remove('is-hidden');
      els.resRoiPct.textContent = formatPct(result.markupOnCostPct);
      els.resRoiPct.className =
        'num ' + (result.markupOnCostPct >= 0 ? 'is-positive' : 'is-negative');
    } else {
      els.roiRow.classList.add('is-hidden');
    }

    renderFormula(result);
  }

  function renderMenuSheet() {
    var count = menuItems.length;
    els.menuCountPill.textContent = count === 1 ? '1 item' : count + ' items';

    els.recalcAllBtn.disabled = count === 0;
    els.exportCsvBtn.disabled = count === 0;
    els.printSheetBtn.disabled = count === 0;
    els.clearMenuBtn.disabled = count === 0;

    els.emptyMenuState.classList.toggle('is-hidden', count > 0);
    els.menuTableWrap.classList.toggle('is-hidden', count === 0);

    if (count === 0) {
      els.menuTableBody.innerHTML = '';
      els.menuTableFoot.innerHTML = '';
      return;
    }

    els.menuTableBody.innerHTML = '';

    var sumPrice = 0;
    var sumCommGst = 0;
    var sumOtherGst = 0;
    var sumNet = 0;
    var sumCost = 0;
    var sumProfit = 0;

    menuItems.forEach(function (item) {
      var res = calculateSwiggyPricing(item);
      if (!res.valid) return;

      var commAndGst = round2(res.breakdown.commission + res.breakdown.gstOnCommission);
      var otherAndGst = round2(res.breakdown.otherCharges + res.breakdown.gstOnOtherCharges);

      sumPrice += res.sellingPrice;
      sumCommGst += commAndGst;
      sumOtherGst += otherAndGst;
      sumNet += res.netSettlement;
      sumCost += res.manufacturingCost;
      sumProfit += res.estimatedProfit;

      var tr = document.createElement('tr');

      var tdName = document.createElement('td');
      var nameStrong = document.createElement('strong');
      nameStrong.textContent = res.productName;
      tdName.appendChild(nameStrong);
      tr.appendChild(tdName);

      var tdMode = document.createElement('td');
      tdMode.textContent =
        item.mode === CALCULATION_MODES.FIND_PRICE
          ? 'Target ' + formatINR(res.desiredNet) + ' (' + (ROUNDING_LABELS[res.roundingMode] || '') + ')'
          : 'Fixed price ' + formatINR(res.sellingPrice);
      tr.appendChild(tdMode);

      var cells = [
        { val: formatINR(res.sellingPrice), cls: 'num' },
        { val: formatINR(commAndGst), cls: 'num' },
        { val: formatINR(otherAndGst), cls: 'num' },
        { val: formatINR(res.netSettlement), cls: 'num' },
        { val: formatINR(res.manufacturingCost), cls: 'num' },
        {
          val: formatINR(res.estimatedProfit),
          cls: 'num ' + (res.estimatedProfit >= 0 ? 'is-positive' : 'is-negative'),
        },
        {
          val: formatPct(res.profitMarginOnSellingPct),
          cls: 'num ' + (res.profitMarginOnSellingPct >= 0 ? 'is-positive' : 'is-negative'),
        },
      ];

      cells.forEach(function (c) {
        var td = document.createElement('td');
        td.className = c.cls;
        td.textContent = c.val;
        tr.appendChild(td);
      });

      var tdActions = document.createElement('td');
      tdActions.className = 'actions-col';
      var actionWrap = document.createElement('div');
      actionWrap.className = 'row-actions';

      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'btn btn-ghost btn-sm';
      loadBtn.textContent = 'Edit';
      loadBtn.addEventListener('click', function () {
        loadItemIntoCalculator(item);
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-ghost btn-sm text-danger';
      delBtn.textContent = 'Remove';
      delBtn.addEventListener('click', function () {
        menuItems = menuItems.filter(function (entry) {
          return entry.id !== item.id;
        });
        saveMenuToStorage();
        renderMenuSheet();
      });

      actionWrap.appendChild(loadBtn);
      actionWrap.appendChild(delBtn);
      tdActions.appendChild(actionWrap);
      tr.appendChild(tdActions);

      els.menuTableBody.appendChild(tr);
    });

    // Totals / Average Margin Footer
    var avgMargin = sumPrice > 0 ? round2((sumProfit / sumPrice) * 100) : 0;
    els.menuTableFoot.innerHTML = '';
    var footTr = document.createElement('tr');

    var labelTd = document.createElement('td');
    labelTd.textContent = 'Menu Bundle Total (1 of each)';
    footTr.appendChild(labelTd);

    var emptyModeTd = document.createElement('td');
    emptyModeTd.textContent = count + ' items';
    footTr.appendChild(emptyModeTd);

    [
      formatINR(sumPrice),
      formatINR(sumCommGst),
      formatINR(sumOtherGst),
      formatINR(sumNet),
      formatINR(sumCost),
      formatINR(sumProfit),
      formatPct(avgMargin),
    ].forEach(function (text) {
      var td = document.createElement('td');
      td.className = 'num';
      td.textContent = text;
      footTr.appendChild(td);
    });

    var footEmptyAct = document.createElement('td');
    footEmptyAct.className = 'actions-col';
    footTr.appendChild(footEmptyAct);

    els.menuTableFoot.appendChild(footTr);
  }

  function loadItemIntoCalculator(item) {
    state.mode = item.mode;
    state.productName = item.productName || '';
    state.desiredNet = String(item.desiredNet);
    state.sellingPrice = String(item.sellingPrice);
    state.commissionPct = String(item.commissionPct);
    state.gstOnCommissionPct = String(item.gstOnCommissionPct);
    state.otherCharges = String(item.otherCharges);
    state.gstOnOtherPct = String(item.gstOnOtherPct);
    state.manufacturingCost = String(item.manufacturingCost);
    state.roundingMode = item.roundingMode || ROUNDING_MODES.ROUND_UP_1;
    userEditedSellingPrice = item.mode === CALCULATION_MODES.FIND_NET;
    syncInputsFromState();
    renderCalculation();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function buildCopySummaryText(result) {
    var b = result.breakdown;
    var r = result.rates;
    return [
      'SAiPH BAKES — Swiggy Pricing Breakdown',
      'Product: ' + result.productName,
      'Swiggy Selling Price: ' + formatINR(result.sellingPrice),
      'Swiggy Commission (' + r.commissionPct + '%): ' + formatINR(-b.commission),
      'GST on Commission (' + r.gstOnCommissionPct + '%): ' + formatINR(-b.gstOnCommission),
      'Other Charges: ' + formatINR(-b.otherCharges),
      'GST on Other Charges (' + r.gstOnOtherPct + '%): ' + formatINR(-b.gstOnOtherCharges),
      'Total Deductions: ' + formatINR(b.totalDeductions),
      'Net Settlement: ' + formatINR(result.netSettlement),
      'Manufacturing Cost: ' + formatINR(result.manufacturingCost),
      'Estimated Profit: ' + formatINR(result.estimatedProfit) + ' (' + formatPct(result.profitMarginOnSellingPct) + ')',
    ].join('\n');
  }

  function copyToClipboard(text, btn) {
    var original = btn.textContent;
    function flashDone() {
      btn.textContent = 'Copied!';
      setTimeout(function () {
        btn.textContent = original;
      }, 1600);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(flashDone).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        flashDone();
      } finally {
        document.body.removeChild(ta);
      }
    }
  }

  function csvSafeCell(value) {
    var str = String(value == null ? '' : value);
    // Neutralize formula prefixes for spreadsheet safety on text columns
    if (/^[=+\-@]/.test(str)) {
      str = "'" + str;
    }
    return '"' + str.replace(/"/g, '""') + '"';
  }

  function csvNumberCell(num) {
    return String(round2(num));
  }

  function exportMenuAsCsv() {
    if (menuItems.length === 0) return;

    var headers = [
      'Product',
      'Mode',
      'Desired Net (INR)',
      'Swiggy Price (INR)',
      'Commission (%)',
      'Commission (INR)',
      'GST on Commission (%)',
      'GST on Commission (INR)',
      'Other Charges (INR)',
      'GST on Other (%)',
      'GST on Other (INR)',
      'Total Deductions (INR)',
      'Net Settlement (INR)',
      'Manufacturing Cost (INR)',
      'Estimated Profit (INR)',
      'Profit Margin (%)',
    ];

    var rows = [headers.map(csvSafeCell).join(',')];

    menuItems.forEach(function (item) {
      var res = calculateSwiggyPricing(item);
      if (!res.valid) return;
      var b = res.breakdown;
      var r = res.rates;
      rows.push(
        [
          csvSafeCell(res.productName),
          csvSafeCell(res.mode === CALCULATION_MODES.FIND_PRICE ? 'Find Swiggy Price' : 'Find Net Settlement'),
          csvNumberCell(res.desiredNet),
          csvNumberCell(res.sellingPrice),
          csvNumberCell(r.commissionPct),
          csvNumberCell(b.commission),
          csvNumberCell(r.gstOnCommissionPct),
          csvNumberCell(b.gstOnCommission),
          csvNumberCell(b.otherCharges),
          csvNumberCell(r.gstOnOtherPct),
          csvNumberCell(b.gstOnOtherCharges),
          csvNumberCell(b.totalDeductions),
          csvNumberCell(res.netSettlement),
          csvNumberCell(res.manufacturingCost),
          csvNumberCell(res.estimatedProfit),
          csvNumberCell(res.profitMarginOnSellingPct),
        ].join(',')
      );
    });

    var blob = new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'saiph-bakes-swiggy-pricing.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function switchMode(newMode) {
    if (state.mode === newMode) return;
    if (
      newMode === CALCULATION_MODES.FIND_NET &&
      lastValidResult &&
      !userEditedSellingPrice
    ) {
      state.sellingPrice = String(lastValidResult.sellingPrice);
    }
    state.mode = newMode;
    syncInputsFromState();
    renderCalculation();
  }

  function wireEvents() {
    els.modeFindPriceBtn.addEventListener('click', function () {
      switchMode(CALCULATION_MODES.FIND_PRICE);
    });

    els.modeFindNetBtn.addEventListener('click', function () {
      switchMode(CALCULATION_MODES.FIND_NET);
    });

    [
      els.productNameInput,
      els.desiredNetInput,
      els.sellingPriceInput,
      els.commissionPctInput,
      els.gstCommissionPctInput,
      els.otherChargesInput,
      els.gstOtherPctInput,
      els.manufacturingCostInput,
    ].forEach(function (inputEl) {
      inputEl.addEventListener('input', function () {
        if (inputEl === els.sellingPriceInput) {
          userEditedSellingPrice = true;
        }
        readStateFromInputs();
        renderCalculation();
      });
    });

    els.roundingRadios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        readStateFromInputs();
        syncInputsFromState();
        renderCalculation();
      });
    });

    document.querySelectorAll('[data-product]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.productName = btn.dataset.product;
        els.productNameInput.value = state.productName;
        renderCalculation();
      });
    });

    document.querySelectorAll('[data-desired]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.desiredNet = btn.dataset.desired;
        els.desiredNetInput.value = state.desiredNet;
        renderCalculation();
      });
    });

    document.querySelectorAll('[data-selling]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        userEditedSellingPrice = true;
        state.sellingPrice = btn.dataset.selling;
        els.sellingPriceInput.value = state.sellingPrice;
        renderCalculation();
      });
    });

    els.resetBtn.addEventListener('click', function () {
      state = Object.assign({}, DEFAULT_STATE);
      userEditedSellingPrice = false;
      syncInputsFromState();
      renderCalculation();
    });

    els.copySummaryBtn.addEventListener('click', function () {
      if (!lastValidResult) return;
      copyToClipboard(buildCopySummaryText(lastValidResult), els.copySummaryBtn);
    });

    els.addToMenuBtn.addEventListener('click', function () {
      if (!lastValidResult) return;
      var entry = {
        id: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        mode: state.mode,
        productName:
          state.productName && state.productName.trim()
            ? state.productName.trim()
            : 'Bakery Item #' + (menuItems.length + 1),
        desiredNet: Number(state.desiredNet || 0),
        sellingPrice:
          state.mode === CALCULATION_MODES.FIND_NET
            ? Number(state.sellingPrice || 0)
            : lastValidResult.sellingPrice,
        commissionPct: Number(state.commissionPct === '' ? 32 : state.commissionPct),
        gstOnCommissionPct: Number(
          state.gstOnCommissionPct === '' ? 18 : state.gstOnCommissionPct
        ),
        otherCharges: Number(state.otherCharges || 0),
        gstOnOtherPct: Number(state.gstOnOtherPct === '' ? 18 : state.gstOnOtherPct),
        manufacturingCost: Number(state.manufacturingCost || 0),
        roundingMode: state.roundingMode,
      };

      menuItems.push(entry);
      saveMenuToStorage();
      renderMenuSheet();
    });

    els.loadSampleBtn.addEventListener('click', function () {
      var samples = [
        {
          id: 'sample_puff_' + Date.now(),
          mode: CALCULATION_MODES.FIND_PRICE,
          productName: 'Veg Puff',
          desiredNet: 80,
          sellingPrice: 129,
          commissionPct: 32,
          gstOnCommissionPct: 18,
          otherCharges: 0,
          gstOnOtherPct: 18,
          manufacturingCost: 35,
          roundingMode: ROUNDING_MODES.ENDING_9,
        },
        {
          id: 'sample_bread_' + (Date.now() + 1),
          mode: CALCULATION_MODES.FIND_PRICE,
          productName: 'Milk Bread',
          desiredNet: 90,
          sellingPrice: 148,
          commissionPct: 32,
          gstOnCommissionPct: 18,
          otherCharges: 2,
          gstOnOtherPct: 0,
          manufacturingCost: 45,
          roundingMode: ROUNDING_MODES.ROUND_UP_1,
        },
        {
          id: 'sample_cake_' + (Date.now() + 2),
          mode: CALCULATION_MODES.FIND_PRICE,
          productName: 'Chocolate Cake (500g)',
          desiredNet: 180,
          sellingPrice: 290,
          commissionPct: 32,
          gstOnCommissionPct: 18,
          otherCharges: 0,
          gstOnOtherPct: 18,
          manufacturingCost: 95,
          roundingMode: ROUNDING_MODES.ROUND_UP_1,
        },
        {
          id: 'sample_cookie_' + (Date.now() + 3),
          mode: CALCULATION_MODES.FIND_PRICE,
          productName: 'Butter Cookies (200g)',
          desiredNet: 100,
          sellingPrice: 169,
          commissionPct: 32,
          gstOnCommissionPct: 18,
          otherCharges: 0,
          gstOnOtherPct: 18,
          manufacturingCost: 48,
          roundingMode: ROUNDING_MODES.ENDING_9,
        },
      ];
      menuItems = menuItems.concat(samples);
      saveMenuToStorage();
      renderMenuSheet();
    });

    els.recalcAllBtn.addEventListener('click', function () {
      readStateFromInputs();
      var comm = Number(state.commissionPct === '' ? 32 : state.commissionPct);
      var gstComm = Number(
        state.gstOnCommissionPct === '' ? 18 : state.gstOnCommissionPct
      );
      var other = Number(state.otherCharges || 0);
      var gstOther = Number(state.gstOnOtherPct === '' ? 18 : state.gstOnOtherPct);
      if (
        !Number.isFinite(comm) ||
        !Number.isFinite(gstComm) ||
        !Number.isFinite(other) ||
        !Number.isFinite(gstOther)
      ) {
        return;
      }

      menuItems = menuItems.map(function (item) {
        return Object.assign({}, item, {
          commissionPct: comm,
          gstOnCommissionPct: gstComm,
          otherCharges: other,
          gstOnOtherPct: gstOther,
        });
      });
      saveMenuToStorage();
      renderMenuSheet();
    });

    els.exportCsvBtn.addEventListener('click', exportMenuAsCsv);

    els.printSheetBtn.addEventListener('click', function () {
      window.print();
    });

    els.clearMenuBtn.addEventListener('click', function () {
      menuItems = [];
      saveMenuToStorage();
      renderMenuSheet();
    });
  }

  syncInputsFromState();
  wireEvents();
  renderCalculation();
  renderMenuSheet();
})();
