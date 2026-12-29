#!/usr/bin/env node
/**
 * Генератор статического SEO-сайта «МаржаМаркет» в папку dist/.
 * Готов к бесплатному хостингу за 0 ₽/мес на GitHub Pages / Cloudflare Pages / Timeweb Static.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteConfig } from '../config/site.config.js';
import { CATEGORIES } from '../src/data/categories.js';
import { WAREHOUSES, estimateLogistics, calcVolumeLiters, compareTaxRegimes, OZON_TARIFFS_URL, OZON_LOCALITY_URL, TAX_YEAR_PRESETS, getDefaultTaxYear } from '../src/lib/calc-engine.js';
import {
  esc,
  hrefPath,
  renderLayout,
  renderCalculatorWidget,
  renderAffiliateCard,
  renderCategorySeoExtras,
} from '../src/views/templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC_SRC = path.join(ROOT, 'public');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writePage(relPath, html) {
  const full = path.join(DIST, relPath);
  ensureDir(path.dirname(full));
  fs.writeFileSync(full, html, 'utf8');
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  ensureDir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

// Очищаем и пересоздаём dist/
if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true, force: true });
ensureDir(DIST);
copyDir(PUBLIC_SRC, DIST);

// Копируем calc-engine.js в dist/assets/ чтобы браузер и сервер делили одну и ту же математику
ensureDir(path.join(DIST, 'assets'));
fs.copyFileSync(
  path.join(ROOT, 'src', 'lib', 'calc-engine.js'),
  path.join(DIST, 'assets', 'calc-engine.js')
);
fs.copyFileSync(
  path.join(ROOT, 'src', 'data', 'categories.js'),
  path.join(DIST, 'assets', 'categories.js')
);
fs.copyFileSync(
  path.join(ROOT, 'src', 'data', 'categories-extra.js'),
  path.join(DIST, 'assets', 'categories-extra.js')
);

// Файл .nojekyll для GitHub Pages
fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

const sitemapUrls = [];
function registerUrl(loc, priority = '0.8') {
  sitemapUrls.push({ loc, priority });
}

// 1. Главная страница (/)
const homeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: siteConfig.brandName,
  url: siteConfig.siteUrl,
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  inLanguage: 'ru',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'RUB' },
  description: siteConfig.tagline,
};

const homeExtras = `
  <section class="section">
    <div class="container">
      ${renderAffiliateCard('wbBank')}

      <div class="section-head mt-24">
        <h2>Популярные категории с готовыми комиссиями WB и Ozon</h2>
        <p class="muted">Откройте свою нишу — комиссия, процент выкупа и габариты уже подставлены.</p>
      </div>
      <div class="grid-4 mt-16">
        ${CATEGORIES.slice(0, 8)
          .map(
            (c) => `<a href="${hrefPath(`categories/${c.slug}/`)}" class="card cat-card">
              <strong>${esc(c.shortName)}</strong>
              <span class="small muted">WB ${c.wbCommFbo}% · Ozon ${c.ozonCommFbo}%</span>
              <span class="small accent">Выкуп ~${c.buyoutPct}% →</span>
            </a>`
          )
          .join('')}
      </div>
      <div class="mt-16" style="display:flex;flex-wrap:wrap;gap:8px;">
        <a href="${hrefPath('categories/')}" class="btn btn-outline">Все ${CATEGORIES.length} категорий и ниш →</a>
        <a href="${hrefPath('compare/')}" class="btn btn-outline">Сравнить WB vs Ozon →</a>
        <a href="${hrefPath('price-finder/')}" class="btn btn-outline">Подбор цены под маржу →</a>
        <a href="${hrefPath('warehouses/')}" class="btn btn-outline">Логистика WB и Ozon →</a>
        <a href="${hrefPath('taxes/')}" class="btn btn-outline">Налоги селлера 2026 →</a>
        <a href="${hrefPath('ip-vs-samozanyatyy/')}" class="btn btn-outline">Самозанятый или ИП →</a>
      </div>

      <div class="grid-3 mt-24">
        <div class="card pad">
          <h3>Учёт «покатушек» и возвратов</h3>
          <p class="small muted mt-6">Новички часто забывают, что при выкупе 40% товар катается туда-обратно 2,5 раза. Калькулятор считает реальную логистику на 1 выкупленный заказ.</p>
        </div>
        <div class="card pad">
          <h3>Реальные налоги РФ (УСН + НДС)</h3>
          <p class="small muted mt-6">Считает УСН 6% со всей суммы реализации (как требует ФНС), УСН 15% с минимальным налогом 1%, НДС 5%/7% и НПД.</p>
        </div>
        <div class="card pad">
          <h3>Сравнение партии и Excel</h3>
          <p class="small muted mt-6">Сохраняйте до 30 артикулов в таблицу сравнения, сравнивайте ROI и скачивайте готовый Excel с живыми формулами.</p>
        </div>
      </div>
    </div>
  </section>
`;

writePage(
  'index.html',
  renderLayout({
    title: `${siteConfig.brandName} — калькулятор прибыли и юнит-экономики Wildberries и Ozon`,
    description:
      'Бесплатный онлайн-калькулятор прибыли и юнит-экономики Wildberries и Ozon 2026: комиссии 20 категорий, логистика в литрах с учётом % выкупа, ДРР рекламы, налоги УСН/НДС, сравнение WB vs Ozon и Excel.',
    canonicalPath: '/',
    activeNav: 'home',
    jsonLd: homeJsonLd,
    bodyHtml:
      renderCalculatorWidget({
        heading: 'Калькулятор реальной прибыли Wildberries и Ozon',
        lead: 'Посчитайте чистую прибыль, маржу, ROI и точку безубыточности с учётом комиссии, логистики в литрах, процента выкупа, рекламы и налогов.',
        defaultMarketplace: 'wb',
        defaultCategorySlug: 'tovary-dlya-doma',
      }) + homeExtras,
    pageInit: { mode: 'calculator', marketplace: 'wb', categorySlug: 'tovary-dlya-doma' },
  })
);
registerUrl('/', '1.0');

// 2. Страница Wildberries (/wb/)
writePage(
  'wb/index.html',
  renderLayout({
    title: 'Калькулятор юнит-экономики Wildberries 2026 онлайн (FBW/FBO и FBS)',
    description:
      'Точный калькулятор прибыли Wildberries (FBW/FBO и FBS) 2026: сетка логистики до 1 л (23–32 ₽) и свыше 1 л (46 + 14 ₽/л дробно), коэффициент FBW 170%, обратная доставка по базе, хранение и налоги.',
    canonicalPath: '/wb/',
    activeNav: 'wb',
    bodyHtml:
      renderCalculatorWidget({
        heading: 'Калькулятор прибыли Wildberries (FBW / FBS)',
        lead: 'Учитывает комиссию WB, сетку FBW до 1 л (23–32 ₽) и свыше 1 л (46 + 14 ₽/л без округления вверх), стандартный коэффициент 170% (×1.70), обратную логистику по базовому тарифу и ручные тарифы для зафиксированных поставок.',
        defaultMarketplace: 'wb',
        defaultCategorySlug: 'odezhda',
        showMarketplaceSwitch: false,
      }) +
      `<section class="section"><div class="container">${renderAffiliateCard('wbBank')}</div></section>`,
    pageInit: { mode: 'calculator', marketplace: 'wb', categorySlug: 'odezhda' },
  })
);
registerUrl('/wb/', '0.95');

// 3. Страница Ozon (/ozon/)
writePage(
  'ozon/index.html',
  renderLayout({
    title: 'Калькулятор юнит-экономики Ozon 2026 онлайн (FBO и FBS)',
    description:
      'Бесплатный онлайн-калькулятор прибыли Ozon 2026: расчёт комиссии, базовой логистики по литрам с условным коэффициентом маршрута, доставки до места выдачи (до 25 ₽), обратной логистики, эквайринга, ДРР и налогов УСН/НДС.',
    canonicalPath: '/ozon/',
    activeNav: 'ozon',
    bodyHtml:
      renderCalculatorWidget({
        heading: 'Калькулятор прибыли Ozon (FBO / FBS)',
        lead: 'Учитывает комиссию Ozon, базовую логистику по литрам с условным коэффициентом маршрута, доставку до места выдачи (до 25 ₽ по правилам Ozon 2026), обратную логистику, эквайринг, рекламу и налоги.',
        defaultMarketplace: 'ozon',
        defaultCategorySlug: 'elektronika-aksessuary',
        showMarketplaceSwitch: false,
      }) +
      `<section class="section"><div class="container">${renderAffiliateCard('ozonBank')}</div></section>`,
    pageInit: { mode: 'calculator', marketplace: 'ozon', categorySlug: 'elektronika-aksessuary' },
  })
);
registerUrl('/ozon/', '0.95');

// 4. Страница сравнения WB vs Ozon (/compare/)
writePage(
  'compare/index.html',
  renderLayout({
    title: 'Сравнение прибыли Wildberries vs Ozon — где выгоднее продавать товар',
    description:
      'Сравните чистую прибыль, маржинальность, комиссию, логистику и ROI одного и того же товара на Wildberries и Ozon бок о бок.',
    canonicalPath: '/compare/',
    activeNav: 'compare',
    bodyHtml: `
      <section class="calc-hero">
        <div class="container">
          <span class="pill">Сравнение площадок бок о бок</span>
          <h1 class="mt-8">Wildberries vs Ozon: где выгоднее продавать ваш товар?</h1>
          <p class="muted mt-6">Введите параметры товара один раз — калькулятор одновременно посчитает чистую прибыль, маржу и ROI на обеих площадках.</p>

          <div class="card pad mt-20">
            <div class="form-row-4">
              <div class="field">
                <label class="label" for="cmpCategory">Категория</label>
                <select id="cmpCategory" class="select">
                  ${CATEGORIES.map((c) => `<option value="${esc(c.slug)}">${esc(c.shortName)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="label" for="cmpPrice">Цена продажи, ₽</label>
                <input type="number" id="cmpPrice" class="input" value="1890">
              </div>
              <div class="field">
                <label class="label" for="cmpCost">Закупка, ₽</label>
                <input type="number" id="cmpCost" class="input" value="550">
              </div>
              <div class="field">
                <label class="label" for="cmpPack">Упаковка + ФФ, ₽</label>
                <input type="number" id="cmpPack" class="input" value="70">
              </div>
            </div>
            <div class="form-row-4 mt-10">
              <div class="field">
                <label class="label" for="cmpBuyout">Выкуп, %</label>
                <input type="number" id="cmpBuyout" class="input" value="80">
              </div>
              <div class="field">
                <label class="label" for="cmpDrr">Реклама ДРР, %</label>
                <input type="number" id="cmpDrr" class="input" value="10">
              </div>
              <div class="field">
                <label class="label" for="cmpL">Габариты Д×Ш×В (см)</label>
                <div class="triple-input">
                  <input type="number" id="cmpL" class="input" value="25" title="Длина">
                  <input type="number" id="cmpW" class="input" value="18" title="Ширина">
                  <input type="number" id="cmpH" class="input" value="9" title="Высота">
                </div>
              </div>
              <div class="field">
                <label class="label" for="cmpTax">Налог</label>
                <select id="cmpTax" class="select">
                  <option value="usn6">УСН Доходы 6%</option>
                  <option value="usn6_nds5">УСН 6% + НДС 5%</option>
                  <option value="usn6_nds7">УСН 6% + НДС 7%</option>
                  <option value="usn15">УСН 15%</option>
                  <option value="usn15_nds5">УСН 15% + НДС 5%</option>
                  <option value="usn15_nds7">УСН 15% + НДС 7%</option>
                  <option value="npd4">НПД 4%</option>
                  <option value="npd6">НПД 6%</option>
                  <option value="none">Без налога</option>
                </select>
              </div>
            </div>
          </div>

          <div id="cmpWinnerBanner" class="winner-banner mt-16"></div>

          <div class="grid-2 mt-16" id="cmpResultsGrid"></div>

          <div class="mt-24">${renderAffiliateCard('alfaBank')}</div>
        </div>
      </section>
    `,
    pageInit: { mode: 'compare' },
  })
);
registerUrl('/compare/', '0.9');

// 5. Подбор оптимальной цены (/price-finder/)
writePage(
  'price-finder/index.html',
  renderLayout({
    title: 'Подбор цены продажи для Wildberries и Ozon под желаемую маржу',
    description:
      'Обратный калькулятор цены для селлеров WB и Ozon: введите закупку и желаемую прибыль/маржу — узнайте минимальную цену, цену до скидки и запас под акции.',
    canonicalPath: '/price-finder/',
    activeNav: 'price',
    bodyHtml: `
      <section class="calc-hero">
        <div class="container narrow">
          <span class="pill">Обратный калькулятор цены</span>
          <h1 class="mt-8">Подбор цены продажи под желаемую маржу</h1>
          <p class="muted mt-6">Узнайте, какую цену выставить на Wildberries или Ozon, чтобы точно зарабатывать нужную прибыль — и какую «перечёркнутую» цену поставить для скидки 40–60%.</p>

          <div class="card pad mt-20">
            <div class="form-row-3">
              <div class="field">
                <label class="label" for="pfMp">Площадка</label>
                <select id="pfMp" class="select">
                  <option value="wb">Wildberries (FBO)</option>
                  <option value="ozon">Ozon (FBO)</option>
                </select>
              </div>
              <div class="field">
                <label class="label" for="pfCategory">Категория</label>
                <select id="pfCategory" class="select">
                  ${CATEGORIES.map((c) => `<option value="${esc(c.slug)}">${esc(c.shortName)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label class="label" for="pfTax">Налог</label>
                <select id="pfTax" class="select">
                  <option value="usn6">УСН 6%</option>
                  <option value="usn6_nds5">УСН 6% + НДС 5%</option>
                  <option value="usn6_nds7">УСН 6% + НДС 7%</option>
                  <option value="usn15">УСН 15%</option>
                  <option value="usn15_nds5">УСН 15% + НДС 5%</option>
                  <option value="usn15_nds7">УСН 15% + НДС 7%</option>
                  <option value="npd4">НПД 4%</option>
                  <option value="npd6">НПД 6%</option>
                  <option value="none">Без налога</option>
                </select>
              </div>
            </div>
            <div class="form-row-4 mt-10">
              <div class="field">
                <label class="label" for="pfCost">Закупка, ₽</label>
                <input type="number" id="pfCost" class="input" value="500">
              </div>
              <div class="field">
                <label class="label" for="pfPack">Упаковка + ФФ, ₽</label>
                <input type="number" id="pfPack" class="input" value="70">
              </div>
              <div class="field">
                <label class="label" for="pfBuyout">Выкуп, %</label>
                <input type="number" id="pfBuyout" class="input" value="85">
              </div>
              <div class="field">
                <label class="label" for="pfDrr">Реклама ДРР, %</label>
                <input type="number" id="pfDrr" class="input" value="10">
              </div>
            </div>
            <div class="form-row-2 mt-10">
              <div class="field">
                <label class="label" for="pfTargetMargin">Желаемая маржинальность, %</label>
                <input type="number" id="pfTargetMargin" class="input" value="25" min="1" max="95">
              </div>
              <div class="field">
                <label class="label" for="pfDiscountShow">Витринная скидка на карточке, %</label>
                <input type="number" id="pfDiscountShow" class="input" value="45" min="0" max="85">
              </div>
            </div>
          </div>

          <div class="grid-3 mt-16" id="pfOutputGrid"></div>

          <div class="mt-24">${renderAffiliateCard('wbBank')}</div>
        </div>
      </section>
    `,
    pageInit: { mode: 'price-finder' },
  })
);
registerUrl('/price-finder/', '0.9');

// 6. Каталог всех категорий и узких ниш (/categories/)
writePage(
  'categories/index.html',
  renderLayout({
    title: `Комиссии и калькуляторы по ${CATEGORIES.length} категориям и товарам Wildberries и Ozon`,
    description:
      `Справочник комиссий FBO/FBS, среднего процента выкупа и готовые онлайн-калькуляторы юнит-экономики по ${CATEGORIES.length} популярным категориям и товарам WB и Ozon.`,
    canonicalPath: '/categories/',
    activeNav: 'categories',
    bodyHtml: `
      <section class="section">
        <div class="container">
          <h1>Комиссии и калькуляторы по ${CATEGORIES.length} товарам и категориям WB и Ozon</h1>
          <p class="muted mt-6">Найдите свой товар или нишу — откроется преднастроенный калькулятор с реальными комиссиями, габаритами, процентом выкупа и советами.</p>
          <div class="card pad mt-16 no-print">
            <input type="search" id="catSearchInput" class="input" placeholder="Поиск товара или ниши (например: худи, кроссовки, свечи, чехлы, кофе, постельное...)">
          </div>
          <div class="table-scroll card pad mt-16">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Категория / Товарная ниша</th>
                  <th class="num">Комиссия WB</th>
                  <th class="num">Комиссия Ozon</th>
                  <th class="num">Средний выкуп</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="catCatalogBody">
                ${CATEGORIES.map(
                  (c) => `<tr data-cat-search="${esc(`${c.name} ${c.shortName}`.toLowerCase())}">
                    <td><strong><a href="${hrefPath(`categories/${c.slug}/`)}">${esc(c.name)}</a></strong></td>
                    <td class="num">${c.wbCommFbo}%</td>
                    <td class="num">${c.ozonCommFbo}%</td>
                    <td class="num">~${c.buyoutPct}%</td>
                    <td class="num"><a class="btn btn-sm btn-outline" href="${hrefPath(`categories/${c.slug}/`)}">Посчитать →</a></td>
                  </tr>`
                ).join('')}
              </tbody>
            </table>
          </div>
          <div class="mt-24">${renderAffiliateCard('alfaBank')}</div>
        </div>
      </section>
    `,
    pageInit: { mode: 'static' },
  })
);
registerUrl('/categories/', '0.85');

// 7. 20 индивидуальных SEO-страниц категорий (/categories/<slug>/)
for (const cat of CATEGORIES) {
  const relPath = `categories/${cat.slug}/index.html`;
  const canonicalPath = `/categories/${cat.slug}/`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Главная', item: siteConfig.siteUrl },
        { '@type': 'ListItem', position: 2, name: 'Категории', item: `${siteConfig.siteUrl}/categories/` },
        { '@type': 'ListItem', position: 3, name: cat.shortName, item: `${siteConfig.siteUrl}${canonicalPath}` },
      ],
    },
  ];
  if (cat.faq?.length) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: cat.faq.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    });
  }

  writePage(
    relPath,
    renderLayout({
      title: cat.seoTitle,
      description: cat.seoDesc,
      canonicalPath,
      activeNav: 'categories',
      jsonLd,
      bodyHtml:
        renderCalculatorWidget({
          heading: `Калькулятор прибыли WB и Ozon: ${cat.shortName}`,
          lead: `Преднастроенный расчёт для категории «${cat.name}»: комиссия WB ${cat.wbCommFbo}%, Ozon ${cat.ozonCommFbo}%, ориентир выкупа ${cat.buyoutPct}%.`,
          defaultMarketplace: 'wb',
          defaultCategorySlug: cat.slug,
        }) + renderCategorySeoExtras(cat),
      pageInit: { mode: 'calculator', marketplace: 'wb', categorySlug: cat.slug },
    })
  );
  registerUrl(canonicalPath, '0.8');
}

// 7a. Калькулятор логистики WB FBW и условных сценариев Ozon (/warehouses/)
const defaultVol = calcVolumeLiters(28, 18, 10);
const wbStdBase = estimateLogistics({ marketplace: 'wb', scheme: 'fbo', volumeLiters: defaultVol, price: 1590, warehouseCoef: 1.7 });
const wbStdEff = (wbStdBase.delivery + (1 - 0.8) * wbStdBase.returnCost) / 0.8;

const fmtWhDeliv = (v) => {
  const hasCents = Math.abs(v - Math.round(v)) > 0.004;
  return `${v.toLocaleString('ru-RU', { minimumFractionDigits: hasCents ? 2 : 0, maximumFractionDigits: hasCents ? 2 : 0 })} ₽`;
};

const renderWhRowsHtml = (items, isScenario) =>
  items
    .map((w) => {
      const est = estimateLogistics({ marketplace: w.mp, scheme: 'fbo', volumeLiters: defaultVol, price: 1590, warehouseCoef: w.coef });
      const eff = Math.round((est.delivery + (1 - 0.8) * est.returnCost) / 0.8);
      const stor = Math.round(est.storagePerDay * 25);
      const diffBatch = Math.round((eff - wbStdEff) * 100);
      const diffStr =
        w.id === 'wb-fbw-170'
          ? 'единый стандарт FBW'
          : isScenario
          ? `${diffBatch > 0 ? '+' : diffBatch < 0 ? '−' : ''}${Math.abs(diffBatch).toLocaleString('ru-RU')} ₽ (сценарий)`
          : diffBatch < 0
          ? `−${Math.abs(diffBatch).toLocaleString('ru-RU')} ₽ дешевле FBW`
          : diffBatch > 0
          ? `+${diffBatch.toLocaleString('ru-RU')} ₽ дороже FBW`
          : 'как WB FBW ×1.70';
      const diffColor =
        w.id === 'wb-fbw-170' || isScenario ? '#52607a' : diffBatch < 0 ? '#059669' : diffBatch > 0 ? '#dc2626' : '#52607a';
      return `<tr>
        <td><strong>${esc(w.name)}</strong><div class="small muted">${esc(w.note)}</div></td>
        <td class="num">×${w.coef.toFixed(2)}</td>
        <td class="num">${fmtWhDeliv(est.delivery)}<div class="small muted">возврат ${fmtWhDeliv(est.returnCost)}</div></td>
        <td class="num"><strong>${eff} ₽</strong></td>
        <td class="num">${stor} ₽</td>
        <td class="num" style="color:${diffColor};font-weight:600;">${diffStr}</td>
      </tr>`;
    })
    .join('');

const whCurrentItems = WAREHOUSES.filter((w) => w.kind === 'current');
const whOzonScenarioItems = WAREHOUSES.filter((w) => w.kind === 'ozon-scenario');
const whScenarioItems = WAREHOUSES.filter((w) => w.kind === 'scenario');

writePage(
  'warehouses/index.html',
  renderLayout({
    title: 'Калькулятор логистики Wildberries FBW (×1.70) и Ozon 2026',
    description:
      'Рассчитайте стоимость доставки и возврата по актуальному единому тарифу WB FBW (×1.70, сетка до 1 л и дробные литры), сравните условные сценарии логистики Ozon (+ до 25 ₽ до ПВЗ) и исторические коэффициенты складов WB.',
    canonicalPath: '/warehouses/',
    activeNav: 'warehouses',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Как считается объём упаковки в литрах на Wildberries и Ozon?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Объём в литрах равен произведению Длины × Ширины × Высоты (в сантиметрах), делённому на 1000. Например, коробка 28×18×10 см имеет объём 5,04 л, а 20×15×6 см — 1,8 л.',
          },
        },
        {
          '@type': 'Question',
          name: 'Как работает коэффициент логистики по складам Wildberries для новых FBW-поставок?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Для новых обычных FBW-поставок по РФ на Wildberries действует единый стандартный коэффициент ×1,70 (170%): товары до 1 л считаются по сетке 23–32 ₽, свыше 1 л — 46 + 14 ₽/л дробно, а обратная доставка — по базовой ставке ×1,00. Отдельные коэффициенты складов (×1,10–×1,85) приводятся ниже только как исторические и пользовательские сценарии для ранее зафиксированных поставок.',
          },
        },
        {
          '@type': 'Question',
          name: 'Есть ли у Ozon наценка за нелокальную продажу в 2026 году?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Нет. С 9 июля 2026 года Ozon отменил отдельную наценку за нелокальную продажу: стоимость логистики зависит от цены товара, объёма и конкретного маршрута доставки по таблицам тарифов Ozon. Коэффициенты ×0,85–×1,65 в калькуляторе — условные сценарии для моделирования, а не официальные тарифы.',
          },
        },
      ],
    },
    bodyHtml: `
      <section class="calc-hero">
        <div class="container">
          <span class="pill">Актуально на 2026 · Единый WB FBW ×1.70 + условные сценарии Ozon</span>
          <h1 class="mt-8">Калькулятор логистики Wildberries FBW и Ozon</h1>
          <p class="muted mt-6">Введите габариты упаковки и процент выкупа — сравните актуальную логистику по единому тарифу WB FBW (×1.70), условные сценарии логистики Ozon (доставка до ПВЗ до 25 ₽), а также исторические и пользовательские сценарии коэффициентов WB.</p>

          <div class="card pad mt-16" style="background:#f8fafc;border-left:4px solid #2563eb;">
            <strong>Важно по тарифам WB FBW (актуально на декабрь 2026):</strong> для новых обычных FBW-поставок по РФ действует <strong>единый коэффициент логистики ×1,70 (170%)</strong> (до 1 л — сетка 23–32 ₽, свыше 1 л — 46 + 14 ₽/л дробно; обратная доставка — по базовой ставке ×1,00). Старые коэффициенты отдельных складов (Коледино ×1,85, Невинномысск ×1,10 и др.) вынесены ниже как <strong>исторические и пользовательские сценарии</strong> — для ранее зафиксированных поставок и моделирования, а не как текущие тарифы складов.
          </div>

          <div class="card pad mt-12" style="background:#fff7ed;border-left:4px solid #f59e0b;">
            <strong>Важно по логистике Ozon:</strong> с <strong>9 июля 2026 г.</strong> Ozon отменил отдельную наценку за нелокальную продажу — сейчас стоимость логистики зависит от <strong>цены товара, объёма и конкретного маршрута доставки</strong>. Коэффициенты Ozon ×0,85 / ×1,00 / ×1,35 / ×1,65 ниже — <strong>условные сценарии для моделирования</strong>, а не официальные тарифы и не привязка к проценту локальности. Актуальные ставки по маршрутам — в <a href="${OZON_TARIFFS_URL}" target="_blank" rel="noopener">тарифах Ozon (пп. 2.1.1 и 2.4.3)</a>; про локальность — <a href="${OZON_LOCALITY_URL}" target="_blank" rel="noopener">справка Ozon</a>. Доставка до места выдачи — не более 25 ₽.
          </div>

          <div class="card pad mt-16 no-print">
            <div class="form-row-4">
              <div class="field">
                <label class="label" for="whL">Габариты Д×Ш×В, см</label>
                <div class="triple-input">
                  <input type="number" id="whL" class="input" value="28" min="0.5" step="0.1">
                  <input type="number" id="whW" class="input" value="18" min="0.5" step="0.1">
                  <input type="number" id="whH" class="input" value="10" min="0.5" step="0.1">
                </div>
              </div>
              <div class="field">
                <label class="label" for="whPrice">Цена товара, ₽</label>
                <input type="number" id="whPrice" class="input" value="1590" min="10">
              </div>
              <div class="field">
                <label class="label" for="whBuyout">Процент выкупа, %</label>
                <input type="number" id="whBuyout" class="input" value="80" min="10" max="100">
              </div>
              <div class="field">
                <label class="label" for="whQty">Партия, шт.</label>
                <input type="number" id="whQty" class="input" value="100" min="1">
              </div>
            </div>
            <div class="small muted mt-10" id="whVolumeSummary">Объём коробки: <strong>${defaultVol} л</strong></div>
          </div>

          <div class="table-scroll card pad mt-16">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Тариф / Сценарий</th>
                  <th class="num">Коэф.</th>
                  <th class="num">В 1 сторону и возврат</th>
                  <th class="num">С учётом выкупа</th>
                  <th class="num">Хранение (25 дн.)</th>
                  <th class="num">К стандарту WB FBW ×1.70 (партия)</th>
                </tr>
              </thead>
              <tbody id="whTableBody">
                <tr><td colspan="6" style="background:#eef2ff;font-weight:700;color:#1e3a8a;">Актуальный тариф 2026: единый WB FBW ×1.70</td></tr>
                ${renderWhRowsHtml(whCurrentItems, false)}
                <tr><td colspan="6" style="background:#fff7ed;font-weight:700;color:#9a3412;">Условные сценарии Ozon (моделирование, не официальные тарифы) · <a href="${OZON_TARIFFS_URL}" target="_blank" rel="noopener">актуальные таблицы маршрутов Ozon →</a></td></tr>
                ${renderWhRowsHtml(whOzonScenarioItems, true)}
                <tr><td colspan="6" style="background:#f8fafc;font-weight:700;color:#475569;">Исторические и пользовательские коэффициенты WB (для старых фиксаций и моделирования — не текущие тарифы новых FBW)</td></tr>
                ${renderWhRowsHtml(whScenarioItems, true)}
              </tbody>
            </table>
          </div>

          <div class="mt-24">${renderAffiliateCard('wbBank')}</div>
        </div>
      </section>
    `,
    pageInit: { mode: 'warehouses' },
  })
);
registerUrl('/warehouses/', '0.9');

// 7b. Калькулятор налогов селлера (/taxes/)
// Год по умолчанию = текущий календарный (с 01.01.2027 — 2027); в браузере перепроверяется по дате пользователя.
const DEFAULT_TAX_YEAR = getDefaultTaxYear();
const defPreset = TAX_YEAR_PRESETS[DEFAULT_TAX_YEAR];
const yearSel = (y) => (y === DEFAULT_TAX_YEAR ? ' selected' : '');
const defaultTaxes = compareTaxRegimes({ monthlyRevenue: 450000, monthlyCogs: 160000, monthlyMpFees: 155000, taxYear: DEFAULT_TAX_YEAR });

writePage(
  'taxes/index.html',
  renderLayout({
    title: 'Калькулятор налогов селлера WB и Ozon 2026 — УСН 6% vs УСН 15% vs НДС 5% / 7%',
    description:
      'Сравните налоги для продавцов Wildberries и Ozon в 2026 году: УСН 6% и 15% (до 20 млн ₽ без НДС), УСН + НДС 5% (до 272,5 млн ₽), УСН + НДС 7% (до 490,5 млн ₽), взносы ИП 57 390 ₽ + 1% (макс. 321 818 ₽) и НПД.',
    canonicalPath: '/taxes/',
    activeNav: 'taxes',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'С какой суммы платится налог УСН 6% на Wildberries и Ozon?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Налог УСН «Доходы» 6% рассчитывается со всей суммы реализации товара покупателям по отчёту маркетплейса (до удержания комиссии, логистики и рекламы), но уменьшается на страховые взносы ИП.',
          },
        },
        {
          '@type': 'Question',
          name: 'Когда УСН 15% выгоднее УСН 6% для селлера?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Если подтверждённые документами расходы (закупка с накладными + комиссия, логистика и реклама маркетплейса) превышают 65–70% от выручки, УСН «Доходы минус расходы» 15% (или региональная льготная ставка) обычно оказывается выгоднее УСН 6%.',
          },
        },
      ],
    },
    bodyHtml: `
      <section class="calc-hero">
        <div class="container">
          <span class="pill">Актуальные правила ФНС 2026–2027 · Налоговый доход без НДС + взносы ИП</span>
          <h1 class="mt-8">Калькулятор налогов селлера Wildberries и Ozon</h1>
          <p class="muted mt-6">Узнайте, какой налоговый режим оставит больше чистой прибыли с учётом правил расчёта налогового дохода без НДС, дохода прошлого года и вычета взносов ИП.</p>

          <div class="card pad mt-20 no-print">
            <div class="form-row-3">
              <div class="field">
                <label class="label" for="txRev">Продажи покупателям в месяц (с НДС), ₽</label>
                <input type="number" id="txRev" class="input" value="450000" step="10000" min="0">
              </div>
              <div class="field">
                <label class="label" for="txCogs">Закупка + упаковка (с документами), ₽</label>
                <input type="number" id="txCogs" class="input" value="160000" step="5000" min="0">
              </div>
              <div class="field">
                <label class="label" for="txMp">Комиссия + логистика + реклама МП, ₽</label>
                <input type="number" id="txMp" class="input" value="155000" step="5000" min="0">
              </div>
            </div>
            <div class="form-row-2 mt-10">
              <div class="field">
                <label class="label" for="txYear">Налоговый год (лимиты УСН и взносы ИП)</label>
                <select id="txYear" class="select">
                  <option value="2026"${yearSel(2026)}>2026 год (дефлятор 1,090 · лимит УСН 490,5 млн · взносы 57 390 ₽)</option>
                  <option value="2027"${yearSel(2027)}>2027 год (дефлятор 1,153 · лимит УСН 518,85 млн · взносы 61 154 ₽)</option>
                </select>
              </div>
              <div class="field">
                <label class="label" for="txPrevRev">Доход за прошлый год (без НДС), ₽</label>
                <input type="number" id="txPrevRev" class="input" min="0" step="100000" placeholder="необязательно (для проверки освобождения от НДС)">
              </div>
            </div>
            <details class="adv-box mt-12">
              <summary>Настроить лимиты ФНС и взносы ИП вручную (обновляемые параметры 2026–2027+)</summary>
              <div class="form-row-3 mt-10">
                <div class="field">
                  <label class="label" for="txLimVatFree">Порог без НДС (ст. 145), ₽/год</label>
                  <input type="number" id="txLimVatFree" class="input" value="${defPreset.vatFreeLimit}" min="0" step="1000000">
                </div>
                <div class="field">
                  <label class="label" for="txLimNds5">Порог ставки НДС 5% (без НДС), ₽/год</label>
                  <input type="number" id="txLimNds5" class="input" value="${defPreset.nds5Limit}" min="0" step="500000">
                </div>
                <div class="field">
                  <label class="label" for="txLimUsnMax">Потолок УСН и НДС 7% (без НДС), ₽/год</label>
                  <input type="number" id="txLimUsnMax" class="input" value="${defPreset.usnMaxLimit}" min="0" step="500000">
                </div>
              </div>
              <div class="form-row-2 mt-10">
                <div class="field">
                  <label class="label" for="txIpFixed">Фиксированные взносы ИП за год, ₽</label>
                  <input type="number" id="txIpFixed" class="input" value="${defPreset.ipFixedContrib}" min="0" step="100">
                </div>
                <div class="field">
                  <label class="label" for="txIpExtraMax">Максимум доп. взноса ИП 1% за год, ₽</label>
                  <input type="number" id="txIpExtraMax" class="input" value="${defPreset.ipExtraMaxContrib}" min="0" step="100">
                </div>
              </div>
            </details>
          </div>

          <div id="txWinnerBanner" class="winner-banner mt-16"></div>
          <div id="txVatNote" class="card pad mt-12" style="display:none;background:#fff7ed;border-left:4px solid #f59e0b;"></div>

          <div class="table-scroll card pad mt-16">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Налоговый режим</th>
                  <th class="num">Налог + взносы / мес</th>
                  <th class="num">Эфф. нагрузка</th>
                  <th class="num">Чистая прибыль / мес</th>
                  <th class="num">Чистая прибыль / год</th>
                </tr>
              </thead>
              <tbody id="txTableBody">
                ${defaultTaxes
                  .map(
                    (t) => `<tr>
                      <td><strong>${esc(t.name)}</strong><div class="small muted">${esc(t.note)}</div></td>
                      <td class="num">${t.tax.toLocaleString('ru-RU')} ₽</td>
                      <td class="num">${t.effRate}%</td>
                      <td class="num"><strong>${t.netProfit.toLocaleString('ru-RU')} ₽</strong></td>
                      <td class="num">${(t.netProfit * 12).toLocaleString('ru-RU')} ₽</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div class="mt-24">${renderAffiliateCard('alfaBank')}</div>
        </div>
      </section>
    `,
    pageInit: { mode: 'taxes' },
  })
);
registerUrl('/taxes/', '0.9');

// 7c. Самозанятый или ИП на маркетплейсах (/ip-vs-samozanyatyy/)
writePage(
  'ip-vs-samozanyatyy/index.html',
  renderLayout({
    title: 'Самозанятый или ИП на Wildberries и Ozon в 2026 — что выбрать и калькулятор',
    description:
      'Подробное сравнение самозанятости (НПД) и ИП на УСН для торговли на Wildberries и Ozon: можно ли перепродавать товары, лимит 2,4 млн ₽, Честный ЗНАК и расчёт налогов.',
    canonicalPath: '/ip-vs-samozanyatyy/',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Можно ли самозанятому перепродавать товары из Китая или с Садовода на WB и Ozon?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Нет. По закону № 422-ФЗ плательщики НПД (самозанятые) имеют право продавать только товары собственного производства, не подлежащие обязательной маркировке «Честный ЗНАК». Для перепродажи любых закупленных товаров необходимо открыть ИП.',
          },
        },
        {
          '@type': 'Question',
          name: 'Сколько стоит открыть ИП для маркетплейсов?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'При подаче заявления онлайн через банк-партнёр госпошлина 800 ₽ не уплачивается, электронная подпись выпускается бесплатно, а расчётный счёт открывается за 0 ₽ без поездок в налоговую.',
          },
        },
      ],
    },
    bodyHtml: `
      <section class="calc-hero">
        <div class="container narrow">
          <span class="pill">Быстрый чек-лист + расчёт · Закон 422-ФЗ и УСН</span>
          <h1 class="mt-8">Самозанятый или ИП для Wildberries и Ozon: что выбрать?</h1>
          <p class="muted mt-6">Проверьте за 15 секунд, подходит ли вам самозанятость по закону, и посчитайте разницу по деньгам с ИП на УСН.</p>

          <div class="card pad mt-20 no-print">
            <div class="form-row-3">
              <div class="field">
                <label class="label" for="ipOrigin">Происхождение товара</label>
                <select id="ipOrigin" class="select">
                  <option value="resale">Закупаю оптом / Китай / РФ (перепродажа)</option>
                  <option value="own">Делаю своими руками (без маркировки ЧЗ)</option>
                  <option value="marked">Товар с маркировкой «Честный ЗНАК» (одежда, обувь и др.)</option>
                </select>
              </div>
              <div class="field">
                <label class="label" for="ipMonthlyRev">Планируемые продажи в мес., ₽</label>
                <input type="number" id="ipMonthlyRev" class="input" value="300000" step="20000" min="10000">
              </div>
              <div class="field">
                <label class="label" for="ipExpensesPct">Закупка + комиссия + логистика, %</label>
                <input type="number" id="ipExpensesPct" class="input" value="70" min="0" max="99">
              </div>
            </div>
            <div class="form-row-2 mt-10">
              <div class="field">
                <label class="label" for="ipYear">Налоговый год</label>
                <select id="ipYear" class="select">
                  <option value="2026"${yearSel(2026)}>2026 год (УСН до 490,5 млн ₽ · взносы 57 390 ₽)</option>
                  <option value="2027"${yearSel(2027)}>2027 год (УСН до 518,85 млн ₽ · взносы 61 154 ₽)</option>
                </select>
              </div>
              <div class="field">
                <label class="label" for="ipPrevRev">Доход за прошлый год (без НДС), ₽</label>
                <input type="number" id="ipPrevRev" class="input" min="0" step="100000" placeholder="необязательно (0 — новый бизнес)">
              </div>
            </div>
          </div>

          <div id="ipVerdictBox" class="winner-banner mt-16">
            ⚠️ Для перепродажи закупленных товаров самозанятость (НПД) запрещена законом 422-ФЗ — для старта на WB и Ozon требуется ИП (открывается онлайн за 0 ₽ без госпошлины).
          </div>

          <div class="mt-20">${renderAffiliateCard('ozonBank')}</div>

          <div class="card pad mt-20">
            <h2>Сравнение Самозанятого (НПД) и ИП на маркетплейсах</h2>
            <div class="table-scroll mt-12">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Критерий</th>
                    <th>Самозанятый (НПД)</th>
                    <th>ИП на УСН (6% / 15%)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td><strong>Перепродажа готовых товаров</strong></td><td style="color:#dc2626;font-weight:600;">Запрещено законом</td><td style="color:#059669;font-weight:600;">Разрешено без ограничений</td></tr>
                  <tr><td><strong>Маркировка «Честный ЗНАК»</strong> (одежда, обувь, текстиль, БАДы)</td><td style="color:#dc2626;font-weight:600;">Недоступно</td><td style="color:#059669;font-weight:600;">Полный доступ</td></tr>
                  <tr><td><strong>Лимит выручки в год (2026)</strong></td><td>До 2,4 млн ₽ (~200 тыс./мес)</td><td>До 20 млн ₽ без НДС (20–272,5 млн ₽ с НДС 5%, до 490,5 млн ₽ с НДС 7%)</td></tr>
                  <tr><td><strong>Наем сотрудников / фулфилмент по договору</strong></td><td>Нельзя нанимать в штат</td><td>Можно</td></tr>
                  <tr><td><strong>Стоимость регистрации онлайн через банк</strong></td><td>0 ₽</td><td><strong>0 ₽</strong> (без госпошлины 800 ₽ и без поездок в ФНС)</td></tr>
                </tbody>
              </table>
            </div>
            <div class="mt-16" id="ipMathSummary"></div>
          </div>

          <div class="mt-20">${renderAffiliateCard('wbBank')}</div>
        </div>
      </section>
    `,
    pageInit: { mode: 'ip-vs-npd' },
  })
);
registerUrl('/ip-vs-samozanyatyy/', '0.9');

// 8. Страница конфиденциальности (/privacy/)
writePage(
  'privacy/index.html',
  renderLayout({
    title: 'Политика конфиденциальности',
    description: `Политика конфиденциальности сервиса ${siteConfig.brandName}`,
    canonicalPath: '/privacy/',
    bodyHtml: `
      <section class="section">
        <div class="container narrow card pad">
          <h1>Политика конфиденциальности</h1>
          <p class="muted mt-8">Сервис ${esc(siteConfig.brandName)} является полностью клиентским онлайн-калькулятором: все вводимые вами закупочные цены, габариты и таблицы ассортимента обрабатываются и сохраняются только локально в вашем браузере (localStorage) и не отправляются на сервер.</p>
          <p class="muted mt-8">Для анализа посещаемости может использоваться обезличенная веб-аналитика. Связь с владельцем сайта: <a href="mailto:${esc(siteConfig.contactEmail)}">${esc(siteConfig.contactEmail)}</a>.</p>
        </div>
      </section>
    `,
    pageInit: { mode: 'static' },
  })
);

// 9. sitemap.xml & robots.txt
const today = new Date().toISOString().slice(0, 10);
const baseUrl = siteConfig.siteUrl.replace(/\/+$/, '');
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (u) => `  <url>
    <loc>${baseUrl}${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`;
fs.writeFileSync(path.join(DIST, 'robots.txt'), robotsTxt, 'utf8');

console.log(`✅ Собрано ${sitemapUrls.length} SEO-страниц в ${DIST}`);
