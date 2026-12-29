/**
 * Математическое ядро расчёта юнит-экономики Wildberries и Ozon.
 * Работает одинаково в Node.js (при генерации SEO-примеров и тестах) и в браузере (ES module).
 */

export const WAREHOUSES = [
  { id: 'wb-fbw-170', mp: 'wb', kind: 'current', name: 'WB · Стандарт FBW по РФ (×1.70)', short: 'FBW 170% ×1.70', coef: 1.7, note: 'Единый актуальный коэффициент для новых обычных FBW-поставок' },
  { id: 'ozon-il-high', mp: 'ozon', kind: 'ozon-scenario', name: 'Ozon · Условный сценарий «дешевле базы» (×0.85)', short: 'Ozon сценарий ×0.85', coef: 0.85, note: 'Моделирование, не официальный тариф Ozon (+ до 25 ₽ до ПВЗ)' },
  { id: 'ozon-il-norm', mp: 'ozon', kind: 'ozon-scenario', name: 'Ozon · Условная база (×1.00)', short: 'Ozon база ×1.00', coef: 1.0, note: 'Базовая ставка без поправки на маршрут (+ до 25 ₽ до ПВЗ)' },
  { id: 'ozon-il-low', mp: 'ozon', kind: 'ozon-scenario', name: 'Ozon · Условный сценарий «дороже базы» (×1.35)', short: 'Ozon сценарий ×1.35', coef: 1.35, note: 'Моделирование, не официальный тариф Ozon (+ до 25 ₽ до ПВЗ)' },
  { id: 'ozon-il-min', mp: 'ozon', kind: 'ozon-scenario', name: 'Ozon · Условный сценарий «значительно дороже» (×1.65)', short: 'Ozon сценарий ×1.65', coef: 1.65, note: 'Моделирование, не официальный тариф Ozon (+ до 25 ₽ до ПВЗ)' },
  { id: 'wb-base', mp: 'wb', kind: 'scenario', name: 'WB · Базовый тариф 100% (×1.00)', short: 'Базовый ×1.00', coef: 1.0, note: 'Справочная база / пользовательский сценарий (не тариф новых FBW)' },
  { id: 'wb-koledino', mp: 'wb', kind: 'scenario', name: 'WB · Коледино, МО — сценарий (×1.85)', short: 'Коледино ×1.85', coef: 1.85, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-podolsk', mp: 'wb', kind: 'scenario', name: 'WB · Подольск, МО — сценарий (×1.65)', short: 'Подольск ×1.65', coef: 1.65, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-elektrostal', mp: 'wb', kind: 'scenario', name: 'WB · Электросталь, МО — сценарий (×1.55)', short: 'Электросталь ×1.55', coef: 1.55, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-kazan', mp: 'wb', kind: 'scenario', name: 'WB · Казань — сценарий (×1.40)', short: 'Казань ×1.40', coef: 1.4, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-spb', mp: 'wb', kind: 'scenario', name: 'WB · СПб Шушары — сценарий (×1.45)', short: 'СПб ×1.45', coef: 1.45, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-ekb', mp: 'wb', kind: 'scenario', name: 'WB · Екатеринбург — сценарий (×1.50)', short: 'Екатеринбург ×1.50', coef: 1.5, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-nsk', mp: 'wb', kind: 'scenario', name: 'WB · Новосибирск — сценарий (×1.55)', short: 'Новосибирск ×1.55', coef: 1.55, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-krasnodar', mp: 'wb', kind: 'scenario', name: 'WB · Краснодар — сценарий (×1.30)', short: 'Краснодар ×1.30', coef: 1.3, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-tula', mp: 'wb', kind: 'scenario', name: 'WB · Тула / Алексин — сценарий (×1.25)', short: 'Тула ×1.25', coef: 1.25, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
  { id: 'wb-nevinnomyssk', mp: 'wb', kind: 'scenario', name: 'WB · Невинномысск — сценарий (×1.10)', short: 'Невинномысск ×1.10', coef: 1.1, note: 'Исторический / пользовательский коэффициент (для старых фиксаций)' },
];

export const IP_FIXED_CONTRIB_2026 = 57_390; // Фиксированные взносы ИП «за себя» в 2026 г. (пп. 1 п. 1.2 ст. 430 НК РФ)
export const IP_EXTRA_1PCT_MAX_2026 = 321_818; // Максимум доп. взноса ИП 1% свыше 300 тыс. ₽ в 2026 г. (пп. 2 п. 1.2 ст. 430 НК РФ)
export const OZON_LAST_MILE_MAX_2026 = 25; // Доставка до места выдачи Ozon (FBO/FBS по РФ, п. 2.9 тарифов с 01.12.2026): не более 25 ₽
// Ozon отменил отдельную наценку за нелокальную продажу с 09.07.2026: логистика зависит от цены, объёма и маршрута.
// Коэффициенты ozon-il-* выше — условные сценарии моделирования (id сохранены для совместимости с localStorage).
export const OZON_TARIFFS_URL = 'https://seller-edu.ozon.ru/libra/commissions-tariffs/legal-information/full-actual-commissions'; // пп. 2.1.1 и 2.4.3
export const OZON_LOCALITY_URL = 'https://seller-edu.ozon.ru/analytics-and-metrics/graphs/planirovanie-postavok/lokalnost-prodaj/lokalnost-prodaj';
export const WB_DEFAULT_FBW_COEF_2026 = 1.7; // Стандартный коэффициент логистики FBW Wildberries (170%) по инструкции WB (декабрь 2026)
export const WB_SUB_LITER_TARIFFS_2026 = [
  { maxLiters: 0.2, price: 23 },
  { maxLiters: 0.4, price: 26 },
  { maxLiters: 0.6, price: 29 },
  { maxLiters: 0.8, price: 30 },
  { maxLiters: 1.0, price: 32 },
];

export function calcWbFbwBaseTariff(volumeLiters) {
  const vol = Math.max(0.001, Number(volumeLiters) || 0);
  if (vol <= 1) {
    const tier = WB_SUB_LITER_TARIFFS_2026.find((t) => vol <= t.maxLiters + 1e-9);
    return tier ? tier.price : 32;
  }
  // Свыше 1 л: 46 ₽ за первый литр + 14 ₽ за каждый доп. литр дробно (без округления вверх)
  return Number((46 + (vol - 1) * 14).toFixed(2));
}

export const TAX_YEAR_PRESETS = {
  2026: {
    year: 2026,
    deflator: 1.09,
    vatFreeLimit: 20_000_000, // ст. 145 НК РФ (налоговый доход без НДС)
    nds5Limit: 272_500_000, // 250 млн × 1,090 (п. 8 ст. 164 НК РФ, доход без НДС)
    usnMaxLimit: 490_500_000, // 450 млн × 1,090 (п. 4 ст. 346.13 НК РФ, доход без НДС)
    npdLimit: 2_400_000,
    ipFixedContrib: 57_390,
    ipExtraMaxContrib: 321_818,
  },
  2027: {
    year: 2027,
    deflator: 1.153, // Приказ Минэкономразвития России от 21.10.2026 № 732
    vatFreeLimit: 20_000_000, // ст. 145 НК РФ (сохранён на уровне 20 млн ₽ по 228-ФЗ)
    nds5Limit: 288_250_000, // 250 млн × 1,153 (доход без НДС)
    usnMaxLimit: 518_850_000, // 450 млн × 1,153 (доход без НДС)
    npdLimit: 2_400_000,
    ipFixedContrib: 61_154, // пп. 1 п. 1.2 ст. 430 НК РФ (2027 г.)
    ipExtraMaxContrib: 342_923, // пп. 2 п. 1.2 ст. 430 НК РФ (2027 г.)
  },
};

/** Налоговый год по умолчанию: текущий календарный год (или ближайший прошедший из доступных пресетов). */
export function getDefaultTaxYear(now = new Date()) {
  const years = Object.keys(TAX_YEAR_PRESETS).map(Number).sort((a, b) => a - b);
  const cur = now.getFullYear();
  const past = years.filter((y) => y <= cur);
  return past.length ? past[past.length - 1] : years[0];
}

export const RU_MONTHS_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
export const RU_MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/**
 * Когда при равномерных продажах теряется освобождение от НДС на УСН (п. 1 ст. 145 / п. 3 ст. 346.11 НК РФ):
 * если накопленный доход с начала года превысил порог, НДС исчисляется с 1-го числа следующего месяца.
 * Превышение в декабре → НДС с января следующего года (Разъяснение ФНС от 28.12.2026).
 * Пока действует освобождение, НДС не начисляется — в лимит идёт вся сумма продаж.
 */
export function getVatExemptionTransition({ monthlyRevenue, vatFreeLimit, prevYearIncome = null, taxYear }) {
  const rev = Math.max(0, Number(monthlyRevenue) || 0);
  const limit = Math.max(0, Number(vatFreeLimit) || 0);
  const year = Number(taxYear) || getDefaultTaxYear();
  const prev =
    prevYearIncome === null || prevYearIncome === undefined || String(prevYearIncome).trim() === ''
      ? null
      : Math.max(0, Number(prevYearIncome) || 0);
  if (prev !== null && prev > limit) return { status: 'vat_all_year', year };
  if (rev * 12 <= limit) return { status: 'exempt_all_year', year };
  const exceedMonth = Math.min(12, Math.floor(limit / rev) + 1); // первый месяц, когда накопленный доход > порога
  return {
    status: 'mid_year',
    year,
    exceedMonth,
    exemptMonths: exceedMonth,
    vatMonths: 12 - exceedMonth,
    vatFromMonth: exceedMonth === 12 ? 1 : exceedMonth + 1,
    vatFromYear: exceedMonth === 12 ? year + 1 : year,
    cumulativeAtExceed: Math.round(exceedMonth * rev),
  };
}

export function calcIpMonthlyContributions(
  annualContribBase,
  { fixedContrib = IP_FIXED_CONTRIB_2026, extraMaxContrib = IP_EXTRA_1PCT_MAX_2026 } = {}
) {
  const base = Math.max(0, Number(annualContribBase) || 0);
  const extraAnnual = Math.min(extraMaxContrib, Math.max(0, (base - 300_000) * 0.01));
  return (fixedContrib + extraAnnual) / 12;
}

export function calcIpMonthlyContributions2026(annualContribBase) {
  return calcIpMonthlyContributions(annualContribBase, {
    fixedContrib: IP_FIXED_CONTRIB_2026,
    extraMaxContrib: IP_EXTRA_1PCT_MAX_2026,
  });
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
  return Math.max(0.001, Number(vol.toFixed(3)));
}

export function estimateLogistics({
  marketplace = 'wb',
  scheme = 'fbo',
  volumeLiters = 1,
  price = 1500,
  warehouseCoef,
  smoothLastMileFloor = false,
}) {
  const vol = Math.max(0.001, Number(volumeLiters) || 0);
  const defaultCoef = marketplace === 'wb' && scheme === 'fbo' ? WB_DEFAULT_FBW_COEF_2026 : 1;
  const coef = Math.max(
    0.5,
    warehouseCoef === undefined || warehouseCoef === null || warehouseCoef === ''
      ? defaultCoef
      : Number(warehouseCoef) || defaultCoef
  );

  if (marketplace === 'ozon') {
    const extraLiters = Math.max(0, Math.ceil(vol) - 1);
    const base = scheme === 'fbs' ? 80 : 68;
    const perLiter = scheme === 'fbs' ? 16 : 15;
    const deliveryBase = Math.round((base + extraLiters * perLiter) * coef);
    // По актуальным тарифам Ozon (п. 2.9, с 01.12.2026) доставка до места выдачи по FBO/FBS внутри РФ
    // ограничена 25 ₽ (процентная «последняя миля» 5.5% / 20–500 ₽ отменена).
    const lastMile = OZON_LAST_MILE_MAX_2026;
    const returnCost = scheme === 'fbs' ? 70 : 60;
    const storagePerDay = Number((vol * 0.12).toFixed(2));
    return {
      delivery: deliveryBase + lastMile,
      deliveryBase,
      lastMile,
      returnCost,
      storagePerDay: scheme === 'fbs' ? 0 : storagePerDay,
    };
  }

  // Wildberries FBW (FBO): официальная инструкция WB (декабрь 2026)
  // До 1 л — ступенчатая сетка (23/26/29/30/32 ₽); свыше 1 л — 46 ₽ + 14 ₽ × (V − 1) без округления вверх;
  // прямая доставка = база × коэф. склада (по умолчанию 170% = ×1.70), обратная = базовая ставка (×1.00).
  if (scheme === 'fbo') {
    const deliveryBase = calcWbFbwBaseTariff(vol);
    const delivery = Number((deliveryBase * coef).toFixed(2));
    const returnCost = deliveryBase;
    const storagePerDay = Number((vol * 0.1 * coef).toFixed(2));
    return {
      delivery,
      deliveryBase,
      lastMile: 0,
      returnCost,
      storagePerDay,
    };
  }

  // Wildberries FBS (свой склад)
  const extraLiters = Math.max(0, Math.ceil(vol) - 1);
  const deliveryBase = 55 + extraLiters * 14;
  const delivery = Number((deliveryBase * coef).toFixed(2));
  const returnCost = 50;
  return {
    delivery,
    deliveryBase,
    lastMile: 0,
    returnCost,
    storagePerDay: 0,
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
  const defaultWarehouseCoef = marketplace === 'wb' && scheme === 'fbo' ? WB_DEFAULT_FBW_COEF_2026 : 1;
  const warehouseCoef = Math.max(
    0.5,
    input.warehouseCoef === undefined || input.warehouseCoef === null || input.warehouseCoef === ''
      ? defaultWarehouseCoef
      : Number(input.warehouseCoef) || defaultWarehouseCoef
  );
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
    deliveryBase: autoLog.deliveryBase,
    lastMile: autoLog.lastMile,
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
  const hardCap = Math.max(5_000_000, (Number(baseInput.cost) || 500) * 1000);
  if (!predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: hardCap }))) {
    return null;
  }

  // 1. Сначала находим строгую монотонную нижнюю границу цены (без ступенек Math.round последней мили Ozon),
  // чтобы гарантированно не пропустить минимальную целую цену ни на одном округлении.
  let lo = 1;
  let hi = Math.max(10_000, (Number(baseInput.cost) || 500) * 10);
  while (
    hi < hardCap &&
    !predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: hi }, true))
  ) {
    lo = hi;
    hi = Math.min(hardCap, hi * 2);
  }

  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const res = calculateUnitEconomicsWithoutSolver({ ...baseInput, price: mid }, true);
    if (predicate(res)) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  const startInt = Math.max(1, Math.floor(hi));

  // 2. Проверяем ближайшие целые цены от нижней границы вверх и возвращаем ПЕРВУЮ подходящую целую цену.
  const stepZoneEnd = Math.min(hardCap, startInt + 250);
  if (startInt <= stepZoneEnd) {
    for (let p = startInt; p <= stepZoneEnd; p++) {
      if (predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: p }, false))) {
        return p;
      }
    }
  }

  // 3. Выше — точный целочисленный бинарный поиск (функция строго монотонна).
  let intLo = Math.max(startInt, stepZoneEnd);
  let intHi = hardCap;
  if (!predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: intHi }, false))) {
    return null;
  }
  while (intLo < intHi) {
    const mid = Math.floor((intLo + intHi) / 2);
    if (predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: mid }, false))) {
      intHi = mid;
    } else {
      intLo = mid + 1;
    }
  }
  return predicate(calculateUnitEconomicsWithoutSolver({ ...baseInput, price: intLo }, false))
    ? intLo
    : null;
}

function getRawAsymptoticMargin(baseInput) {
  const probePrice = Math.max(1_000_000_000, (Number(baseInput.cost) || 500) * 1_000_000);
  return calculateUnitEconomicsWithoutSolver({ ...baseInput, price: probePrice }, false).marginPct;
}

export function getMaxAchievableMargin(baseInput) {
  const raw = getRawAsymptoticMargin(baseInput);
  return Number(Math.min(99.9, raw).toFixed(1));
}

export function solveMarginTarget(baseInput, targetMarginPct = 25) {
  const rawMax = getRawAsymptoticMargin(baseInput);
  const maxMarginPct = Number(Math.min(99.9, rawMax).toFixed(1));
  if (targetMarginPct >= rawMax - 1e-6) {
    return { reachable: false, price: null, maxMarginPct, actualMarginPct: null };
  }
  const price = solvePriceForTarget(
    baseInput,
    (res) => res.marginPct >= targetMarginPct && res.netProfit > 0
  );
  if (price === null) {
    return { reachable: false, price: null, maxMarginPct, actualMarginPct: null };
  }
  const check = calculateUnitEconomicsWithoutSolver({ ...baseInput, price }, false);
  if (check.marginPct < targetMarginPct - 1e-6) {
    return { reachable: false, price: null, maxMarginPct, actualMarginPct: null };
  }
  return {
    reachable: true,
    price,
    maxMarginPct,
    actualMarginPct: Number(check.marginPct.toFixed(1)),
  };
}

function calculateUnitEconomicsWithoutSolver(input, smoothLastMileFloor = false) {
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
  const defaultWarehouseCoef = marketplace === 'wb' && scheme === 'fbo' ? WB_DEFAULT_FBW_COEF_2026 : 1;
  const warehouseCoef = Math.max(
    0.5,
    input.warehouseCoef === undefined || input.warehouseCoef === null || input.warehouseCoef === ''
      ? defaultWarehouseCoef
      : Number(input.warehouseCoef) || defaultWarehouseCoef
  );
  const sppPct = Math.max(0, Math.min(50, Number(input.sppPct) || 0));
  const buyerPriceWithSpp = Math.round(price * (1 - sppPct / 100));
  const taxMode = input.taxMode || 'usn6';

  const volumeLiters = calcVolumeLiters(input.l ?? 20, input.w ?? 15, input.h ?? 8);
  const autoLog = estimateLogistics({
    marketplace,
    scheme,
    volumeLiters,
    price,
    warehouseCoef,
    smoothLastMileFloor,
  });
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
 * Сравнение налоговых режимов селлера на месячном/годовом обороте (правила ФНС 2026–2027 гг.):
 * - С лимитами УСН (20 млн / 272,5 млн / 490,5 млн ₽ в 2026 г.; 20 млн / 288,25 млн / 518,85 млн ₽ в 2027 г.)
 *   по п. 1 ст. 346.15 и п. 1 ст. 248 НК РФ сравнивается НАЛОГОВЫЙ ДОХОД БЕЗ НДС (а также доход прошлого года без НДС).
 * - Взносы ИП: в 2026 г. фикс. 57 390 ₽ + 1% (макс. 321 818 ₽); в 2027 г. фикс. 61 154 ₽ + 1% (макс. 342 923 ₽).
 */
export function compareTaxRegimes({
  monthlyRevenue = 450000,
  monthlyCogs = 160000,
  monthlyMpFees = 155000,
  taxYear = 2026,
  prevYearIncome = null,
  customLimits = null,
} = {}) {
  const preset = TAX_YEAR_PRESETS[Number(taxYear)] || TAX_YEAR_PRESETS[2026];
  const limits = {
    ...preset,
    ...(customLimits || {}),
  };

  const rev = Math.max(0, Number(monthlyRevenue) || 0);
  const cogs = Math.max(0, Number(monthlyCogs) || 0);
  const mp = Math.max(0, Number(monthlyMpFees) || 0);
  const preTax = rev - cogs - mp;
  const annualGrossSales = rev * 12;

  const hasPrevYear =
    prevYearIncome !== null && prevYearIncome !== undefined && String(prevYearIncome).trim() !== '';
  const prevExVat = hasPrevYear ? Math.max(0, Number(prevYearIncome) || 0) : null;

  const contribOpts = {
    fixedContrib: Math.max(0, Number(limits.ipFixedContrib ?? preset.ipFixedContrib)),
    extraMaxContrib: Math.max(0, Number(limits.ipExtraMaxContrib ?? preset.ipExtraMaxContrib)),
  };

  const vatFreeMln = (limits.vatFreeLimit / 1_000_000).toLocaleString('ru-RU');
  const nds5Mln = (limits.nds5Limit / 1_000_000).toLocaleString('ru-RU');
  const usnMaxMln = (limits.usnMaxLimit / 1_000_000).toLocaleString('ru-RU');
  const fixedStr = Math.round(contribOpts.fixedContrib).toLocaleString('ru-RU');
  const extraMaxStr = Math.round(contribOpts.extraMaxContrib).toLocaleString('ru-RU');

  // Проверяем доступность каждого диапазона УСН по налоговому доходу БЕЗ НДС (текущего и прошлого года)
  const exVatAnnual5 = (rev - (rev * 5) / 105) * 12;
  const exVatAnnual7 = (rev - (rev * 7) / 107) * 12;

  const eligibleVatFree =
    annualGrossSales <= limits.vatFreeLimit && (prevExVat === null || prevExVat <= limits.vatFreeLimit);
  const eligibleNds5 =
    exVatAnnual5 <= limits.nds5Limit && (prevExVat === null || prevExVat <= limits.nds5Limit);
  const eligibleNds7 =
    exVatAnnual7 <= limits.usnMaxLimit && (prevExVat === null || prevExVat <= limits.usnMaxLimit);

  const activeTier = eligibleVatFree ? 'vat_free' : eligibleNds5 ? 'nds5' : eligibleNds7 ? 'nds7' : 'osno';

  const makeReason = (currExVat, limitVal, limitLabel) => {
    if (prevExVat !== null && prevExVat > limitVal) {
      return `доход прошлого года без НДС превысил ${limitLabel} млн ₽`;
    }
    if (currExVat > limitVal) {
      return `доход без НДС превысил ${limitLabel} млн ₽/год`;
    }
    return '';
  };

  const buildRow = ({
    id,
    name,
    note,
    taxFn,
    ndsRate = 0,
    tier,
    maxAnnualRev,
    limitLabel,
    allowsResale = true,
  }) => {
    const ndsMonthly = ndsRate > 0 ? (rev * ndsRate) / (100 + ndsRate) : 0;
    const taxIncomeAnnual = Math.round((rev - ndsMonthly) * 12);
    const rawTax = Math.max(0, Math.round(taxFn(ndsMonthly)));
    const net = Math.round(preTax - rawTax);
    const effRate = rev > 0 ? Number(((rawTax / rev) * 100).toFixed(1)) : 0;
    const eligible =
      tier === 'npd'
        ? annualGrossSales <= maxAnnualRev
        : tier === 'vat_free'
        ? eligibleVatFree
        : tier === 'nds5'
        ? eligibleNds5
        : eligibleNds7;
    const inBracket = allowsResale && tier === activeTier;
    const ineligibleReason = !eligible
      ? tier === 'npd'
        ? 'превышен лимит 2,4 млн ₽/год'
        : makeReason((rev - ndsMonthly) * 12, maxAnnualRev, limitLabel)
      : '';

    return {
      id,
      name,
      note,
      tax: rawTax,
      netProfit: net,
      effRate,
      allowsResale,
      eligible,
      inBracket,
      maxAnnualRev,
      ndsRate,
      taxIncomeAnnual,
      ndsAnnual: Math.round(ndsMonthly * 12),
      ineligibleReason,
      taxYear: limits.year,
      usnMaxLimit: limits.usnMaxLimit,
    };
  };

  return [
    buildRow({
      id: 'usn6',
      name: 'ИП · УСН «Доходы» 6% (без НДС)',
      note: `До ${vatFreeMln} млн ₽/год в ${limits.year} г. — без НДС; вычет взносов ИП (${fixedStr} ₽ + 1%, лимит 1% — ${extraMaxStr} ₽/год)`,
      tier: 'vat_free',
      maxAnnualRev: limits.vatFreeLimit,
      limitLabel: vatFreeMln,
      taxFn: () => {
        const ipContrib = calcIpMonthlyContributions(annualGrossSales, contribOpts);
        return Math.max(0, rev * 0.06 - ipContrib) + ipContrib;
      },
    }),
    buildRow({
      id: 'usn15',
      name: 'ИП · УСН «Доходы − Расходы» 15% (без НДС)',
      note: `До ${vatFreeMln} млн ₽/год в ${limits.year} г. — без НДС; взнос 1% считается с доходов минус расходы (мин. УСН — 1%)`,
      tier: 'vat_free',
      maxAnnualRev: limits.vatFreeLimit,
      limitLabel: vatFreeMln,
      taxFn: () => {
        const ipContrib = calcIpMonthlyContributions(Math.max(0, preTax) * 12, contribOpts);
        const profitAfterContrib = Math.max(0, preTax - ipContrib);
        return Math.max(rev * 0.01, profitAfterContrib * 0.15) + ipContrib;
      },
    }),
    buildRow({
      id: 'usn6_nds5',
      name: 'ИП · УСН 6% + НДС 5%',
      note: `Доход без НДС от ${vatFreeMln} до ${nds5Mln} млн ₽/год в ${limits.year} г. (база УСН 6% — за вычетом НДС 5%)`,
      ndsRate: 5,
      tier: 'nds5',
      maxAnnualRev: limits.nds5Limit,
      limitLabel: nds5Mln,
      taxFn: (nds) => {
        const base = rev - nds;
        const ipContrib = calcIpMonthlyContributions(base * 12, contribOpts);
        return nds + Math.max(0, base * 0.06 - ipContrib) + ipContrib;
      },
    }),
    buildRow({
      id: 'usn15_nds5',
      name: 'ИП · УСН 15% + НДС 5%',
      note: `Доход без НДС от ${vatFreeMln} до ${nds5Mln} млн ₽/год в ${limits.year} г. (база УСН и взноса 1% — без НДС)`,
      ndsRate: 5,
      tier: 'nds5',
      maxAnnualRev: limits.nds5Limit,
      limitLabel: nds5Mln,
      taxFn: (nds) => {
        const base = rev - nds;
        const preTaxExclNds = preTax - nds;
        const ipContrib = calcIpMonthlyContributions(Math.max(0, preTaxExclNds) * 12, contribOpts);
        const profitAfterContrib = Math.max(0, preTaxExclNds - ipContrib);
        return nds + Math.max(base * 0.01, profitAfterContrib * 0.15) + ipContrib;
      },
    }),
    buildRow({
      id: 'usn6_nds7',
      name: 'ИП · УСН 6% + НДС 7%',
      note: `Доход без НДС от ${nds5Mln} до ${usnMaxMln} млн ₽/год в ${limits.year} г. (база УСН 6% — за вычетом НДС 7%)`,
      ndsRate: 7,
      tier: 'nds7',
      maxAnnualRev: limits.usnMaxLimit,
      limitLabel: usnMaxMln,
      taxFn: (nds) => {
        const base = rev - nds;
        const ipContrib = calcIpMonthlyContributions(base * 12, contribOpts);
        return nds + Math.max(0, base * 0.06 - ipContrib) + ipContrib;
      },
    }),
    buildRow({
      id: 'usn15_nds7',
      name: 'ИП · УСН 15% + НДС 7%',
      note: `Доход без НДС от ${nds5Mln} до ${usnMaxMln} млн ₽/год в ${limits.year} г. (база УСН и взноса 1% — без НДС)`,
      ndsRate: 7,
      tier: 'nds7',
      maxAnnualRev: limits.usnMaxLimit,
      limitLabel: usnMaxMln,
      taxFn: (nds) => {
        const base = rev - nds;
        const preTaxExclNds = preTax - nds;
        const ipContrib = calcIpMonthlyContributions(Math.max(0, preTaxExclNds) * 12, contribOpts);
        const profitAfterContrib = Math.max(0, preTaxExclNds - ipContrib);
        return nds + Math.max(base * 0.01, profitAfterContrib * 0.15) + ipContrib;
      },
    }),
    buildRow({
      id: 'npd4',
      name: 'Самозанятый · НПД 4%',
      note: 'Только товары собственного производства без маркировки ЧЗ! Лимит до 2,4 млн ₽/год',
      tier: 'npd',
      maxAnnualRev: limits.npdLimit,
      limitLabel: '2,4',
      allowsResale: false,
      taxFn: () => rev * 0.04,
    }),
  ];
}
