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
  calcVolumeLiters,
  WAREHOUSES,
  compareTaxRegimes,
} from '../src/lib/calc-engine.js';
import { CATEGORIES } from '../src/data/categories.js';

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
assert.equal(taxCmp.length, 5);
console.log(`✓ Unit economics math, SPP, warehouses & tax solver: OK (WB clothes profit=${Math.round(wbClothes.netProfit)}₽, Ozon 25% price=${price25}₽)`);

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
}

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
