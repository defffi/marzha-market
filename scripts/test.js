#!/usr/bin/env node
/**
 * Проверка расчётов юнит-экономики (calc-engine.js) и собранной статики dist/.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import {
  calculateUnitEconomics,
  estimateLogistics,
  findPriceForMargin,
  solveMarginTarget,
  calcVolumeLiters,
  WAREHOUSES,
  compareTaxRegimes,
  calcIpMonthlyContributions2026,
  IP_FIXED_CONTRIB_2026,
  IP_EXTRA_1PCT_MAX_2026,
  OZON_LAST_MILE_MAX_2026,
  WB_DEFAULT_FBW_COEF_2026,
  calcWbFbwBaseTariff,
  getVatExemptionTransition,
  getDefaultTaxYear,
} from '../src/lib/calc-engine.js';
import { CATEGORIES } from '../src/data/categories.js';
import { fmtRub } from '../src/views/templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

// 1. Проверка математики
assert.equal(calcVolumeLiters(20, 15, 10), 3);

// Одежда на WB с низким выкупом (38%): покатушки должны заметно увеличивать логистику
const wbClothes = calculateUnitEconomics({
  marketplace: 'wb',
  scheme: 'fbo',
  price: 2490,
  cost: 680,
  pack: 75,
  commissionPct: 24.5,
  buyoutPct: 38,
  l: 32,
  w: 24,
  h: 4,
  drrPct: 12,
  taxMode: 'usn6',
});
assert.ok(wbClothes.effectiveLogistics > wbClothes.deliveryToClient * 2, 'Low buyout must multiply effective logistics');
assert.ok(wbClothes.breakEvenPrice > 1000 && wbClothes.breakEvenPrice < 2490, 'Break-even should be realistic');

// Обратный подбор цены под маржу 25%
const price25 = findPriceForMargin({
  marketplace: 'ozon',
  scheme: 'fbo',
  cost: 500,
  pack: 70,
  commissionPct: 17,
  buyoutPct: 85,
  l: 22,
  w: 15,
  h: 8,
  drrPct: 10,
  taxMode: 'usn6',
}, 25);
const check25 = calculateUnitEconomics({
  marketplace: 'ozon',
  scheme: 'fbo',
  price: price25,
  cost: 500,
  pack: 70,
  commissionPct: 17,
  buyoutPct: 85,
  l: 22,
  w: 15,
  h: 8,
  drrPct: 10,
  taxMode: 'usn6',
});
assert.ok(check25.marginPct >= 24.8 && check25.marginPct <= 26, `Expected ~25% margin, got ${check25.marginPct}`);

// Проверка складов, СПП и сравнения налогов
assert.ok(WAREHOUSES.length >= 12, 'Expected warehouse presets');
const withSpp = calculateUnitEconomics({ ...wbClothes, price: 2000, sppPct: 20 });
assert.equal(withSpp.buyerPriceWithSpp, 1600);
const taxCmp = compareTaxRegimes({ monthlyRevenue: 500000, monthlyCogs: 200000, monthlyMpFees: 170000 });
assert.equal(taxCmp.length, 7);

// Регрессия #2: недостижимая маржа (70% при удержаниях ~46%) должна возвращать null / reachable=false, а НЕ 50 000 ₽
const unreachable70 = solveMarginTarget({
  marketplace: 'wb',
  scheme: 'fbo',
  cost: 500,
  pack: 70,
  commissionPct: 24.5,
  buyoutPct: 85,
  drrPct: 14,
  taxMode: 'usn6',
}, 70);
assert.equal(unreachable70.reachable, false, '70% margin must be marked unreachable');
assert.equal(unreachable70.price, null, 'Unreachable target must return null price');
assert.ok(unreachable70.maxMarginPct > 50 && unreachable70.maxMarginPct < 56, `Unexpected maxMarginPct: ${unreachable70.maxMarginPct}`);
assert.equal(findPriceForMargin({ marketplace: 'wb', cost: 500, pack: 70, commissionPct: 24.5, drrPct: 14, taxMode: 'usn6' }, 70), null);

// Недостижимая точка безубыточности (процентные расходы > 100%)
const impossibleBe = calculateUnitEconomics({
  marketplace: 'wb',
  price: 1500,
  cost: 400,
  commissionPct: 30,
  drrPct: 70,
  taxMode: 'usn6',
});
assert.equal(impossibleBe.breakEvenPrice, null, 'Impossible break-even must return null');

// Дорогой товар (цена > 50 000 ₽) должен корректно масштабироваться выше старого потолка 50 000 ₽
const highTicketPrice = findPriceForMargin({
  marketplace: 'wb',
  scheme: 'fbo',
  cost: 28000,
  pack: 500,
  commissionPct: 20,
  buyoutPct: 85,
  drrPct: 10,
  taxMode: 'usn6',
}, 25);
assert.ok(highTicketPrice !== null && highTicketPrice > 65000, `Expected high-ticket price > 65000, got ${highTicketPrice}`);

// Регрессия #3: порог освобождения от НДС на УСН в 2026 году — 20 млн ₽/год (а не 60 млн ₽)
const under20m = compareTaxRegimes({ monthlyRevenue: 1_500_000, monthlyCogs: 600_000, monthlyMpFees: 500_000 }); // 18 млн/год
assert.equal(under20m.find((t) => t.id === 'usn6').eligible, true);
const over20m = compareTaxRegimes({ monthlyRevenue: 2_000_000, monthlyCogs: 800_000, monthlyMpFees: 700_000 }); // 24 млн/год
assert.equal(over20m.find((t) => t.id === 'usn6').eligible, false, '24M/yr must exceed 2026 20M VAT-free USN limit');
assert.equal(over20m.find((t) => t.id === 'usn15').eligible, false, '24M/yr must exceed 2026 20M VAT-free USN15 limit');
assert.equal(over20m.find((t) => t.id === 'usn6_nds5').eligible, true, '24M/yr must be eligible for USN + 5% VAT');
assert.equal(over20m.find((t) => t.id === 'usn6_nds5').inBracket, true, '24M/yr active bracket must be 5% VAT');

// Регрессия #4: УСН 6% + НДС 5% и 7% — база УСН считается БЕЗ суммы предъявленного НДС (п. 1 ст. 346.15 НК РФ)
const nds5Unit = calculateUnitEconomics({
  marketplace: 'wb',
  price: 1050,
  cost: 300,
  pack: 50,
  commissionPct: 20,
  drrPct: 0,
  taxMode: 'usn6_nds5',
});
assert.equal(Math.round(nds5Unit.tax), 110, `Expected 110 ₽ tax on 1050 ₽ (50 VAT + 60 USN), got ${nds5Unit.tax}`);

const nds7Unit = calculateUnitEconomics({
  marketplace: 'wb',
  price: 1070,
  cost: 300,
  pack: 50,
  commissionPct: 20,
  drrPct: 0,
  taxMode: 'usn6_nds7',
});
assert.equal(Math.round(nds7Unit.tax), 130, `Expected 130 ₽ tax on 1070 ₽ (70 VAT + 60 USN), got ${nds7Unit.tax}`);

// Регрессия #5: При выручке 300 млн ₽/год (25 млн/мес) лимит НДС 5% (272,5 млн) превышен → предлагается режим с НДС 7% (до 490,5 млн)
const at300m = compareTaxRegimes({ monthlyRevenue: 25_000_000, monthlyCogs: 10_000_000, monthlyMpFees: 9_000_000 });
assert.equal(at300m.find((t) => t.id === 'usn6_nds5').eligible, false, '300M/yr exceeds 272.5M 5% VAT limit');
assert.equal(at300m.find((t) => t.id === 'usn15_nds5').eligible, false, '300M/yr exceeds 272.5M 5% VAT limit');
assert.equal(at300m.find((t) => t.id === 'usn6_nds7').eligible, true, '300M/yr must be eligible for USN 6% + 7% VAT');
assert.equal(at300m.find((t) => t.id === 'usn6_nds7').inBracket, true, '300M/yr active bracket must be 7% VAT');
assert.equal(at300m.find((t) => t.id === 'usn15_nds7').eligible, true, '300M/yr must be eligible for USN 15% + 7% VAT');
assert.equal(at300m.find((t) => t.id === 'usn15_nds7').inBracket, true, '300M/yr active bracket must be 7% VAT');

// Свыше 490,5 млн ₽/год (например, 600 млн ₽/год) — лимит УСН полностью превышен
const at600m = compareTaxRegimes({ monthlyRevenue: 50_000_000, monthlyCogs: 20_000_000, monthlyMpFees: 18_000_000 });
assert.ok(at600m.every((t) => !t.eligible), '600M/yr exceeds 490.5M USN ceiling');

// Регрессия #6: Страховые взносы ИП 1% — лимит 321 818 ₽ в 2026 г. + база «доходы минус расходы» на УСН 15%
assert.equal(
  Math.round(calcIpMonthlyContributions2026(100_000_000) * 12),
  IP_FIXED_CONTRIB_2026 + IP_EXTRA_1PCT_MAX_2026,
  'IP 1% contributions must be capped at 321 818 ₽/yr in 2026'
);
// На УСН 15% при выручке 1 млн/мес (12 млн/год) и расходах 950 тыс./мес (чистый доход 50 тыс./мес = 600 тыс./год):
// Доп. взнос 1% = (600_000 - 300_000) * 0.01 = 3_000 ₽/год (250 ₽/мес), итого взносы = (57_390 + 3_000)/12 = 5_032.5 ₽/мес.
// Минимальный налог УСН 1% с оборота = 10_000 ₽/мес (> 15% от (50_000 - 5_032.5) = 6_745.125 ₽).
// Итого налог + взносы = Math.round(10_000 + 5_032.5) = 15_033 ₽/мес (а НЕ ~24 533 ₽/мес при ошибочном расчёте 1% с выручки!).
const highExpUsn15 = compareTaxRegimes({ monthlyRevenue: 1_000_000, monthlyCogs: 500_000, monthlyMpFees: 450_000 }).find(
  (t) => t.id === 'usn15'
);
assert.equal(highExpUsn15.tax, 15033, `Expected USN15 tax+contrib 15033 ₽/mo with net-income 1% base, got ${highExpUsn15.tax}`);

// Регрессия #7: Подбор цены с ДРР 0% должен давать более низкую цену, чем с ДРР 10%
const pfDrr0 = solveMarginTarget({ marketplace: 'wb', cost: 500, pack: 70, commissionPct: 20, buyoutPct: 85, drrPct: 0, taxMode: 'usn6' }, 25);
const pfDrr10 = solveMarginTarget({ marketplace: 'wb', cost: 500, pack: 70, commissionPct: 20, buyoutPct: 85, drrPct: 10, taxMode: 'usn6' }, 25);
assert.ok(pfDrr0.reachable && pfDrr10.reachable && pfDrr0.price < pfDrr10.price);

// Регрессия #8b: Wildberries FBW (FBO) по официальной инструкции WB от 15.12.2026
// 1) Товар 20×15×6 см = 1,8 л: база 46 + 0,8×14 = 57,20 ₽; при ×1.70 (стандарт FBW) прямая = 97,24 ₽, обратная = 57,20 ₽
assert.equal(WB_DEFAULT_FBW_COEF_2026, 1.7);
assert.equal(calcVolumeLiters(20, 15, 6), 1.8);
assert.equal(calcWbFbwBaseTariff(1.8), 57.2);
const wb18Default = estimateLogistics({ marketplace: 'wb', scheme: 'fbo', volumeLiters: 1.8 });
assert.equal(wb18Default.delivery, 97.24, `WB FBW 1.8L at default 170% must be 97.24 ₽, got ${wb18Default.delivery}`);
assert.equal(wb18Default.returnCost, 57.2, `WB FBW 1.8L return must be 57.20 ₽, got ${wb18Default.returnCost}`);
const wb18Base100 = estimateLogistics({ marketplace: 'wb', scheme: 'fbo', volumeLiters: 1.8, warehouseCoef: 1.0 });
assert.equal(wb18Base100.delivery, 57.2);
assert.equal(wb18Base100.returnCost, 57.2);

// 2) Тарифная сетка WB FBW для товаров до 1 л: 0.2→23, 0.4→26, 0.6→29, 0.8→30, 1.0→32 ₽
assert.equal(calcWbFbwBaseTariff(0.15), 23);
assert.equal(calcWbFbwBaseTariff(0.35), 26);
assert.equal(calcWbFbwBaseTariff(0.55), 29);
assert.equal(calcWbFbwBaseTariff(0.75), 30);
assert.equal(calcWbFbwBaseTariff(1.0), 32);
const wb055 = estimateLogistics({ marketplace: 'wb', scheme: 'fbo', volumeLiters: 0.55 });
assert.equal(wb055.delivery, 49.3, `WB FBW 0.55L at default 170% must be 49.30 ₽, got ${wb055.delivery}`);
assert.equal(wb055.returnCost, 29, `WB FBW 0.55L return must be 29 ₽, got ${wb055.returnCost}`);

// 3) Ручные тарифы для ранее зафиксированных поставок сохраняются и полностью переопределяют авторасчёт
const wbManual = calculateUnitEconomics({
  marketplace: 'wb',
  scheme: 'fbo',
  price: 1500,
  cost: 400,
  pack: 50,
  l: 20,
  w: 15,
  h: 6,
  commissionPct: 20,
  buyoutPct: 80,
  customDelivery: 60,
  customReturn: 50,
});
assert.equal(wbManual.deliveryToClient, 60);
assert.equal(wbManual.returnDelivery, 50);

// Регрессия #8: Ozon доставка до места выдачи (п. 2.9 тарифов с 01.12.2026) ограничена 25 ₽ (FBO и FBS по РФ)
assert.equal(OZON_LAST_MILE_MAX_2026, 25);
for (const scheme of ['fbo', 'fbs']) {
  for (const price of [200, 1593, 5000, 20000]) {
    const log = estimateLogistics({ marketplace: 'ozon', scheme, volumeLiters: 2.5, price, warehouseCoef: 1 });
    assert.equal(log.lastMile, 25, `Ozon ${scheme} at price=${price} must cap lastMile at 25 ₽, got ${log.lastMile}`);
    assert.equal(log.delivery, log.deliveryBase + 25);
  }
}

// Ozon Бытовая химия FBO УСН 15% цель 25%: с актуальным лимитом доставки до места выдачи 25 ₽ (вместо старых 5.5%) цель достижима по более низкой минимальной цене
const bytHimiya = CATEGORIES.find((c) => c.slug === 'bytovaya-himiya-stirka');
const ozonHimiyaBase = {
  marketplace: 'ozon',
  scheme: 'fbo',
  cost: bytHimiya.defaults.cost,
  pack: bytHimiya.defaults.pack,
  buyoutPct: bytHimiya.buyoutPct,
  drrPct: bytHimiya.defaults.drr,
  storageDays: bytHimiya.defaults.days,
  commissionPct: bytHimiya.ozonCommFbo,
  l: bytHimiya.defaults.l,
  w: bytHimiya.defaults.w,
  h: bytHimiya.defaults.h,
  taxMode: 'usn15',
};
const ozonHimiya25 = solveMarginTarget(ozonHimiyaBase, 25);
assert.equal(ozonHimiya25.reachable, true, 'Ozon bytovaya-himiya USN15 25% target must be reachable');
assert.ok(ozonHimiya25.price < 1593, `With 25 ₽ last mile cap, minimal price must drop below old 1593 ₽, got ${ozonHimiya25.price}`);
assert.ok(calculateUnitEconomics({ ...ozonHimiyaBase, price: ozonHimiya25.price }).marginPct >= 25);
assert.ok(calculateUnitEconomics({ ...ozonHimiyaBase, price: ozonHimiya25.price - 1 }).marginPct < 25);

// Полный стресс-тест 8 100 сценариев подбора цены (50 категорий × 2 МП × 9 налоговых режимов × 9 целей маржи)
{
  const taxModes = ['usn6', 'usn6_nds5', 'usn6_nds7', 'usn15', 'usn15_nds5', 'usn15_nds7', 'npd4', 'npd6', 'none'];
  const targetMargins = [5, 10, 15, 20, 25, 30, 40, 50, 70];
  let checkedScenarios = 0;

  for (const cat of CATEGORIES) {
    for (const mp of ['wb', 'ozon']) {
      for (const scheme of ['fbo', 'fbs']) {
        for (const taxMode of taxModes) {
          const baseInput = {
            marketplace: mp,
            scheme,
            cost: cat.defaults.cost,
            pack: cat.defaults.pack,
            buyoutPct: cat.buyoutPct,
            drrPct: cat.defaults.drr,
            storageDays: cat.defaults.days,
            commissionPct:
              mp === 'ozon'
                ? scheme === 'fbs'
                  ? cat.ozonCommFbs
                  : cat.ozonCommFbo
                : scheme === 'fbs'
                ? cat.wbCommFbs
                : cat.wbCommFbo,
            l: cat.defaults.l,
            w: cat.defaults.w,
            h: cat.defaults.h,
            taxMode,
          };
          const hardCap = Math.max(5_000_000, (Number(baseInput.cost) || 500) * 1000);
          for (const tm of targetMargins) {
            const solved = solveMarginTarget(baseInput, tm);
            checkedScenarios += 1;
            if (solved.reachable) {
              assert.ok(Number.isInteger(solved.price) && solved.price >= 1);
              const atPrice = calculateUnitEconomics({ ...baseInput, price: solved.price });
              assert.ok(
                atPrice.marginPct >= tm - 1e-6 && atPrice.netProfit > 0,
                `Scenario ${cat.slug}/${mp}/${scheme}/${taxMode}/target=${tm}% failed at solved price=${solved.price}: got margin ${atPrice.marginPct}%`
              );
              if (solved.price > 1) {
                const below = calculateUnitEconomics({ ...baseInput, price: solved.price - 1 });
                assert.ok(
                  below.marginPct < tm || below.netProfit <= 0,
                  `Solved price ${solved.price} is not minimal for ${cat.slug}/${mp}/${scheme}/${taxMode}/target=${tm}%`
                );
              }
            } else {
              const atCap = calculateUnitEconomics({ ...baseInput, price: hardCap });
              assert.ok(
                atCap.marginPct < tm || atCap.netProfit <= 0,
                `False unreachable on ${cat.slug}/${mp}/${scheme}/${taxMode}/target=${tm}% (at hardCap margin=${atCap.marginPct}%)`
              );
            }
          }
        }
      }
    }
  }
  console.log(`✓ Price solver exhaustive stress test (${checkedScenarios} scenarios, 0 false negatives, exact min integer): OK`);
}

// Регрессия #9: При продажах 500 млн ₽/год с НДС 7% налоговый доход без НДС = 467,29 млн ₽ (<= 490,5 млн ₽) → УСН + НДС 7% доступна (НЕ ОСНО!)
{
  const at500mGross = compareTaxRegimes({
    monthlyRevenue: 500_000_000 / 12,
    monthlyCogs: 200_000_000 / 12,
    monthlyMpFees: 170_000_000 / 12,
    taxYear: 2026,
  });
  const nds7_6 = at500mGross.find((t) => t.id === 'usn6_nds7');
  const nds7_15 = at500mGross.find((t) => t.id === 'usn15_nds7');
  assert.equal(nds7_6.taxIncomeAnnual, 467289720, `Expected ex-VAT income 467 289 720 ₽, got ${nds7_6.taxIncomeAnnual}`);
  assert.equal(nds7_6.eligible, true, '500M gross with 7% VAT (=467.29M ex-VAT) must stay eligible for USN in 2026');
  assert.equal(nds7_6.inBracket, true);
  assert.equal(nds7_15.eligible, true);
  assert.equal(nds7_15.inBracket, true);

  // Доход прошлого года без НДС > 20 млн ₽ (например 25 млн ₽) лишает освобождения от НДС даже при текущих продажах 12 млн ₽/год
  const withPrev25m = compareTaxRegimes({
    monthlyRevenue: 1_000_000,
    monthlyCogs: 400_000,
    monthlyMpFees: 350_000,
    taxYear: 2026,
    prevYearIncome: 25_000_000,
  });
  assert.equal(withPrev25m.find((t) => t.id === 'usn6').eligible, false);
  assert.equal(withPrev25m.find((t) => t.id === 'usn6_nds5').inBracket, true);

  // 2027 год (дефлятор 1,153 -> лимит УСН 518,85 млн ₽ без НДС): при продажах 530 млн ₽ с НДС 7% (доход без НДС 495,33 млн ₽)
  // в 2026 году лимит 490,5 млн превышен, а в 2027 году (лимит 518,85 млн) — УСН + НДС 7% доступна!
  const at530m_2026 = compareTaxRegimes({ monthlyRevenue: 530_000_000 / 12, taxYear: 2026 });
  const at530m_2027 = compareTaxRegimes({ monthlyRevenue: 530_000_000 / 12, taxYear: 2027 });
  assert.equal(at530m_2026.find((t) => t.id === 'usn6_nds7').eligible, false);
  assert.equal(at530m_2027.find((t) => t.id === 'usn6_nds7').eligible, true);
}

// Регрессия #10: превышение порога освобождения от НДС в течение года — НДС с 1-го числа следующего месяца
{
  // 1 750 000 ₽/мес (21 млн/год), доход прошлого года 0: 20 млн превышены только в декабре → НДС с 01.01.2028
  const dec = getVatExemptionTransition({ monthlyRevenue: 1_750_000, vatFreeLimit: 20_000_000, prevYearIncome: 0, taxYear: 2027 });
  assert.equal(dec.status, 'mid_year');
  assert.equal(dec.exceedMonth, 12);
  assert.equal(dec.vatMonths, 0);
  assert.equal(dec.vatFromMonth, 1);
  assert.equal(dec.vatFromYear, 2028);
  assert.equal(dec.cumulativeAtExceed, 21_000_000);
  // 2 000 000 ₽/мес: за 10 мес. ровно 20 млн (не превышение), в ноябре 22 млн → НДС с 1 декабря
  const nov = getVatExemptionTransition({ monthlyRevenue: 2_000_000, vatFreeLimit: 20_000_000, prevYearIncome: null, taxYear: 2027 });
  assert.equal(nov.exceedMonth, 11);
  assert.equal(nov.vatFromMonth, 12);
  assert.equal(nov.vatFromYear, 2027);
  assert.equal(nov.vatMonths, 1);
  // Ровно 20 млн/год — освобождение весь год; прошлый год > 20 млн — НДС весь год
  assert.equal(getVatExemptionTransition({ monthlyRevenue: 20_000_000 / 12, vatFreeLimit: 20_000_000, taxYear: 2027 }).status, 'exempt_all_year');
  assert.equal(getVatExemptionTransition({ monthlyRevenue: 1_000_000, vatFreeLimit: 20_000_000, prevYearIncome: 25_000_000, taxYear: 2027 }).status, 'vat_all_year');

  // Год по умолчанию: до 31.12.2026 — 2026, с 01.01.2027 — 2027, позже — последний доступный пресет
  assert.equal(getDefaultTaxYear(new Date(2026, 11, 31, 23, 59)), 2026);
  assert.equal(getDefaultTaxYear(new Date(2027, 0, 1, 0, 0)), 2027);
  assert.equal(getDefaultTaxYear(new Date(2029, 5, 1)), 2027);
}

console.log(`✓ Unit economics math, unreachable margin guard & 2026 tax limits: OK`);

// 2. Сборка статики и проверка всех файлов
execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build.js')], { stdio: 'inherit' });

const requiredFiles = [
  'index.html',
  'wb/index.html',
  'ozon/index.html',
  'compare/index.html',
  'price-finder/index.html',
  'warehouses/index.html',
  'taxes/index.html',
  'ip-vs-samozanyatyy/index.html',
  'categories/index.html',
  'privacy/index.html',
  'sitemap.xml',
  'robots.txt',
  '.nojekyll',
  'favicon.svg',
  'assets/styles.css',
  'assets/app.js',
  'assets/calc-engine.js',
  'assets/categories.js',
  'assets/categories-extra.js',
];

for (const rel of requiredFiles) {
  const full = path.join(DIST, rel);
  assert.ok(fs.existsSync(full), `Missing built file: ${rel}`);
}

const uniqueCatSlugs = new Set(CATEGORIES.map((c) => c.slug));
assert.equal(uniqueCatSlugs.size, CATEGORIES.length, 'Duplicate category slugs detected!');
assert.ok(CATEGORIES.length >= 50, `Expected >=50 categories, got ${CATEGORIES.length}`);

for (const cat of CATEGORIES) {
  const p = path.join(DIST, 'categories', cat.slug, 'index.html');
  assert.ok(fs.existsSync(p), `Missing category page: ${cat.slug}`);
  const html = fs.readFileSync(p, 'utf8');
  assert.ok(html.includes(cat.shortName), `Category title missing in ${cat.slug}`);
  assert.ok(html.includes('FAQPage'), `FAQPage JSON-LD missing in ${cat.slug}`);

  // Регрессия #1: SSR-таблица примера должна на 100% совпадать с интерактивным калькулятором (с учётом drr, days и стандартных коэф. WB ×1.70 / Ozon ×1.00)
  const sampleBase = {
    scheme: 'fbo',
    price: cat.defaults.price,
    cost: cat.defaults.cost,
    pack: cat.defaults.pack,
    l: cat.defaults.l,
    w: cat.defaults.w,
    h: cat.defaults.h,
    drrPct: cat.defaults.drr,
    storageDays: cat.defaults.days,
    acquiringPct: 1.5,
    defectPct: 2,
    buyoutPct: cat.buyoutPct,
    taxMode: 'usn6',
  };
  const expWb = calculateUnitEconomics({ ...sampleBase, marketplace: 'wb', commissionPct: cat.wbCommFbo });
  const expOz = calculateUnitEconomics({ ...sampleBase, marketplace: 'ozon', commissionPct: cat.ozonCommFbo });
  assert.ok(
    html.includes(fmtRub(expWb.netProfit)) && html.includes(fmtRub(expOz.netProfit)),
    `SSR profit mismatch in ${cat.slug}: expected WB=${fmtRub(expWb.netProfit)}, Ozon=${fmtRub(expOz.netProfit)}`
  );
}

for (const taxPage of ['taxes/index.html', 'ip-vs-samozanyatyy/index.html']) {
  const txHtml = fs.readFileSync(path.join(DIST, taxPage), 'utf8');
  assert.ok(txHtml.includes('20 млн'), `Missing 20M 2026 limit in ${taxPage}`);
  assert.ok(!txHtml.includes('60 млн'), `Outdated 60M limit still present in ${taxPage}`);
}
const ozonHtml = fs.readFileSync(path.join(DIST, 'ozon', 'index.html'), 'utf8');
assert.ok(ozonHtml.includes('до 25 ₽'), 'Ozon page must document 25 ₽ delivery-to-pickup-point cap');
assert.ok(!/\b5[.,]5%|до 500 ₽/.test(ozonHtml), 'Outdated Ozon 5.5% / 500 ₽ last mile wording still in ozon/index.html');
const wbHtml = fs.readFileSync(path.join(DIST, 'wb', 'index.html'), 'utf8');
assert.ok(wbHtml.includes('170%') && wbHtml.includes('23–32 ₽'), 'WB page must document 2026 FBW 170% coef and sub-liter 23–32 ₽ grid');
const whHtml = fs.readFileSync(path.join(DIST, 'warehouses', 'index.html'), 'utf8');
assert.ok(
  whHtml.includes('единый коэффициент логистики ×1,70') && whHtml.includes('Исторические и пользовательские коэффициенты WB'),
  'Warehouses page must separate unified WB FBW ×1.70 from historical/custom scenarios'
);
assert.ok(
  !whHtml.includes('Разница к Коледино') && !whHtml.includes('обычно имеют коэффициент ниже центральных хабов МО'),
  'Warehouses page must not present old regional warehouse coefficients as current WB FBW savings'
);
const builtAppJs = fs.readFileSync(path.join(DIST, 'assets', 'app.js'), 'utf8');
assert.ok(builtAppJs.includes('function readNumInput'), 'readNumInput helper must be present in built app.js');
assert.ok(builtAppJs.includes('УСН недоступна в выбранном сценарии'), 'Must show neutral USN scenario message');
assert.ok(!builtAppJs.includes('необходим переход на ОСНО'), 'Must not unconditionally demand OSNO');
assert.ok(!builtAppJs.includes('требуется ОСНО'), 'Must not unconditionally demand OSNO');
assert.ok(!builtAppJs.includes("getElementById('pfDrr').value) || 10"), 'pfDrr 0% fallback bug still in app.js');
assert.ok(!builtAppJs.includes("getElementById('pfDiscountShow').value) || 45"), 'pfDiscountShow 0% fallback bug still in app.js');

const sitemap = fs.readFileSync(path.join(DIST, 'sitemap.xml'), 'utf8');
assert.ok(
  sitemap.includes('/wb/') &&
    sitemap.includes('/ozon/') &&
    sitemap.includes('/warehouses/') &&
    sitemap.includes('/taxes/') &&
    sitemap.includes('/ip-vs-samozanyatyy/') &&
    sitemap.includes('/categories/odezhda/')
);
console.log(`✓ Static SEO build (${CATEGORIES.length} categories + 9 core pages): OK`);
console.log('\n✅ ВСЕ ПРОВЕРКИ МАРЖАМАРКЕТ ПРОЙДЕНЫ УСПЕШНО!\n');
