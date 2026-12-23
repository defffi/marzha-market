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
  findPriceForMargin,
  solveMarginTarget,
  calcVolumeLiters,
  WAREHOUSES,
  compareTaxRegimes,
  calcIpMonthlyContributions2026,
  IP_FIXED_CONTRIB_2026,
  IP_EXTRA_1PCT_MAX_2026,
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

  // Регрессия #1: SSR-таблица примера должна на 100% совпадать с интерактивным калькулятором (с учётом drr и days)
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
    warehouseCoef: 1,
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
const builtAppJs = fs.readFileSync(path.join(DIST, 'assets', 'app.js'), 'utf8');
assert.ok(builtAppJs.includes('function readNumInput'), 'readNumInput helper must be present in built app.js');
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
