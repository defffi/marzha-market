/**
 * Математическое ядро расчёта юнит-экономики Wildberries и Ozon.
 * Работает одинаково в Node.js (при генерации SEO-примеров и тестах) и в браузере (ES module).
 */

export function calcVolumeLiters(l, w, h) {
  const vol = ((Number(l) || 0) * (Number(w) || 0) * (Number(h) || 0)) / 1000;
  return Math.max(0.1, Number(vol.toFixed(2)));
}

export function estimateLogistics({
  marketplace = 'wb',
  scheme = 'fbo',
  volumeLiters = 1,
  price = 1500,
  warehouseCoef = 1,
}) {
  const extraLiters = Math.max(0, Math.ceil(volumeLiters) - 1);
  const coef = Math.max(0.5, Number(warehouseCoef) || 1);

  if (marketplace === 'ozon') {
    const base = scheme === 'fbs' ? 80 : 68;
    const perLiter = scheme === 'fbs' ? 16 : 15;
    const deliveryBase = Math.round((base + extraLiters * perLiter) * coef);
    const lastMile = Math.round(Math.min(500, Math.max(20, (Number(price) || 0) * 0.055)));
    const returnCost = scheme === 'fbs' ? 70 : 60;
    const storagePerDay = Number((volumeLiters * 0.12).toFixed(2));
    return {
      delivery: deliveryBase + lastMile,
      deliveryBase,
      lastMile,
      returnCost,
      storagePerDay: scheme === 'fbs' ? 0 : storagePerDay,
    };
  }

  // Wildberries
  const base = scheme === 'fbs' ? 55 : 46;
  const perLiter = 14;
  const delivery = Math.round((base + extraLiters * perLiter) * coef);
  const returnCost = 50;
  const storagePerDay = Number((volumeLiters * 0.1 * coef).toFixed(2));
  return {
    delivery,
    deliveryBase: delivery,
    lastMile: 0,
    returnCost,
    storagePerDay: scheme === 'fbs' ? 0 : storagePerDay,
  };
}

export function calculateUnitEconomics(input) {
  const marketplace = input.marketplace === 'ozon' ? 'ozon' : 'wb';
  const scheme = input.scheme === 'fbs' ? 'fbs' : 'fbo';
  const price = Math.max(0, Number(input.price) || 0);
  const cost = Math.max(0, Number(input.cost) || 0);
  const pack = Math.max(0, Number(input.pack) || 0);
  const qty = Math.max(1, Number(input.qty) || 100);
  const commissionPct = Math.max(0, Number(input.commissionPct) || 0);
  const acquiringPct = Math.max(0, Number(input.acquiringPct ?? 1.5));
  const buyoutPct = Math.max(5, Math.min(100, Number(input.buyoutPct ?? 85)));
  const drrPct = Math.max(0, Number(input.drrPct) || 0);
  const defectPct = Math.max(0, Number(input.defectPct ?? 2));
  const storageDays = Math.max(0, Number(input.storageDays ?? 25));
  const warehouseCoef = Math.max(0.5, Number(input.warehouseCoef ?? 1));
  const taxMode = input.taxMode || 'usn6';

  const volumeLiters = calcVolumeLiters(input.l ?? 20, input.w ?? 15, input.h ?? 8);
  const autoLog = estimateLogistics({ marketplace, scheme, volumeLiters, price, warehouseCoef });

  const deliveryToClient =
    input.customDelivery !== undefined && input.customDelivery !== '' && input.customDelivery !== null
      ? Math.max(0, Number(input.customDelivery) || 0)
      : autoLog.delivery;
  const returnDelivery =
    input.customReturn !== undefined && input.customReturn !== '' && input.customReturn !== null
      ? Math.max(0, Number(input.customReturn) || 0)
      : autoLog.returnCost;

  // Эффективная логистика с учётом % выкупа (покатушек)
  const p = buyoutPct / 100;
  const effectiveLogistics = (deliveryToClient + (1 - p) * returnDelivery) / p;
  const returnOverhead = Math.max(0, effectiveLogistics - deliveryToClient);

  const storageCost = scheme === 'fbs' ? 0 : autoLog.storagePerDay * storageDays;
  const commission = price * (commissionPct / 100);
  const acquiring = price * (acquiringPct / 100);
  const ads = price * (drrPct / 100);
  const defect = (cost + pack) * (defectPct / 100);

  const mpFees = commission + effectiveLogistics + storageCost + acquiring;
  const preTaxProfit = price - cost - pack - mpFees - ads - defect;

  let tax = 0;
  let taxLabel = 'Без налога';
  if (taxMode === 'usn6') {
    tax = price * 0.06;
    taxLabel = 'УСН Доходы 6%';
  } else if (taxMode === 'usn6_nds5') {
    tax = price * 0.06 + (price * 5) / 105;
    taxLabel = 'УСН 6% + НДС 5%';
  } else if (taxMode === 'usn6_nds7') {
    tax = price * 0.06 + (price * 7) / 107;
    taxLabel = 'УСН 6% + НДС 7%';
  } else if (taxMode === 'usn15') {
    tax = Math.max(price * 0.01, Math.max(0, preTaxProfit) * 0.15);
    taxLabel = 'УСН Доходы−Расходы 15%';
  } else if (taxMode === 'npd4') {
    tax = price * 0.04;
    taxLabel = 'Самозанятый (НПД 4%)';
  } else if (taxMode === 'npd6') {
    tax = price * 0.06;
    taxLabel = 'Самозанятый (НПД 6%)';
  }

  const netProfit = preTaxProfit - tax;
  const marginPct = price > 0 ? (netProfit / price) * 100 : 0;
  const investedPerUnit = cost + pack;
  const roiPct = investedPerUnit > 0 ? (netProfit / investedPerUnit) * 100 : 0;

  // Итоги по партии
  const batchRevenue = price * qty;
  const batchInvestment = investedPerUnit * qty;
  const batchProfit = netProfit * qty;

  // Расчёт точки безубыточности (бинарный поиск)
  const breakEvenPrice = solvePriceForTarget(input, (res) => res.netProfit >= 0);

  return {
    marketplace,
    scheme,
    price,
    cost,
    pack,
    qty,
    volumeLiters,
    deliveryToClient,
    returnDelivery,
    effectiveLogistics,
    returnOverhead,
    storageCost,
    commission,
    acquiring,
    mpFees,
    ads,
    defect,
    tax,
    taxLabel,
    netProfit,
    marginPct,
    roiPct,
    batchRevenue,
    batchInvestment,
    batchProfit,
    breakEvenPrice,
    payoutFromMp: Math.max(0, price - mpFees),
  };
}

export function solvePriceForTarget(baseInput, predicate) {
  let lo = 10;
  let hi = Math.max(50000, (Number(baseInput.cost) || 500) * 30);
  for (let i = 0; i < 36; i++) {
    const mid = (lo + hi) / 2;
    const res = calculateUnitEconomicsWithoutSolver({ ...baseInput, price: mid });
    if (predicate(res)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return Math.ceil(hi);
}

function calculateUnitEconomicsWithoutSolver(input) {
  const marketplace = input.marketplace === 'ozon' ? 'ozon' : 'wb';
  const scheme = input.scheme === 'fbs' ? 'fbs' : 'fbo';
  const price = Math.max(0, Number(input.price) || 0);
  const cost = Math.max(0, Number(input.cost) || 0);
  const pack = Math.max(0, Number(input.pack) || 0);
  const commissionPct = Math.max(0, Number(input.commissionPct) || 0);
  const acquiringPct = Math.max(0, Number(input.acquiringPct ?? 1.5));
  const buyoutPct = Math.max(5, Math.min(100, Number(input.buyoutPct ?? 85)));
  const drrPct = Math.max(0, Number(input.drrPct) || 0);
  const defectPct = Math.max(0, Number(input.defectPct ?? 2));
  const storageDays = Math.max(0, Number(input.storageDays ?? 25));
  const warehouseCoef = Math.max(0.5, Number(input.warehouseCoef ?? 1));
  const taxMode = input.taxMode || 'usn6';

  const volumeLiters = calcVolumeLiters(input.l ?? 20, input.w ?? 15, input.h ?? 8);
  const autoLog = estimateLogistics({ marketplace, scheme, volumeLiters, price, warehouseCoef });
  const deliveryToClient =
    input.customDelivery !== undefined && input.customDelivery !== '' && input.customDelivery !== null
      ? Math.max(0, Number(input.customDelivery) || 0)
      : autoLog.delivery;
  const returnDelivery =
    input.customReturn !== undefined && input.customReturn !== '' && input.customReturn !== null
      ? Math.max(0, Number(input.customReturn) || 0)
      : autoLog.returnCost;
  const p = buyoutPct / 100;
  const effectiveLogistics = (deliveryToClient + (1 - p) * returnDelivery) / p;
  const storageCost = scheme === 'fbs' ? 0 : autoLog.storagePerDay * storageDays;
  const mpFees = price * (commissionPct / 100) + effectiveLogistics + storageCost + price * (acquiringPct / 100);
  const ads = price * (drrPct / 100);
  const defect = (cost + pack) * (defectPct / 100);
  const preTaxProfit = price - cost - pack - mpFees - ads - defect;

  let tax = 0;
  if (taxMode === 'usn6') tax = price * 0.06;
  else if (taxMode === 'usn6_nds5') tax = price * 0.06 + (price * 5) / 105;
  else if (taxMode === 'usn6_nds7') tax = price * 0.06 + (price * 7) / 107;
  else if (taxMode === 'usn15') tax = Math.max(price * 0.01, Math.max(0, preTaxProfit) * 0.15);
  else if (taxMode === 'npd4') tax = price * 0.04;
  else if (taxMode === 'npd6') tax = price * 0.06;

  const netProfit = preTaxProfit - tax;
  const marginPct = price > 0 ? (netProfit / price) * 100 : 0;
  return { netProfit, marginPct };
}

export function findPriceForMargin(baseInput, targetMarginPct = 25) {
  return solvePriceForTarget(baseInput, (res) => res.marginPct >= targetMarginPct && res.netProfit > 0);
}

export function findPriceForProfit(baseInput, targetProfitRub = 400) {
  return solvePriceForTarget(baseInput, (res) => res.netProfit >= targetProfitRub);
}
