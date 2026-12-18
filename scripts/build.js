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
      <div class="mt-16">
        <a href="${hrefPath('categories/')}" class="btn btn-outline">Смотреть все 20 категорий →</a>
        <a href="${hrefPath('compare/')}" class="btn btn-outline">Сравнить WB vs Ozon →</a>
        <a href="${hrefPath('price-finder/')}" class="btn btn-outline">Подобрать цену под маржу →</a>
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
    title: 'Калькулятор юнит-экономики Wildberries 2026 онлайн (FBO и FBS)',
    description:
      'Точный калькулятор прибыли Wildberries (WB): комиссии по категориям, логистика по литрам и коэффициенту склада, учёт выкупа и возвратов, реклама ДРР, налог УСН 6% и 15%.',
    canonicalPath: '/wb/',
    activeNav: 'wb',
    bodyHtml:
      renderCalculatorWidget({
        heading: 'Калькулятор прибыли Wildberries (FBO / FBS)',
        lead: 'Учитывает комиссию WB, объём упаковки в литрах, коэффициент склада, покатушки при возвратах, хранение, эквайринг и налоги.',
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
      'Бесплатный онлайн-калькулятор прибыли Ozon: расчёт комиссии, логистики по литрам, последней мили 5.5%, эквайринга, процента выкупа, ДРР рекламы и налогов УСН/НДС.',
    canonicalPath: '/ozon/',
    activeNav: 'ozon',
    bodyHtml:
      renderCalculatorWidget({
        heading: 'Калькулятор прибыли Ozon (FBO / FBS)',
        lead: 'Учитывает комиссию Ozon, базовую логистику по литрам, последнюю милю (5.5%, до 500 ₽), обратную логистику, эквайринг, рекламу и налоги.',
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
                  <option value="usn15">УСН 15%</option>
                  <option value="npd4">НПД 4%</option>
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
                  <option value="usn15">УСН 15%</option>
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
                <input type="number" id="pfTargetMargin" class="input" value="25" min="1" max="70">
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

// 6. Каталог всех 20 категорий (/categories/)
writePage(
  'categories/index.html',
  renderLayout({
    title: 'Комиссии и калькуляторы по 20 категориям Wildberries и Ozon',
    description:
      'Справочник комиссий FBO/FBS, среднего процента выкупа и готовые онлайн-калькуляторы юнит-экономики по 20 популярным категориям WB и Ozon.',
    canonicalPath: '/categories/',
    activeNav: 'categories',
    bodyHtml: `
      <section class="section">
        <div class="container">
          <h1>Комиссии и калькуляторы по 20 категориям WB и Ozon</h1>
          <p class="muted mt-6">Выберите свою нишу, чтобы сразу открыть преднастроенный калькулятор с реальными комиссиями, процентом выкупа и советами.</p>
          <div class="table-scroll card pad mt-20">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Категория</th>
                  <th class="num">Комиссия WB</th>
                  <th class="num">Комиссия Ozon</th>
                  <th class="num">Средний выкуп</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${CATEGORIES.map(
                  (c) => `<tr>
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
