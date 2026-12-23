/**
 * Математическое ядро расчёта юнит-экономики Wildberries и Ozon.
 * Работает одинаково в Node.js (при генерации SEO-примеров и тестах) и в браузере (ES module).
 */

export const WAREHOUSES = [
  { id: 'wb-base', mp: 'wb', name: 'WB · Базовый тариф (×1.00)', short: 'Базовый ×1.00', coef: 1.0, note: 'Базовая ставка 1 л' },
  { id: 'wb-koledino', mp: 'wb', name: 'WB · Коледино, МО (×1.85)', short: 'Коледино ×1.85', coef: 1.85, note: 'Центральный хаб МО' },
  { id: 'wb-podolsk', mp: 'wb', name: 'WB · Подольск, МО (×1.65)', short: 'Подольск ×1.65', coef: 1.65, note: 'Московская обл.' },
  { id: 'wb-elektrostal', mp: 'wb', name: 'WB · Электросталь, МО (×1.55)', short: 'Электросталь ×1.55', coef: 1.55, note: 'Восток МО' },
  { id: 'wb-kazan', mp: 'wb', name: 'WB · Казань (×1.40)', short: 'Казань ×1.40', coef: 1.4, note: 'Поволжье + Центр' },
  { id: 'wb-spb', mp: 'wb', name: 'WB · СПб Шушары / Уткина Заводь (×1.45)', short: 'СПб ×1.45', coef: 1.45, note: 'Северо-Запад' },
  { id: 'wb-ekb', mp: 'wb', name: 'WB · Екатеринбург (×1.50)', short: 'Екатеринбург ×1.50', coef: 1.5, note: 'Урал' },
  { id: 'wb-nsk', mp: 'wb', name: 'WB · Новосибирск (×1.55)', short: 'Новосибирск ×1.55', coef: 1.55, note: 'Сибирь' },
  { id: 'wb-krasnodar', mp: 'wb', name: 'WB · Краснодар (×1.30)', short: 'Краснодар ×1.30', coef: 1.3, note: 'Юг РФ' },
  { id: 'wb-tula', mp: 'wb', name: 'WB · Тула / Алексин (×1.25)', short: 'Тула ×1.25', coef: 1.25, note: 'Низкий коэф. рядом с ЦФО' },
  { id: 'wb-nevinnomyssk', mp: 'wb', name: 'WB · Невинномысск (×1.10)', short: 'Невинномысск ×1.10', coef: 1.1, note: 'Один из самых дешёвых складов' },
  { id: 'ozon-il-high', mp: 'ozon', name: 'Ozon · Высокий ИЛ 75–100% (×0.85)', short: 'Ozon ИЛ 75%+ ×0.85', coef: 0.85, note: 'Скидка за распределение по кластерам' },
  { id: 'ozon-il-norm', mp: 'ozon', name: 'Ozon · Базовый ИЛ 65–74% (×1.00)', short: 'Ozon ИЛ норма ×1.00', coef: 1.0, note: 'Стандартный тариф без наценки' },
  { id: 'ozon-il-low', mp: 'ozon', name: 'Ozon · Низкий ИЛ 50–64% (×1.35)', short: 'Ozon ИЛ <65% ×1.35', coef: 1.35, note: 'Отгрузка из 1 кластера на всю РФ' },
  { id: 'ozon-il-min', mp: 'ozon', name: 'Ozon · Без локализации <50% (×1.65)', short: 'Ozon ИЛ <50% ×1.65', coef: 1.65, note: 'Максимальная наценка логистики' },
];

export const IP_FIXED_CONTRIB_2026 = 57_390; // Фиксированные взносы ИП «за себя» в 2026 г. (пп. 1 п. 1.2 ст. 430 НК РФ)
export const IP_EXTRA_1PCT_MAX_2026 = 321_818; // Максимум доп. взноса ИП 1% свыше 300 тыс. ₽ в 2026 г. (пп. 2 п. 1.2 ст. 430 НК РФ)

export function calcIpMonthlyContributions2026(annualContribBase) {
  const base = Math.max(0, Number(annualContribBase) || 0);
  const extraAnnual = Math.min(IP_EXTRA_1PCT_MAX_2026, Math.max(0, (base - 300_000) * 0.01));
  return (IP_FIXED_CONTRIB_2026 + extraAnnual) / 12;
}

export function calcPerUnitTax(taxMode, price, preTaxProfit) {
  // По п. 1 ст. 346.15 и п. 1 ст. 248 НК РФ из доходов УСН исключаются суммы предъявленного НДС (5% или 7%)
  if (taxMode === 'usn6') {
    return { tax: price * 0.06, taxLabel: 'УСН Доходы 6%' };
  }
  if (taxMode === 'usn6_nds5') {
    const nds = (price * 5) / 105;
    const base = price - nds;
    return { tax: base * 0.06 + nds, taxLabel: 'УСН 6% + НДС 5%' };
  }
  if (taxMode === 'usn6_nds7') {
    const nds = (price * 7) / 107;
    const base = price - nds;
    return { tax: base * 0.06 + nds, taxLabel: 'УСН 6% + НДС 7%' };
  }
  if (taxMode === 'usn15') {
    return {
      tax: Math.max(price * 0.01, Math.max(0, preTaxProfit) * 0.15),
      taxLabel: 'УСН Доходы−Расходы 15%',
    };
  }
  if (taxMode === 'usn15_nds5') {
    const nds = (price * 5) / 105;
    const base = price - nds;
    return {
      tax: Math.max(base * 0.01, Math.max(0, preTaxProfit - nds) * 0.15) + nds,
      taxLabel: 'УСН 15% + НДС 5%',
    };
  }
  if (taxMode === 'usn15_nds7') {
    const nds = (price * 7) / 107;
    const base = price - nds;
    return {
      tax: Math.max(base * 0.01, Math.max(0, preTaxProfit - nds) * 0.15) + nds,
      taxLabel: 'УСН 15% + НДС 7%',
    };
  }
  if (taxMode === 'npd4') {
    return { tax: price * 0.04, taxLabel: 'Самозанятый (НПД 4%)' };
  }
  if (taxMode === 'npd6') {
    return { tax: price * 0.06, taxLabel: 'Самозанятый (НПД 6%)' };
  }
  return { tax: 0, taxLabel: 'Без налога' };
}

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
  const sppPct = Math.max(0, Math.min(50, Number(input.sppPct) || 0));
  const buyerPriceWithSpp = Math.round(price * (1 - sppPct / 100));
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
  const { tax, taxLabel } = calcPerUnitTax(taxMode, price, preTaxProfit);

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
    sppPct,
    buyerPriceWithSpp,
    payoutFromMp: Math.max(0, price - mpFees),
  };
}

export function solvePriceForTarget(baseInput, predicate) {
  let lo = 10;
  let hi = Math.max(50_000, (Number(baseInput.cost) || 500) * 30);
  const hardCap = Math.max(5_000_000, (Number(baseInput.cost) || 500) * 1000);

  while (!predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: hi })) && hi < hardCap) {
    lo = hi;
    hi = Math.min(hardCap, hi * 2);
  }

  if (!predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: hi }))) {
    return null;
  }

  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const res = calculateUnitEconomicsWithoutSolver({ ...baseInput, price: mid });
    if (predicate(res)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const solved = Math.ceil(hi);
  return predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: solved })) ? solved : null;
}

export function getMaxAchievableMargin(baseInput) {
  const probePrice = Math.max(50_000_000, (Number(baseInput.cost) || 500) * 50_000);
  const asym = calculateUnitEconomicsWithoutSolver({ ...baseInput, price: probePrice });
  return Number(Math.min(99.9, asym.marginPct).toFixed(1));
}

export function solveMarginTarget(baseInput, targetMarginPct = 25) {
  const maxMarginPct = getMaxAchievableMargin(baseInput);
  if (targetMarginPct >= maxMarginPct - 0.05) {
    return { reachable: false, price: null, maxMarginPct, actualMarginPct: null };
  }
  const price = solvePriceForTarget(
    baseInput,
    (res) => res.marginPct >= targetMarginPct && res.netProfit > 0
  );
  if (price === null) {
    return { reachable: false, price: null, maxMarginPct, actualMarginPct: null };
  }
  const check = calculateUnitEconomicsWithoutSolver({ ...baseInput, price });
  if (check.marginPct < targetMarginPct - 0.05) {
    return { reachable: false, price: null, maxMarginPct, actualMarginPct: null };
  }
  return {
    reachable: true,
    price,
    maxMarginPct,
    actualMarginPct: Number(check.marginPct.toFixed(1)),
  };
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
  const sppPct = Math.max(0, Math.min(50, Number(input.sppPct) || 0));
  const buyerPriceWithSpp = Math.round(price * (1 - sppPct / 100));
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
  const { tax } = calcPerUnitTax(taxMode, price, preTaxProfit);

  const netProfit = preTaxProfit - tax;
  const marginPct = price > 0 ? (netProfit / price) * 100 : 0;
  return { netProfit, marginPct };
}

export function findPriceForMargin(baseInput, targetMarginPct = 25) {
  return solveMarginTarget(baseInput, targetMarginPct).price;
}

export function findPriceForProfit(baseInput, targetProfitRub = 400) {
  return solvePriceForTarget(baseInput, (res) => res.netProfit >= targetProfitRub);
}

/**
 * Сравнение налоговых режимов селлера на месячном/годовом обороте (правила ФНС 2026 г.):
 * - Освобождение от НДС на УСН — до 20 млн ₽/год
 * - Ставка НДС 5% на УСН — от 20 до 272,5 млн ₽/год
 * - Ставка НДС 7% на УСН — от 272,5 до 490,5 млн ₽/год (свыше 490,5 млн ₽ — ОСНО)
 * - Взносы ИП 2026: фикс. 57 390 ₽/год + 1% свыше 300 000 ₽ (не более 321 818 ₽/год);
 *   на УСН «Доходы» база 1% — доходы без НДС, на УСН «Доходы − Расходы» — доходы (без НДС) за вычетом расходов.
 */
export function compareTaxRegimes({ monthlyRevenue = 450000, monthlyCogs = 160000, monthlyMpFees = 155000 }) {
  const rev = Math.max(0, Number(monthlyRevenue) || 0);
  const cogs = Math.max(0, Number(monthlyCogs) || 0);
  const mp = Math.max(0, Number(monthlyMpFees) || 0);
  const preTax = rev - cogs - mp;
  const annualRev = rev * 12;

  const calc = (id, name, note, taxFn, { allowsResale = true, minAnnualRev = 0, maxAnnualRev = Infinity } = {}) => {
    const rawTax = Math.max(0, Math.round(taxFn()));
    const net = Math.round(preTax - rawTax);
    const effRate = rev > 0 ? Number(((rawTax / rev) * 100).toFixed(1)) : 0;
    const eligible = annualRev <= maxAnnualRev;
    const inBracket = annualRev > minAnnualRev && annualRev <= maxAnnualRev;
    return {
      id,
      name,
      note,
      tax: rawTax,
      netProfit: net,
      effRate,
      allowsResale,
      eligible,
      inBracket: minAnnualRev === 0 ? annualRev <= maxAnnualRev : inBracket,
      maxAnnualRev,
    };
  };

  return [
    calc(
      'usn6',
      'ИП · УСН «Доходы» 6% (без НДС)',
      'До 20 млн ₽/год в 2026 г. — без НДС; налог уменьшается на взносы ИП (57 390 ₽ + 1%, лимит 1% — 321 818 ₽/год)',
      () => {
        const ipContrib = calcIpMonthlyContributions2026(annualRev);
        return Math.max(0, rev * 0.06 - ipContrib) + ipContrib;
      },
      { allowsResale: true, minAnnualRev: 0, maxAnnualRev: 20_000_000 }
    ),
    calc(
      'usn15',
      'ИП · УСН «Доходы − Расходы» 15% (без НДС)',
      'До 20 млн ₽/год в 2026 г. — без НДС; взнос 1% считается с доходов минус расходы (минимум УСН — 1% с оборота)',
      () => {
        const ipContrib = calcIpMonthlyContributions2026(Math.max(0, preTax) * 12);
        const profitAfterContrib = Math.max(0, preTax - ipContrib);
        return Math.max(rev * 0.01, profitAfterContrib * 0.15) + ipContrib;
      },
      { allowsResale: true, minAnnualRev: 0, maxAnnualRev: 20_000_000 }
    ),
    calc(
      'usn6_nds5',
      'ИП · УСН 6% + НДС 5%',
      'При доходе от 20 до 272,5 млн ₽/год в 2026 г. (база УСН 6% считается за вычетом НДС 5%)',
      () => {
        const nds = (rev * 5) / 105;
        const base = rev - nds;
        const ipContrib = calcIpMonthlyContributions2026(base * 12);
        return nds + Math.max(0, base * 0.06 - ipContrib) + ipContrib;
      },
      { allowsResale: true, minAnnualRev: 20_000_000, maxAnnualRev: 272_500_000 }
    ),
    calc(
      'usn15_nds5',
      'ИП · УСН 15% + НДС 5%',
      'При доходе от 20 до 272,5 млн ₽/год в 2026 г. и подтверждённых расходах (база УСН и взноса 1% — без НДС)',
      () => {
        const nds = (rev * 5) / 105;
        const base = rev - nds;
        const preTaxExclNds = preTax - nds;
        const ipContrib = calcIpMonthlyContributions2026(Math.max(0, preTaxExclNds) * 12);
        const profitAfterContrib = Math.max(0, preTaxExclNds - ipContrib);
        return nds + Math.max(base * 0.01, profitAfterContrib * 0.15) + ipContrib;
      },
      { allowsResale: true, minAnnualRev: 20_000_000, maxAnnualRev: 272_500_000 }
    ),
    calc(
      'usn6_nds7',
      'ИП · УСН 6% + НДС 7%',
      'При доходе от 272,5 до 490,5 млн ₽/год в 2026 г. (база УСН 6% считается за вычетом НДС 7%)',
      () => {
        const nds = (rev * 7) / 107;
        const base = rev - nds;
        const ipContrib = calcIpMonthlyContributions2026(base * 12);
        return nds + Math.max(0, base * 0.06 - ipContrib) + ipContrib;
      },
      { allowsResale: true, minAnnualRev: 272_500_000, maxAnnualRev: 490_500_000 }
    ),
    calc(
      'usn15_nds7',
      'ИП · УСН 15% + НДС 7%',
      'При доходе от 272,5 до 490,5 млн ₽/год в 2026 г. и подтверждённых расходах (база УСН и взноса 1% — без НДС)',
      () => {
        const nds = (rev * 7) / 107;
        const base = rev - nds;
        const preTaxExclNds = preTax - nds;
        const ipContrib = calcIpMonthlyContributions2026(Math.max(0, preTaxExclNds) * 12);
        const profitAfterContrib = Math.max(0, preTaxExclNds - ipContrib);
        return nds + Math.max(base * 0.01, profitAfterContrib * 0.15) + ipContrib;
      },
      { allowsResale: true, minAnnualRev: 272_500_000, maxAnnualRev: 490_500_000 }
    ),
    calc(
      'npd4',
      'Самозанятый · НПД 4%',
      'Только товары собственного производства без маркировки ЧЗ! Лимит до 2,4 млн ₽/год',
      () => rev * 0.04,
      { allowsResale: false, minAnnualRev: 0, maxAnnualRev: 2_400_000 }
    ),
  ];
}
