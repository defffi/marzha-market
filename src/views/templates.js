import { siteConfig } from '../../config/site.config.js';
import { CATEGORIES } from '../data/categories.js';
import { calculateUnitEconomics, WAREHOUSES } from '../lib/calc-engine.js';

export function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function fmtRub(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return 'Недостижимо';
  return `${Math.round(Number(n) || 0).toLocaleString('ru-RU')} ₽`;
}

export function fmtNum(n, digits = 1) {
  return (Number(n) || 0).toLocaleString('ru-RU', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function hrefPath(subPath) {
  const base = siteConfig.basePath.endsWith('/') ? siteConfig.basePath : `${siteConfig.basePath}/`;
  const clean = String(subPath || '').replace(/^\/+/, '');
  return clean ? `${base}${clean}` : base;
}

/**
 * Реклама в РФ обязана иметь токен erid (ФЗ «О рекламе», ст. 18.1).
 * Карточка показывается только если erid есть в ссылке или в подписи.
 */
export function hasErid(item) {
  if (!item) return false;
  return (
    /^[\w-]{6,}$/.test(String(item.erid || '').trim()) ||
    /[?&]erid=[\w-]+/i.test(item.url || '') ||
    /erid:\s*[\w-]+/i.test(item.tag || '')
  );
}

/** Ссылка и подпись с erid: если erid задан отдельным полем, дописываем его в url и tag. */
function withErid(item) {
  const erid = String(item.erid || '').trim();
  if (!erid) return { url: item.url, tag: item.tag };
  const url = /[?&]erid=/i.test(item.url) ? item.url : `${item.url}${item.url.includes('?') ? '&' : '?'}erid=${encodeURIComponent(erid)}`;
  const tag = /erid:/i.test(item.tag || '') ? item.tag : `${item.tag} · erid: ${erid}`;
  return { url, tag };
}

function isRenderableAffiliate(item) {
  return Boolean(item && item.enabled && item.url && hasErid(item));
}

export function renderAffiliateCard(key = 'wbBank') {
  const pref = siteConfig.affiliates[key];
  const fallback = Object.values(siteConfig.affiliates).find(isRenderableAffiliate);
  const item = isRenderableAffiliate(pref) ? pref : fallback;
  if (!item || !item.url) return '';
  const { url, tag } = withErid(item);

  // Официальный баннер рекламодателя (свои креативы/тексты по правилам оффера запрещены)
  if (item.banner) {
    const b = item.banner;
    return `
    <aside class="aff-banner no-print">
      <div class="aff-card__tag">${esc(tag)}</div>
      <a class="aff-banner__link" href="${esc(url)}" target="_blank" rel="noopener noreferrer sponsored">
        <picture>
          <source media="(min-width: 760px)" srcset="${esc(hrefPath(b.desktop.src))}" width="${b.desktop.w}" height="${b.desktop.h}">
          <img src="${esc(hrefPath(b.mobile.src))}" width="${b.mobile.w}" height="${b.mobile.h}" alt="${esc(b.alt)}" loading="lazy" decoding="async">
        </picture>
      </a>
    </aside>
  `;
  }

  return `
    <aside class="aff-card no-print">
      <div class="aff-card__tag">${esc(tag)}</div>
      <div class="aff-card__body">
        <div>
          <div class="aff-card__title">${esc(item.title)}</div>
          <p class="aff-card__desc">${esc(item.description)}</p>
        </div>
        <a class="btn btn-primary" href="${esc(url)}" target="_blank" rel="noopener noreferrer sponsored">${esc(item.cta)}</a>
      </div>
    </aside>
  `;
}

export function renderAdSlot(which) {
  if (!siteConfig.ads.enabled) return '';
  const id = which === 'top' ? siteConfig.ads.topBlockId : siteConfig.ads.bottomBlockId;
  if (!id) return '';
  return `<div class="ad-slot no-print" data-rtb-block="${esc(id)}"><div id="rtb_${esc(which)}"></div></div>`;
}

export function renderLayout({
  title,
  description,
  canonicalPath = '/',
  activeNav = '',
  jsonLd = null,
  bodyHtml = '',
  pageInit = {},
}) {
  const fullTitle = title.includes(siteConfig.brandName) ? title : `${title} — ${siteConfig.brandName}`;
  const canonicalUrl = `${siteConfig.siteUrl.replace(/\/+$/, '')}${canonicalPath}`;

  const ldScripts = (Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : [])
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`)
    .join('\n  ');

  const nav = [
    { id: 'home', href: hrefPath(''), label: 'Калькулятор' },
    { id: 'wb', href: hrefPath('wb/'), label: 'Wildberries' },
    { id: 'ozon', href: hrefPath('ozon/'), label: 'Ozon' },
    { id: 'compare', href: hrefPath('compare/'), label: 'WB vs Ozon' },
    { id: 'warehouses', href: hrefPath('warehouses/'), label: 'Склады' },
    { id: 'taxes', href: hrefPath('taxes/'), label: 'Налоги 2026' },
    { id: 'categories', href: hrefPath('categories/'), label: `Категории (${CATEGORIES.length})` },
  ];

  const clientBoot = {
    brandName: siteConfig.brandName,
    metrikaId: siteConfig.yandexMetrikaId,
    adsEnabled: siteConfig.ads.enabled,
    boostyUrl: siteConfig.boostyUrl,
    pageInit,
  };

  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  ${siteConfig.yandexVerification ? `<meta name="yandex-verification" content="${esc(siteConfig.yandexVerification)}">` : ''}
  ${siteConfig.googleVerification ? `<meta name="google-site-verification" content="${esc(siteConfig.googleVerification)}">` : ''}
  <meta property="og:type" content="website">
  <meta property="og:locale" content="ru_RU">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${esc(canonicalUrl)}">
  <link rel="icon" type="image/svg+xml" href="${hrefPath('favicon.svg')}">
  <link rel="stylesheet" href="${hrefPath('assets/styles.css')}">
  ${ldScripts}
</head>
<body>
  <header class="header no-print">
    <div class="container header__inner">
      <a class="brand" href="${hrefPath('')}">
        <span class="brand__badge">ММ</span>
        <span class="brand__info">
          <strong>${esc(siteConfig.brandName)}</strong>
          <small>Юнит-экономика WB · Ozon</small>
        </span>
      </a>
      <nav class="nav" aria-label="Навигация">
        ${nav
          .map((n) => `<a href="${n.href}" class="nav__link${activeNav === n.id ? ' is-active' : ''}">${esc(n.label)}</a>`)
          .join('')}
      </nav>
      <div class="header__right">
        <a href="${esc(siteConfig.boostyUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-accent">★ Поддержать</a>
        <button type="button" class="burger" id="burgerBtn" aria-label="Меню">☰</button>
      </div>
    </div>
    <div class="mobile-menu" id="mobileMenu" hidden>
      ${nav
        .map((n) => `<a href="${n.href}" class="mobile-menu__link${activeNav === n.id ? ' is-active' : ''}">${esc(n.label)}</a>`)
        .join('')}
    </div>
  </header>

  <main class="main">
    ${renderAdSlot('top')}
    ${bodyHtml}
    ${renderAdSlot('bottom')}
  </main>

  <footer class="footer no-print">
    <div class="container" style="margin-bottom:24px;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-radius:12px;background:#1e293b;border:1px solid #334155;">
        <div style="font-size:14px;line-height:1.45;color:#f1f5f9;">
          <strong style="color:#ffffff;">Наш блог в Яндекс.Дзене:</strong> разборы налогов ИП и НДС 2026–2027, коэффициентов складов WB/Ozon и реальной юнит-экономики без воды.
        </div>
        <a href="https://dzen.ru/id/6b2a25befd56aa1e209712de" target="_blank" rel="noopener" style="display:inline-block;padding:8px 14px;border-radius:8px;background:#2563eb;color:#ffffff;font-weight:600;font-size:13px;text-decoration:none;white-space:nowrap;">Читать и подписаться в Дзене →</a>
      </div>
    </div>
    <div class="container footer__grid">
      <div>
        <div class="footer__brand">${esc(siteConfig.brandName)}</div>
        <p class="footer__text">Бесплатный онлайн-калькулятор реальной прибыли и юнит-экономики для селлеров Wildberries и Ozon. Все расчёты идут локально в браузере без регистрации.</p>
      </div>
      <div>
        <div class="footer__head">Калькуляторы</div>
        <ul class="footer__list">
          <li><a href="${hrefPath('wb/')}">Калькулятор Wildberries</a></li>
          <li><a href="${hrefPath('ozon/')}">Калькулятор Ozon</a></li>
          <li><a href="${hrefPath('compare/')}">Сравнение WB vs Ozon</a></li>
          <li><a href="${hrefPath('price-finder/')}">Подбор цены под маржу</a></li>
          <li><a href="${hrefPath('warehouses/')}">Логистика WB и Ozon</a></li>
          <li><a href="${hrefPath('taxes/')}">Налоги селлера 2026 (УСН/НДС)</a></li>
          <li><a href="${hrefPath('ip-vs-samozanyatyy/')}">Самозанятый или ИП на МП</a></li>
        </ul>
      </div>
      <div>
        <div class="footer__head">Популярные категории</div>
        <ul class="footer__list">
          <li><a href="${hrefPath('categories/odezhda/')}">Одежда (выкуп 38%)</a></li>
          <li><a href="${hrefPath('categories/kosmetika-krasota/')}">Косметика и уход</a></li>
          <li><a href="${hrefPath('categories/tovary-dlya-doma/')}">Товары для дома</a></li>
          <li><a href="${hrefPath('categories/elektronika-aksessuary/')}">Электроника</a></li>
        </ul>
      </div>
      <div>
        <div class="footer__head">Полезно селлеру</div>
        <ul class="footer__list">
          <li><a href="https://dzen.ru/id/6b2a25befd56aa1e209712de" target="_blank" rel="noopener">Блог с разборами в Яндекс.Дзене</a></li>
          <li><a href="${esc(siteConfig.sisterProject.url)}" target="_blank" rel="noopener">${esc(siteConfig.sisterProject.label)}</a></li>
          <li><a href="${hrefPath('categories/')}">Все ${CATEGORIES.length} категорий и ниш</a></li>
          <li><a href="${hrefPath('privacy/')}">Конфиденциальность</a></li>
          <li><a href="mailto:${esc(siteConfig.contactEmail)}">${esc(siteConfig.contactEmail)}</a></li>
        </ul>
      </div>
    </div>
    <div class="container footer__bottom">
      <span>© ${siteConfig.year} ${esc(siteConfig.brandName)} · Расчёты носят справочный характер, уточняйте актуальные тарифы в ЛК маркетплейса.</span>
    </div>
  </footer>

  <div class="toast-stack no-print" id="toastStack"></div>
  <script>window.__MM_BOOT__ = ${JSON.stringify(clientBoot)};</script>
  <script type="module" src="${hrefPath('assets/app.js')}"></script>
</body>
</html>`;
}

export function renderCalculatorWidget({
  heading,
  lead,
  defaultMarketplace = 'wb',
  defaultCategorySlug = 'tovary-dlya-doma',
  showMarketplaceSwitch = true,
}) {
  return `
    <section class="calc-hero">
      <div class="container">
        <div class="calc-hero__top">
          <div>
            <span class="pill">Без регистрации · Формулы 2026 · Excel + PDF</span>
            <h1 class="mt-8">${esc(heading)}</h1>
            <p class="muted mt-6">${esc(lead)}</p>
          </div>
          ${
            showMarketplaceSwitch
              ? `<div class="mp-switch no-print" role="tablist">
                  <button type="button" class="mp-btn${defaultMarketplace === 'wb' ? ' is-wb' : ''}" data-set-mp="wb">Wildberries</button>
                  <button type="button" class="mp-btn${defaultMarketplace === 'ozon' ? ' is-ozon' : ''}" data-set-mp="ozon">Ozon</button>
                </div>`
              : ''
          }
        </div>

        <div class="calc-grid mt-20">
          <!-- Левая панель ввода -->
          <div class="card pad no-print">
            <div class="form-row-2">
              <div class="field">
                <label class="label" for="mmCategory">Категория товара (автокомиссия)</label>
                <select id="mmCategory" class="select">
                  ${CATEGORIES.map(
                    (c) =>
                      `<option value="${esc(c.slug)}"${c.slug === defaultCategorySlug ? ' selected' : ''}>${esc(c.shortName)} (WB ${c.wbCommFbo}% / Ozon ${c.ozonCommFbo}%)</option>`
                  ).join('')}
                </select>
              </div>
              <div class="field">
                <label class="label">Схема работы</label>
                <div class="seg-group">
                  <button type="button" class="seg-item is-active" data-set-scheme="fbo">FBO (склад МП)</button>
                  <button type="button" class="seg-item" data-set-scheme="fbs">FBS (свой склад)</button>
                </div>
              </div>
            </div>

            <div class="field mt-12">
              <label class="label" for="mmSkuName">Название товара (для таблицы и Excel)</label>
              <input type="text" id="mmSkuName" class="input" placeholder="Например: Органайзер для кухни 3 секции">
            </div>

            <div class="divider">Цена, закупка и партия</div>
            <div class="form-row-4">
              <div class="field">
                <label class="label" for="mmPrice">Цена продажи, ₽</label>
                <input type="number" id="mmPrice" class="input" min="0" step="10">
              </div>
              <div class="field">
                <label class="label" for="mmCost">Закупка, ₽</label>
                <input type="number" id="mmCost" class="input" min="0" step="10">
              </div>
              <div class="field">
                <label class="label" for="mmPack">Упаковка + ФФ, ₽</label>
                <input type="number" id="mmPack" class="input" min="0" step="5">
              </div>
              <div class="field">
                <label class="label" for="mmQty">Партия, шт.</label>
                <input type="number" id="mmQty" class="input" min="1" step="10" value="100">
              </div>
            </div>

            <div class="divider">Комиссия, склад и возвраты («покатушки»)</div>
            <div class="field mb-12">
              <label class="label" for="mmWarehousePreset">Быстрый выбор склада WB / условного сценария Ozon</label>
              <select id="mmWarehousePreset" class="select">
                <option value="custom">Свой коэффициент вручную</option>
                ${WAREHOUSES.map(
                  (w) =>
                    `<option value="${esc(w.id)}" data-coef="${w.coef}" data-mp="${w.mp}"${
                      w.id === (defaultMarketplace === 'ozon' ? 'ozon-il-norm' : 'wb-fbw-170') ? ' selected' : ''
                    }>${esc(w.name)} — ${esc(w.note)}</option>`
                ).join('')}
              </select>
            </div>
            <div class="form-row-4">
              <div class="field">
                <label class="label" for="mmComm">Комиссия, %</label>
                <input type="number" id="mmComm" class="input" min="0" max="60" step="0.5">
              </div>
              <div class="field">
                <label class="label" for="mmBuyout">Выкуп, % <span class="hint" title="Чем ниже выкуп, тем дороже реальная логистика на 1 проданную штуку">?</span></label>
                <input type="number" id="mmBuyout" class="input" min="5" max="100" step="1">
              </div>
              <div class="field">
                <label class="label" for="mmAcq">Эквайринг, %</label>
                <input type="number" id="mmAcq" class="input" min="0" max="10" step="0.1" value="1.5">
              </div>
              <div class="field">
                <label class="label" for="mmCoef">Коэф. склада</label>
                <input type="number" id="mmCoef" class="input" min="0.5" max="3" step="0.05" value="${defaultMarketplace === 'ozon' ? '1.0' : '1.7'}">
              </div>
            </div>

            <div class="form-row-4 mt-10">
              <div class="field">
                <label class="label" for="mmL">Длина, см</label>
                <input type="number" id="mmL" class="input" min="0.5" step="0.1">
              </div>
              <div class="field">
                <label class="label" for="mmW">Ширина, см</label>
                <input type="number" id="mmW" class="input" min="0.5" step="0.1">
              </div>
              <div class="field">
                <label class="label" for="mmH">Высота, см</label>
                <input type="number" id="mmH" class="input" min="0.5" step="0.1">
              </div>
              <div class="field">
                <label class="label" for="mmDays">Хранение, дн.</label>
                <input type="number" id="mmDays" class="input" min="0" step="1">
              </div>
            </div>

            <div class="divider">Реклама, брак и налоги</div>
            <div class="form-row-3">
              <div class="field">
                <label class="label" for="mmDrr">Реклама (ДРР), %</label>
                <input type="number" id="mmDrr" class="input" min="0" max="80" step="0.5">
              </div>
              <div class="field">
                <label class="label" for="mmDefect">Брак / потери, %</label>
                <input type="number" id="mmDefect" class="input" min="0" max="50" step="0.5" value="2">
              </div>
              <div class="field">
                <label class="label" for="mmTax">Налоговый режим</label>
                <select id="mmTax" class="select">
                  <option value="usn6">УСН Доходы 6%</option>
                  <option value="usn6_nds5">УСН 6% + НДС 5%</option>
                  <option value="usn6_nds7">УСН 6% + НДС 7%</option>
                  <option value="usn15">УСН Доходы − Расходы 15%</option>
                  <option value="usn15_nds5">УСН 15% + НДС 5%</option>
                  <option value="usn15_nds7">УСН 15% + НДС 7%</option>
                  <option value="npd4">Самозанятый (НПД 4%)</option>
                  <option value="npd6">Самозанятый (НПД 6%)</option>
                  <option value="none">Без налога</option>
                </select>
              </div>
            </div>

            <details class="adv-box mt-12">
              <summary>СПП и ручные тарифы логистики (для ранее зафиксированных поставок)</summary>
              <div class="form-row-3 mt-10">
                <div class="field">
                  <label class="label" for="mmSpp">Скидка СПП / площадки, %</label>
                  <input type="number" id="mmSpp" class="input" min="0" max="50" step="1" placeholder="напр. 20">
                </div>
                <div class="field">
                  <label class="label" for="mmCustomDelivery">Доставка до клиента вручную, ₽</label>
                  <input type="number" id="mmCustomDelivery" class="input" min="0" step="0.01" placeholder="авто по сетке WB/Ozon">
                </div>
                <div class="field">
                  <label class="label" for="mmCustomReturn">Обратная логистика возврата, ₽</label>
                  <input type="number" id="mmCustomReturn" class="input" min="0" step="0.01" placeholder="авто (база WB / Ozon)">
                </div>
              </div>
            </details>
          </div>

          <!-- Правая панель результатов -->
          <div class="results-col" id="mmResultsArea">
            <div class="card pad">
              <div class="kpi-grid">
                <div class="kpi-box" id="kpiProfitBox">
                  <span class="kpi-label">Чистая прибыль / шт.</span>
                  <strong class="kpi-val" id="resProfit">0 ₽</strong>
                </div>
                <div class="kpi-box">
                  <span class="kpi-label">Маржа</span>
                  <strong class="kpi-val" id="resMargin">0%</strong>
                </div>
                <div class="kpi-box">
                  <span class="kpi-label">ROI (на вложенное)</span>
                  <strong class="kpi-val" id="resRoi">0%</strong>
                </div>
                <div class="kpi-box">
                  <span class="kpi-label">Точка безубыточности</span>
                  <strong class="kpi-val" id="resBreakEven">0 ₽</strong>
                </div>
              </div>

              <div class="bar-wrap mt-16">
                <div class="small muted mb-6">Структура розничной цены (куда уходят деньги)</div>
                <div class="stacked-bar" id="resStackedBar"></div>
                <div class="bar-legend" id="resBarLegend"></div>
              </div>

              <table class="breakdown-table mt-16">
                <tbody id="resBreakdownBody"></tbody>
              </table>

              <div class="batch-box mt-16">
                <div>
                  <span class="small muted">Закупка партии (<span id="resQtyLabel">100</span> шт.)</span>
                  <strong id="resBatchInv">0 ₽</strong>
                </div>
                <div>
                  <span class="small muted">Выручка</span>
                  <strong id="resBatchRev">0 ₽</strong>
                </div>
                <div>
                  <span class="small muted">Чистая прибыль партии</span>
                  <strong id="resBatchProfit" class="accent">0 ₽</strong>
                </div>
              </div>

              <div class="quick-target mt-16 no-print">
                <span class="small muted">Хотите маржу <strong>25%</strong>? Нужная цена: <strong id="resPrice25">0 ₽</strong></span>
                <button type="button" class="btn btn-sm btn-outline" id="applyPrice25Btn">Применить цену</button>
              </div>

              <div class="actions-row mt-16 no-print">
                <button type="button" class="btn btn-primary" id="addToListBtn">+ В таблицу сравнения</button>
                <button type="button" class="btn btn-outline" id="exportExcelSingleBtn">📊 Excel (.xls)</button>
                <button type="button" class="btn btn-outline" id="exportPdfBtn">📄 PDF</button>
                <button type="button" class="btn btn-outline" id="copyTgBtn">💬 В Telegram</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Таблица сравнения сохранённых товаров -->
        <div class="card pad mt-20 no-print" id="savedAssortmentCard" hidden>
          <div class="row-between mb-12">
            <div>
              <h2>Таблица сравнения товаров (Ваш ассортимент)</h2>
              <p class="small muted">Сравните маржу и ROI разных артикулов и выгрузите всё одной таблицей Excel с формулами.</p>
            </div>
            <div class="actions-row">
              <button type="button" class="btn btn-sm btn-primary" id="exportAssortmentExcelBtn">📊 Скачать Excel-таблицу</button>
              <button type="button" class="btn btn-sm btn-ghost" id="clearAssortmentBtn">Очистить</button>
            </div>
          </div>
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Товар</th>
                  <th>МП</th>
                  <th class="num">Цена</th>
                  <th class="num">Закупка</th>
                  <th class="num">Комиссия + Логистика</th>
                  <th class="num">Прибыль / шт.</th>
                  <th class="num">Маржа</th>
                  <th class="num">ROI</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="assortmentBody"></tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  `;
}

export function renderCategorySeoExtras(cat) {
  const baseSample = {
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
  const wbSample = calculateUnitEconomics({
    ...baseSample,
    marketplace: 'wb',
    commissionPct: cat.wbCommFbo,
  });
  const ozonSample = calculateUnitEconomics({
    ...baseSample,
    marketplace: 'ozon',
    commissionPct: cat.ozonCommFbo,
  });

  const others = CATEGORIES.filter((c) => c.slug !== cat.slug).slice(0, 6);

  return `
    <section class="section">
      <div class="container">
        ${renderAffiliateCard('wbBank')}

        <div class="grid-2 mt-20">
          <div class="card pad">
            <h2>Пример сравнения WB vs Ozon для «${esc(cat.shortName)}»</h2>
            <p class="small muted mt-6">При цене ${fmtRub(cat.defaults.price)}, закупке ${fmtRub(cat.defaults.cost)}, выкупе ${cat.buyoutPct}%, налоге УСН 6%, WB FBW ×1.70 и Ozon условная база ×1.00:</p>
            <table class="data-table mt-12">
              <thead>
                <tr><th>Показатель</th><th class="num">Wildberries</th><th class="num">Ozon</th></tr>
              </thead>
              <tbody>
                <tr><td>Комиссия FBO</td><td class="num">${cat.wbCommFbo}% (${fmtRub(wbSample.commission)})</td><td class="num">${cat.ozonCommFbo}% (${fmtRub(ozonSample.commission)})</td></tr>
                <tr><td>Логистика с учётом выкупа ${cat.buyoutPct}%</td><td class="num">${fmtRub(wbSample.effectiveLogistics)}</td><td class="num">${fmtRub(ozonSample.effectiveLogistics)}</td></tr>
                <tr><td>Налог УСН 6% + ДРР ${cat.defaults.drr}%</td><td class="num">${fmtRub(wbSample.tax + wbSample.ads)}</td><td class="num">${fmtRub(ozonSample.tax + ozonSample.ads)}</td></tr>
                <tr><td><strong>Чистая прибыль / шт.</strong></td><td class="num"><strong>${fmtRub(wbSample.netProfit)} (${fmtNum(wbSample.marginPct)}%)</strong></td><td class="num"><strong>${fmtRub(ozonSample.netProfit)} (${fmtNum(ozonSample.marginPct)}%)</strong></td></tr>
              </tbody>
            </table>
          </div>

          <div class="card pad">
            <h2>Практические советы по категории</h2>
            <ul class="tips-list mt-12">
              ${cat.tips.map((t) => `<li>${esc(t)}</li>`).join('')}
            </ul>
            ${
              cat.faq?.length
                ? `<div class="mt-16">
                    <h3>Частые вопросы</h3>
                    ${cat.faq
                      .map(
                        (f) => `<details class="faq-item mt-8" open><summary>${esc(f.q)}</summary><p class="small muted mt-6">${esc(f.a)}</p></details>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
          </div>
        </div>

        <div class="mt-24">
          <h2>Другие категории маркетплейсов</h2>
          <div class="grid-3 mt-12">
            ${others
              .map(
                (o) => `<a href="${hrefPath(`categories/${o.slug}/`)}" class="card cat-card">
                  <strong>${esc(o.shortName)}</strong>
                  <span class="small muted">WB ${o.wbCommFbo}% · Ozon ${o.ozonCommFbo}% · выкуп ~${o.buyoutPct}%</span>
                </a>`
              )
              .join('')}
          </div>
        </div>
      </div>
    </section>
  `;
}
