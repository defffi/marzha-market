/**
 * Клиентский интерактив «МаржаМаркет»:
 * - Калькулятор WB / Ozon с живой диаграммой структуры цены
 * - Сравнение WB vs Ozon бок о бок
 * - Обратный подбор цены под целевую маржу и витринную скидку
 * - Таблица ассортимента (localStorage) + экспорт Excel (.xls с формулами) / PDF / Telegram
 */
import { CATEGORIES, getCategoryBySlug } from './categories.js';
import {
  calculateUnitEconomics,
  findPriceForMargin,
  solveMarginTarget,
  WAREHOUSES,
  calcVolumeLiters,
  estimateLogistics,
  compareTaxRegimes,
  TAX_YEAR_PRESETS,
  WB_DEFAULT_FBW_COEF_2026,
  OZON_TARIFFS_URL,
  getDefaultTaxYear,
  getVatExemptionTransition,
  RU_MONTHS_PREP,
  RU_MONTHS_GEN,
} from './calc-engine.js';

const BOOT = window.__MM_BOOT__ || {};
const ASSORTMENT_KEY = 'marzha_market_assortment_v1';

function fmtRub(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return 'Недостижимо';
  return `${Math.round(Number(n) || 0).toLocaleString('ru-RU')} ₽`;
}
function fmtRubExact(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '—';
  const v = Number(n);
  const hasCents = Math.abs(v - Math.round(v)) > 0.004;
  return `${v.toLocaleString('ru-RU', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  })} ₽`;
}
function fmtPct(n) {
  return `${(Number(n) || 0).toFixed(1)}%`;
}
function readNumInput(id, fallback = 0) {
  const el = document.getElementById(id);
  if (!el) return fallback;
  const raw = String(el.value ?? '').trim();
  if (raw === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}
function xmlEsc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function toast(msg) {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportRowsToExcel(rows, filename = 'unit_economics.xls') {
  const header = `
    <Row ss:Height="22">
      <Cell ss:StyleID="h"><Data ss:Type="String">Товар</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Площадка</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Цена, ₽</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Закупка+Упак., ₽</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Комиссия, ₽</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Логистика (с выкупом), ₽</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Реклама + Налог + Прочее, ₽</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Чистая прибыль/шт, ₽</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">Маржа, %</Data></Cell>
      <Cell ss:StyleID="h"><Data ss:Type="String">ROI, %</Data></Cell>
    </Row>`;

  const body = rows
    .map((r) => {
      const cogs = Math.round(r.cost + r.pack);
      const comm = Math.round(r.commission);
      const log = Math.round(r.effectiveLogistics + r.storageCost);
      const other = Math.round(r.ads + r.tax + r.acquiring + r.defect);
      const profit = Math.round(r.netProfit);
      return `<Row>
        <Cell ss:StyleID="c"><Data ss:Type="String">${xmlEsc(r.skuName || 'Товар')}</Data></Cell>
        <Cell ss:StyleID="c"><Data ss:Type="String">${r.marketplace === 'ozon' ? 'Ozon' : 'Wildberries'} (${r.scheme.toUpperCase()})</Data></Cell>
        <Cell ss:StyleID="m"><Data ss:Type="Number">${Math.round(r.price)}</Data></Cell>
        <Cell ss:StyleID="m"><Data ss:Type="Number">${cogs}</Data></Cell>
        <Cell ss:StyleID="m"><Data ss:Type="Number">${comm}</Data></Cell>
        <Cell ss:StyleID="m"><Data ss:Type="Number">${log}</Data></Cell>
        <Cell ss:StyleID="m"><Data ss:Type="Number">${other}</Data></Cell>
        <Cell ss:StyleID="mb" ss:Formula="=RC[-5]-RC[-4]-RC[-3]-RC[-2]-RC[-1]"><Data ss:Type="Number">${profit}</Data></Cell>
        <Cell ss:StyleID="p" ss:Formula="=IF(RC[-6]>0,RC[-1]/RC[-6],0)"><Data ss:Type="Number">${(r.marginPct / 100).toFixed(4)}</Data></Cell>
        <Cell ss:StyleID="p" ss:Formula="=IF(RC[-6]>0,RC[-2]/RC[-6],0)"><Data ss:Type="Number">${(r.roiPct / 100).toFixed(4)}</Data></Cell>
      </Row>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/></Style>
  <Style ss:ID="c"/>
  <Style ss:ID="m"><NumberFormat ss:Format="#,##0"/></Style>
  <Style ss:ID="mb"><Font ss:Bold="1" ss:Color="#059669"/><NumberFormat ss:Format="#,##0"/></Style>
  <Style ss:ID="p"><NumberFormat ss:Format="0.0%"/></Style>
 </Styles>
 <Worksheet ss:Name="Юнит-экономика">
  <Table>
   <Column ss:Width="180"/><Column ss:Width="105"/><Column ss:Width="80"/><Column ss:Width="95"/>
   <Column ss:Width="85"/><Column ss:Width="115"/><Column ss:Width="120"/><Column ss:Width="110"/><Column ss:Width="75"/><Column ss:Width="75"/>
   ${header}
   ${body}
  </Table>
 </Worksheet>
</Workbook>`;

  downloadBlob(new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }), filename);
  toast('Файл Excel (.xls с формулами) скачан');
}

// ===== 1. ОСНОВНОЙ КАЛЬКУЛЯТОР =====
function initCalculatorMode(pageInit) {
  const catSel = document.getElementById('mmCategory');
  if (!catSel) return;

  let state = {
    marketplace: pageInit.marketplace || 'wb',
    scheme: 'fbo',
    categorySlug: pageInit.categorySlug || 'tovary-dlya-doma',
    skuName: '',
    price: 1390,
    cost: 390,
    pack: 65,
    qty: 100,
    commissionPct: 21.5,
    buyoutPct: 86,
    acquiringPct: 1.5,
    warehouseCoef: pageInit.marketplace === 'ozon' ? 1.0 : WB_DEFAULT_FBW_COEF_2026,
    l: 28,
    w: 18,
    h: 10,
    storageDays: 22,
    drrPct: 10,
    defectPct: 2,
    taxMode: 'usn6',
    sppPct: 0,
    warehousePreset: pageInit.marketplace === 'ozon' ? 'ozon-il-norm' : 'wb-fbw-170',
    customDelivery: '',
    customReturn: '',
  };

  function applyCategoryDefaults(slug, keepUserPrice = false) {
    const cat = getCategoryBySlug(slug);
    if (!cat) return;
    state.categorySlug = slug;
    state.commissionPct =
      state.marketplace === 'ozon'
        ? state.scheme === 'fbs'
          ? cat.ozonCommFbs
          : cat.ozonCommFbo
        : state.scheme === 'fbs'
        ? cat.wbCommFbs
        : cat.wbCommFbo;
    state.buyoutPct = cat.buyoutPct;
    if (!keepUserPrice) {
      state.skuName = cat.shortName;
      state.price = cat.defaults.price;
      state.cost = cat.defaults.cost;
      state.pack = cat.defaults.pack;
      state.l = cat.defaults.l;
      state.w = cat.defaults.w;
      state.h = cat.defaults.h;
      state.drrPct = cat.defaults.drr;
      state.storageDays = cat.defaults.days;
    }
    syncInputs();
  }

  function syncInputs() {
    const set = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = v;
    };
    set('mmCategory', state.categorySlug);
    set('mmSkuName', state.skuName);
    set('mmPrice', state.price);
    set('mmCost', state.cost);
    set('mmPack', state.pack);
    set('mmQty', state.qty);
    set('mmComm', state.commissionPct);
    set('mmBuyout', state.buyoutPct);
    set('mmAcq', state.acquiringPct);
    set('mmCoef', state.warehouseCoef);
    set('mmL', state.l);
    set('mmW', state.w);
    set('mmH', state.h);
    set('mmDays', state.storageDays);
    set('mmDrr', state.drrPct);
    set('mmDefect', state.defectPct);
    set('mmTax', state.taxMode);
    set('mmSpp', state.sppPct || '');
    set('mmWarehousePreset', state.warehousePreset || 'custom');
    set('mmCustomDelivery', state.customDelivery);
    set('mmCustomReturn', state.customReturn);

    document.querySelectorAll('[data-set-mp]').forEach((b) => {
      b.classList.remove('is-wb', 'is-ozon');
      if (b.dataset.setMp === state.marketplace) {
        b.classList.add(state.marketplace === 'ozon' ? 'is-ozon' : 'is-wb');
      }
    });
    document.querySelectorAll('[data-set-scheme]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.setScheme === state.scheme);
    });
  }

  let lastResult = null;
  let lastPrice25 = 0;

  function render() {
    const res = calculateUnitEconomics(state);
    lastResult = res;
    const solved25 = solveMarginTarget(state, 25);
    lastPrice25 = solved25.price;

    const profitBox = document.getElementById('kpiProfitBox');
    profitBox.classList.remove('is-good', 'is-warn', 'is-bad');
    if (res.netProfit < 0) profitBox.classList.add('is-bad');
    else if (res.marginPct < 15) profitBox.classList.add('is-warn');
    else profitBox.classList.add('is-good');

    document.getElementById('resProfit').textContent = fmtRub(res.netProfit);
    document.getElementById('resMargin').textContent = fmtPct(res.marginPct);
    document.getElementById('resRoi').textContent = fmtPct(res.roiPct);
    document.getElementById('resBreakEven').textContent = fmtRub(res.breakEvenPrice);
    const price25El = document.getElementById('resPrice25');
    const apply25Btn = document.getElementById('applyPrice25Btn');
    if (solved25.reachable && lastPrice25 !== null) {
      price25El.textContent = fmtRub(lastPrice25);
      if (apply25Btn) apply25Btn.hidden = false;
    } else {
      price25El.textContent = `недостижима (потолок ${fmtPct(solved25.maxMarginPct)})`;
      if (apply25Btn) apply25Btn.hidden = true;
    }

    document.getElementById('resQtyLabel').textContent = String(res.qty);
    document.getElementById('resBatchInv').textContent = fmtRub(res.batchInvestment);
    document.getElementById('resBatchRev').textContent = fmtRub(res.batchRevenue);
    document.getElementById('resBatchProfit').textContent = fmtRub(res.batchProfit);

    // Визуальная структура цены
    const base = Math.max(1, res.price);
    const segments = [
      { label: 'Закупка + упак.', val: res.cost + res.pack, color: '#64748b' },
      { label: 'Комиссия МП', val: res.commission, color: '#8b5cf6' },
      { label: 'Логистика + возвраты', val: res.effectiveLogistics + res.storageCost + res.acquiring, color: '#f59e0b' },
      { label: 'Реклама + налог', val: res.ads + res.tax + res.defect, color: '#ef4444' },
      { label: 'Чистая прибыль', val: Math.max(0, res.netProfit), color: '#10b981' },
    ];
    const barEl = document.getElementById('resStackedBar');
    const legEl = document.getElementById('resBarLegend');
    barEl.innerHTML = segments
      .map((s) => `<div class="bar-seg" style="width:${Math.min(100, (s.val / base) * 100).toFixed(1)}%;background:${s.color};" title="${s.label}: ${fmtRub(s.val)}"></div>`)
      .join('');
    legEl.innerHTML = segments
      .map((s) => `<span class="legend-item"><span class="legend-dot" style="background:${s.color}"></span>${s.label} (${Math.round((s.val / base) * 100)}%)</span>`)
      .join('');

    const rows = [
      ...(res.sppPct > 0
        ? [
            [
              `Цена для покупателя на витрине (СПП ${res.sppPct}%)`,
              `<strong>${fmtRub(res.buyerPriceWithSpp)}</strong>`,
              `Ваша цена селлера: ${fmtRub(res.price)} (скидку СПП финансирует площадка)`,
            ],
          ]
        : []),
      ['Закупка + упаковка / ФФ', `${fmtRub(res.cost + res.pack)}`, `Закупка ${fmtRub(res.cost)} + упаковка ${fmtRub(res.pack)}`],
      [`Комиссия ${res.marketplace === 'ozon' ? 'Ozon' : 'Wildberries'} (${state.commissionPct}%)`, fmtRub(res.commission), ''],
      [
        `Логистика с учётом выкупа ${state.buyoutPct}% (×${Number(state.warehouseCoef || 1).toFixed(2)})`,
        fmtRub(res.effectiveLogistics),
        `Объём ${res.volumeLiters} л · вперёд ${fmtRubExact(res.deliveryToClient)}${res.marketplace === 'ozon' && !state.customDelivery ? ` (вкл. до ПВЗ ${fmtRubExact(res.lastMile)})` : ''} · возврат ${fmtRubExact(res.returnDelivery)} · покатушки +${fmtRub(res.returnOverhead)}`,
      ],
      ['Хранение + эквайринг', fmtRub(res.storageCost + res.acquiring), `Хранение (${state.storageDays} дн.) ${fmtRub(res.storageCost)} + эквайринг ${fmtRub(res.acquiring)}`],
      [`Реклама ДРР (${state.drrPct}%) + брак (${state.defectPct}%)`, fmtRub(res.ads + res.defect), ''],
      [`Налог (${res.taxLabel})`, fmtRub(res.tax), ''],
      ['К перечислению от маркетплейса на счёт', `<strong>${fmtRub(res.payoutFromMp)}</strong>`, 'Цена минус комиссия, логистика, хранение и эквайринг'],
    ];

    document.getElementById('resBreakdownBody').innerHTML = rows
      .map(
        ([k, v, sub]) => `<tr>
          <td>${k}${sub ? `<div class="sub-note">${sub}</div>` : ''}</td>
          <td class="num">${v}</td>
        </tr>`
      )
      .join('');
  }

  function loadAssortment() {
    try {
      return JSON.parse(localStorage.getItem(ASSORTMENT_KEY) || '[]');
    } catch {
      return [];
    }
  }
  function saveAssortment(list) {
    localStorage.setItem(ASSORTMENT_KEY, JSON.stringify(list.slice(0, 30)));
  }
  function renderAssortment() {
    const card = document.getElementById('savedAssortmentCard');
    const body = document.getElementById('assortmentBody');
    if (!card || !body) return;
    const list = loadAssortment();
    card.hidden = list.length === 0;
    body.innerHTML = list
      .map(
        (r, i) => `<tr>
          <td><strong>${r.skuName || 'Товар'}</strong></td>
          <td>${r.marketplace === 'ozon' ? 'Ozon' : 'WB'} (${r.scheme.toUpperCase()})</td>
          <td class="num">${fmtRub(r.price)}</td>
          <td class="num">${fmtRub(r.cost + r.pack)}</td>
          <td class="num">${fmtRub(r.commission + r.effectiveLogistics)}</td>
          <td class="num" style="color:${r.netProfit >= 0 ? '#059669' : '#dc2626'};font-weight:700;">${fmtRub(r.netProfit)}</td>
          <td class="num">${fmtPct(r.marginPct)}</td>
          <td class="num">${fmtPct(r.roiPct)}</td>
          <td class="num"><button type="button" class="btn btn-sm btn-ghost" data-del-sku="${i}">✕</button></td>
        </tr>`
      )
      .join('');
  }

  // Bindings
  applyCategoryDefaults(state.categorySlug, false);
  render();
  renderAssortment();

  catSel.addEventListener('change', (e) => {
    applyCategoryDefaults(e.target.value, false);
    render();
  });

  document.querySelectorAll('[data-set-mp]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.marketplace = btn.dataset.setMp;
      const curWh = WAREHOUSES.find((w) => w.id === state.warehousePreset);
      if (curWh && curWh.mp !== state.marketplace) {
        state.warehousePreset =
          state.marketplace === 'ozon'
            ? 'ozon-il-norm'
            : state.scheme === 'fbo'
            ? 'wb-fbw-170'
            : 'wb-base';
        state.warehouseCoef =
          state.marketplace === 'wb' && state.scheme === 'fbo' ? WB_DEFAULT_FBW_COEF_2026 : 1.0;
      }
      applyCategoryDefaults(state.categorySlug, true);
      render();
    });
  });

  document.querySelectorAll('[data-set-scheme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.scheme = btn.dataset.setScheme;
      if (state.marketplace === 'wb') {
        if (state.scheme === 'fbo' && state.warehousePreset === 'wb-base') {
          state.warehousePreset = 'wb-fbw-170';
          state.warehouseCoef = WB_DEFAULT_FBW_COEF_2026;
        } else if (state.scheme === 'fbs' && state.warehousePreset === 'wb-fbw-170') {
          state.warehousePreset = 'wb-base';
          state.warehouseCoef = 1.0;
        }
      }
      applyCategoryDefaults(state.categorySlug, true);
      render();
    });
  });

  const numBindings = [
    ['mmPrice', 'price'],
    ['mmCost', 'cost'],
    ['mmPack', 'pack'],
    ['mmQty', 'qty'],
    ['mmComm', 'commissionPct'],
    ['mmBuyout', 'buyoutPct'],
    ['mmAcq', 'acquiringPct'],
    ['mmCoef', 'warehouseCoef'],
    ['mmL', 'l'],
    ['mmW', 'w'],
    ['mmH', 'h'],
    ['mmDays', 'storageDays'],
    ['mmDrr', 'drrPct'],
    ['mmDefect', 'defectPct'],
  ];
  for (const [id, key] of numBindings) {
    document.getElementById(id)?.addEventListener('input', (e) => {
      state[key] = Number(e.target.value) || 0;
      if (id === 'mmCoef') {
        state.warehousePreset = 'custom';
        const presetEl = document.getElementById('mmWarehousePreset');
        if (presetEl) presetEl.value = 'custom';
      }
      render();
    });
  }
  document.getElementById('mmWarehousePreset')?.addEventListener('change', (e) => {
    const val = e.target.value;
    state.warehousePreset = val;
    const found = WAREHOUSES.find((w) => w.id === val);
    if (found) {
      state.warehouseCoef = found.coef;
      const coefEl = document.getElementById('mmCoef');
      if (coefEl) coefEl.value = found.coef;
      if (found.mp !== state.marketplace && document.querySelector(`[data-set-mp="${found.mp}"]`)) {
        state.marketplace = found.mp;
        applyCategoryDefaults(state.categorySlug, true);
      }
    }
    render();
  });
  document.getElementById('mmSpp')?.addEventListener('input', (e) => {
    state.sppPct = Math.max(0, Math.min(50, Number(e.target.value) || 0));
    render();
  });
  document.getElementById('mmSkuName')?.addEventListener('input', (e) => {
    state.skuName = e.target.value;
  });
  document.getElementById('mmTax')?.addEventListener('change', (e) => {
    state.taxMode = e.target.value;
    render();
  });
  document.getElementById('mmCustomDelivery')?.addEventListener('input', (e) => {
    state.customDelivery = e.target.value;
    render();
  });
  document.getElementById('mmCustomReturn')?.addEventListener('input', (e) => {
    state.customReturn = e.target.value;
    render();
  });

  document.getElementById('applyPrice25Btn')?.addEventListener('click', () => {
    if (lastPrice25 === null) return;
    state.price = lastPrice25;
    document.getElementById('mmPrice').value = lastPrice25;
    render();
    toast(`Установлена цена ${fmtRub(lastPrice25)} под маржу 25%`);
  });

  document.getElementById('addToListBtn')?.addEventListener('click', () => {
    if (!lastResult) return;
    const list = loadAssortment();
    list.unshift({ ...lastResult, skuName: state.skuName || 'Товар без названия' });
    saveAssortment(list);
    renderAssortment();
    toast('Товар добавлен в таблицу сравнения ниже');
  });

  document.getElementById('assortmentBody')?.addEventListener('click', (e) => {
    const btn = e.target.closest?.('[data-del-sku]');
    if (!btn) return;
    const list = loadAssortment();
    list.splice(Number(btn.dataset.delSku), 1);
    saveAssortment(list);
    renderAssortment();
  });

  document.getElementById('clearAssortmentBtn')?.addEventListener('click', () => {
    localStorage.removeItem(ASSORTMENT_KEY);
    renderAssortment();
  });

  document.getElementById('exportExcelSingleBtn')?.addEventListener('click', () => {
    if (!lastResult) return;
    exportRowsToExcel([{ ...lastResult, skuName: state.skuName || 'Товар' }], 'marzha_raschet.xls');
  });

  document.getElementById('exportAssortmentExcelBtn')?.addEventListener('click', () => {
    const list = loadAssortment();
    if (!list.length) return;
    exportRowsToExcel(list, 'marzha_assortiment.xls');
  });

  document.getElementById('exportPdfBtn')?.addEventListener('click', () => window.print());

  document.getElementById('copyTgBtn')?.addEventListener('click', async () => {
    if (!lastResult) return;
    const r = lastResult;
    const text = [
      `📊 Расчёт юнит-экономики (${r.marketplace === 'ozon' ? 'Ozon' : 'Wildberries'} ${r.scheme.toUpperCase()})`,
      `Товар: ${state.skuName || 'Без названия'}`,
      `Цена продажи: ${fmtRub(r.price)} | Закупка + упак.: ${fmtRub(r.cost + r.pack)}`,
      `Комиссия: ${fmtRub(r.commission)} | Логистика (выкуп ${state.buyoutPct}%): ${fmtRub(r.effectiveLogistics)}`,
      `Реклама ДРР: ${fmtRub(r.ads)} | Налог (${r.taxLabel}): ${fmtRub(r.tax)}`,
      `💰 Чистая прибыль / шт: ${fmtRub(r.netProfit)} (Маржа ${fmtPct(r.marginPct)}, ROI ${fmtPct(r.roiPct)})`,
      `📦 Партия ${r.qty} шт → Прибыль: ${fmtRub(r.batchProfit)}`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    toast('Сводка скопирована для Telegram');
  });
}

// ===== 2. СРАВНЕНИЕ WB VS OZON =====
function initCompareMode() {
  const catSel = document.getElementById('cmpCategory');
  if (!catSel) return;

  function renderCompare() {
    const cat = getCategoryBySlug(catSel.value) || CATEGORIES[0];
    const shared = {
      scheme: 'fbo',
      price: Math.max(0, readNumInput('cmpPrice', 0)),
      cost: Math.max(0, readNumInput('cmpCost', 0)),
      pack: Math.max(0, readNumInput('cmpPack', 0)),
      buyoutPct: Math.max(5, Math.min(100, readNumInput('cmpBuyout', 80))),
      drrPct: Math.max(0, readNumInput('cmpDrr', 10)),
      l: Math.max(1, readNumInput('cmpL', 25)),
      w: Math.max(1, readNumInput('cmpW', 18)),
      h: Math.max(1, readNumInput('cmpH', 9)),
      taxMode: document.getElementById('cmpTax').value || 'usn6',
    };

    const wb = calculateUnitEconomics({ ...shared, marketplace: 'wb', commissionPct: cat.wbCommFbo });
    const ozon = calculateUnitEconomics({ ...shared, marketplace: 'ozon', commissionPct: cat.ozonCommFbo });

    const diff = Math.abs(Math.round(wb.netProfit - ozon.netProfit));
    const winnerEl = document.getElementById('cmpWinnerBanner');
    if (diff < 5) {
      winnerEl.textContent = 'Ничья: обе площадки дают практически одинаковую прибыль по этому товару.';
    } else if (wb.netProfit > ozon.netProfit) {
      winnerEl.textContent = `🏆 Wildberries выгоднее на +${fmtRub(diff)} с каждой проданной штуки (на партии 100 шт. разница ${fmtRub(diff * 100)})`;
    } else {
      winnerEl.textContent = `🏆 Ozon выгоднее на +${fmtRub(diff)} с каждой проданной штуки (на партии 100 шт. разница ${fmtRub(diff * 100)})`;
    }

    const cardHtml = (title, color, r, commPct) => `
      <div class="card pad" style="border-top:4px solid ${color};">
        <div class="row-between">
          <h2>${title}</h2>
          <strong style="font-size:1.35rem;color:${r.netProfit >= 0 ? '#059669' : '#dc2626'}">${fmtRub(r.netProfit)} / шт.</strong>
        </div>
        <div class="small muted mt-6">Маржа: <strong>${fmtPct(r.marginPct)}</strong> · ROI: <strong>${fmtPct(r.roiPct)}</strong> · Безубыток: <strong>${fmtRub(r.breakEvenPrice)}</strong></div>
        <table class="breakdown-table mt-12">
          <tr><td>Комиссия FBO (${commPct}%)</td><td class="num">${fmtRub(r.commission)}</td></tr>
          <tr><td>Логистика с выкупом (${shared.buyoutPct}%)</td><td class="num">${fmtRub(r.effectiveLogistics)}</td></tr>
          <tr><td>Хранение + эквайринг</td><td class="num">${fmtRub(r.storageCost + r.acquiring)}</td></tr>
          <tr><td>Реклама ДРР (${shared.drrPct}%) + брак</td><td class="num">${fmtRub(r.ads + r.defect)}</td></tr>
          <tr><td>Налог (${r.taxLabel})</td><td class="num">${fmtRub(r.tax)}</td></tr>
          <tr><td><strong>На счёт от МП</strong></td><td class="num"><strong>${fmtRub(r.payoutFromMp)}</strong></td></tr>
        </table>
      </div>
    `;

    document.getElementById('cmpResultsGrid').innerHTML =
      cardHtml('Wildberries (FBO)', '#8b1fa9', wb, cat.wbCommFbo) +
      cardHtml('Ozon (FBO)', '#005bff', ozon, cat.ozonCommFbo);
  }

  catSel.addEventListener('change', () => {
    const cat = getCategoryBySlug(catSel.value);
    if (cat) {
      document.getElementById('cmpPrice').value = cat.defaults.price;
      document.getElementById('cmpCost').value = cat.defaults.cost;
      document.getElementById('cmpPack').value = cat.defaults.pack;
      document.getElementById('cmpBuyout').value = cat.buyoutPct;
      document.getElementById('cmpDrr').value = cat.defaults.drr;
      document.getElementById('cmpL').value = cat.defaults.l;
      document.getElementById('cmpW').value = cat.defaults.w;
      document.getElementById('cmpH').value = cat.defaults.h;
    }
    renderCompare();
  });

  ['cmpPrice', 'cmpCost', 'cmpPack', 'cmpBuyout', 'cmpDrr', 'cmpL', 'cmpW', 'cmpH', 'cmpTax'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderCompare);
  });
  renderCompare();
}

// ===== 3. ОБРАТНЫЙ ПОДБОР ЦЕНЫ =====
function initPriceFinderMode() {
  const catSel = document.getElementById('pfCategory');
  if (!catSel) return;

  function renderPf() {
    const mp = document.getElementById('pfMp').value;
    const cat = getCategoryBySlug(catSel.value) || CATEGORIES[0];
    const targetMargin = Math.max(1, Math.min(95, readNumInput('pfTargetMargin', 25)));
    const discountShow = Math.max(0, Math.min(85, readNumInput('pfDiscountShow', 45)));

    const baseInput = {
      marketplace: mp,
      scheme: 'fbo',
      cost: Math.max(0, readNumInput('pfCost', 0)),
      pack: Math.max(0, readNumInput('pfPack', 0)),
      buyoutPct: Math.max(5, Math.min(100, readNumInput('pfBuyout', 85))),
      drrPct: Math.max(0, readNumInput('pfDrr', 10)),
      commissionPct: mp === 'ozon' ? cat.ozonCommFbo : cat.wbCommFbo,
      l: cat.defaults.l,
      w: cat.defaults.w,
      h: cat.defaults.h,
      taxMode: document.getElementById('pfTax').value || 'usn6',
    };

    const solved = solveMarginTarget(baseInput, targetMargin);
    const breakEvenProbe = calculateUnitEconomics({ ...baseInput, price: 1000 });

    if (!solved.reachable || solved.price === null) {
      const pctDeductions = Math.max(0, 100 - solved.maxMarginPct).toFixed(1);
      const safeHint = Math.max(1, Math.floor(solved.maxMarginPct - 1));
      document.getElementById('pfOutputGrid').innerHTML = `
        <div class="card pad" style="border-top:4px solid #dc2626;">
          <span class="small muted">Точка безубыточности (0 ₽)</span>
          <div class="kpi-val mt-6" style="color:#dc2626;">${fmtRub(breakEvenProbe.breakEvenPrice)}</div>
          <p class="small muted mt-6">${
            breakEvenProbe.breakEvenPrice === null
              ? 'Даже точка 0 ₽ недостижима: % комиссии, рекламы и налога превышают 100% цены.'
              : 'Ниже этой цены вы работаете в минус. Не опускайтесь ниже даже в распродажах.'
          }</p>
        </div>
        <div class="card pad" style="border-top:4px solid #d97706;grid-column:span 2;background:#fffbeb;">
          <span class="small muted">Цель недостижима</span>
          <div class="kpi-val mt-6" style="color:#b45309;font-size:1.25rem;">Маржа ${targetMargin}% математически недостижима</div>
          <p class="small muted mt-6">Процентные удержания от цены (комиссия площадки + эквайринг + реклама ДРР + налог) уже забирают <strong>${pctDeductions}%</strong> от любой цены продажи, поэтому теоретический потолок маржинальности составляет <strong>${fmtPct(solved.maxMarginPct)}</strong>. Снизьте ДРР рекламы или укажите желаемую маржу до <strong>${safeHint}%</strong>.</p>
        </div>
      `;
      return;
    }

    const recPrice = solved.price;
    const res = calculateUnitEconomics({ ...baseInput, price: recPrice });
    const crossedOutPrice = discountShow > 0 ? Math.ceil(recPrice / (1 - discountShow / 100) / 10) * 10 : recPrice;

    document.getElementById('pfOutputGrid').innerHTML = `
      <div class="card pad" style="border-top:4px solid #dc2626;">
        <span class="small muted">Точка безубыточности (0 ₽)</span>
        <div class="kpi-val mt-6" style="color:#dc2626;">${fmtRub(res.breakEvenPrice)}</div>
        <p class="small muted mt-6">Ниже этой цены вы работаете в минус. Не опускайтесь ниже даже в распродажах.</p>
      </div>
      <div class="card pad" style="border-top:4px solid #059669;">
        <span class="small muted">Рекомендуемая цена продажи (маржа ${targetMargin}%)</span>
        <div class="kpi-val mt-6" style="color:#059669;">${fmtRub(recPrice)}</div>
        <p class="small muted mt-6">Фактическая маржа: <strong>${fmtPct(res.marginPct)}</strong> · Прибыль: <strong>${fmtRub(res.netProfit)} / шт.</strong> · ROI: <strong>${fmtPct(res.roiPct)}</strong>.</p>
      </div>
      <div class="card pad" style="border-top:4px solid #4f46e5;">
        <span class="small muted">${
          discountShow > 0 ? `«Перечёркнутая» цена до скидки ${discountShow}%` : 'Цена без витринной скидки (0%)'
        }</span>
        <div class="kpi-val mt-6" style="color:#4f46e5;">${fmtRub(crossedOutPrice)}</div>
        <p class="small muted mt-6">${
          discountShow > 0
            ? `Укажите эту цену в ЛК маркетплейса и поставьте скидку ${discountShow}% → на витрине будет ${fmtRub(recPrice)}.`
            : `Скидка 0% — цена до скидки совпадает с рекомендуемой ценой продажи ${fmtRub(recPrice)}.`
        }</p>
      </div>
    `;
  }

  ['pfMp', 'pfCategory', 'pfTax', 'pfCost', 'pfPack', 'pfBuyout', 'pfDrr', 'pfTargetMargin', 'pfDiscountShow'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderPf);
  });
  renderPf();
}

// ===== МЕТРИКА, РСЯ И МОБИЛЬНОЕ МЕНЮ =====
function initCommon() {
  const burger = document.getElementById('burgerBtn');
  const menu = document.getElementById('mobileMenu');
  burger?.addEventListener('click', () => {
    if (menu) menu.hidden = !menu.hidden;
  });

  const catSearch = document.getElementById('catSearchInput');
  if (catSearch) {
    catSearch.addEventListener('input', () => {
      const q = catSearch.value.trim().toLowerCase();
      document.querySelectorAll('#catCatalogBody tr[data-cat-search]').forEach((tr) => {
        const hay = tr.getAttribute('data-cat-search') || '';
        tr.hidden = Boolean(q && !hay.includes(q));
      });
    });
  }

  const mId = Number(BOOT.metrikaId);
  if (mId > 0) {
    window.ym =
      window.ym ||
      function (...args) {
        (window.ym.a = window.ym.a || []).push(args);
      };
    window.ym.l = Date.now();
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(s);
    window.ym(mId, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: true });
  }

  if (BOOT.adsEnabled) {
    const slots = document.querySelectorAll('.ad-slot[data-rtb-block]');
    if (slots.length) {
      window.yaContextCb = window.yaContextCb || [];
      const rs = document.createElement('script');
      rs.async = true;
      rs.src = 'https://yandex.ru/ads/system/context.js';
      document.head.appendChild(rs);
      slots.forEach((slot) => {
        const blockId = slot.getAttribute('data-rtb-block');
        const inner = slot.firstElementChild;
        if (blockId && inner?.id) {
          window.yaContextCb.push(() => {
            window.Ya?.Context?.AdvManager?.render({ blockId, renderTo: inner.id });
          });
        }
      });
    }
  }
}

// ===== 4. КАЛЬКУЛЯТОР ЛОГИСТИКИ WB FBW И УСЛОВНЫХ СЦЕНАРИЕВ OZON =====
function initWarehousesMode() {
  const body = document.getElementById('whTableBody');
  if (!body) return;

  function renderWh() {
    const l = Math.max(0.5, readNumInput('whL', 28));
    const w = Math.max(0.5, readNumInput('whW', 18));
    const h = Math.max(0.5, readNumInput('whH', 10));
    const price = Math.max(10, readNumInput('whPrice', 1590));
    const buyout = Math.max(10, Math.min(100, readNumInput('whBuyout', 80)));
    const qty = Math.max(1, readNumInput('whQty', 100));

    const vol = calcVolumeLiters(l, w, h);
    const p = buyout / 100;
    const sumEl = document.getElementById('whVolumeSummary');
    if (sumEl) {
      sumEl.innerHTML = `Объём коробки: <strong>${vol} л</strong> (${l}×${w}×${h} см) · Выкуп: <strong>${buyout}%</strong>`;
    }

    const wbStd = estimateLogistics({ marketplace: 'wb', scheme: 'fbo', volumeLiters: vol, price, warehouseCoef: WB_DEFAULT_FBW_COEF_2026 });
    const wbStdEff = (wbStd.delivery + (1 - p) * wbStd.returnCost) / p;

    const renderGroup = (items, isScenario) =>
      items
        .map((wh) => {
          const est = estimateLogistics({ marketplace: wh.mp, scheme: 'fbo', volumeLiters: vol, price, warehouseCoef: wh.coef });
          const eff = Math.round((est.delivery + (1 - p) * est.returnCost) / p);
          const stor = Math.round(est.storagePerDay * 25);
          const diffBatch = Math.round((eff - wbStdEff) * qty);
          const diffStr =
            wh.id === 'wb-fbw-170'
              ? 'единый стандарт FBW'
              : isScenario
              ? `${diffBatch > 0 ? '+' : diffBatch < 0 ? '−' : ''}${fmtRub(Math.abs(diffBatch))} (сценарий)`
              : diffBatch < 0
              ? `−${fmtRub(Math.abs(diffBatch))} дешевле FBW`
              : diffBatch > 0
              ? `+${fmtRub(diffBatch)} дороже FBW`
              : 'как WB FBW ×1.70';
          const diffColor =
            wh.id === 'wb-fbw-170' || isScenario
              ? '#52607a'
              : diffBatch < 0
              ? '#059669'
              : diffBatch > 0
              ? '#dc2626'
              : '#52607a';
          return `<tr>
            <td><strong>${wh.name}</strong><div class="small muted">${wh.note}</div></td>
            <td class="num">×${wh.coef.toFixed(2)}</td>
            <td class="num">${fmtRubExact(est.delivery)}<div class="small muted">возврат ${fmtRubExact(est.returnCost)}</div></td>
            <td class="num"><strong>${fmtRub(eff)}</strong></td>
            <td class="num">${fmtRub(stor)}</td>
            <td class="num" style="color:${diffColor};font-weight:600;">${diffStr}</td>
          </tr>`;
        })
        .join('');

    const currentItems = WAREHOUSES.filter((wh) => wh.kind === 'current');
    const ozonScenarioItems = WAREHOUSES.filter((wh) => wh.kind === 'ozon-scenario');
    const scenarioItems = WAREHOUSES.filter((wh) => wh.kind === 'scenario');

    body.innerHTML =
      `<tr><td colspan="6" style="background:#eef2ff;font-weight:700;color:#1e3a8a;">Актуальный тариф 2026: единый WB FBW ×1.70</td></tr>` +
      renderGroup(currentItems, false) +
      `<tr><td colspan="6" style="background:#fff7ed;font-weight:700;color:#9a3412;">Условные сценарии Ozon (моделирование, не официальные тарифы) · <a href="${OZON_TARIFFS_URL}" target="_blank" rel="noopener">актуальные таблицы маршрутов Ozon →</a></td></tr>` +
      renderGroup(ozonScenarioItems, true) +
      `<tr><td colspan="6" style="background:#f8fafc;font-weight:700;color:#475569;">Исторические и пользовательские коэффициенты WB (для старых фиксаций и моделирования — не текущие тарифы новых FBW)</td></tr>` +
      renderGroup(scenarioItems, true);
  }

  ['whL', 'whW', 'whH', 'whPrice', 'whBuyout', 'whQty'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderWh);
  });
  renderWh();
}

// ===== 5. КАЛЬКУЛЯТОР НАЛОГОВ СЕЛЛЕРА 2026–2027 =====
const SINGLE_RATE_CAVEAT =
  'Расчёт — сценарий с одной ставкой на весь год: переход на НДС и между ставками НДС в течение года не моделируется.';

// Текст о месяце потери освобождения от НДС (НДС — с 1-го числа месяца, следующего за месяцем превышения)
function vatTransitionText(tr, rev, vatFreeLimit) {
  if (!tr || tr.status !== 'mid_year') return '';
  const head = `При равномерных продажах ${fmtRub(rev)}/мес порог освобождения от НДС (${fmtRub(vatFreeLimit)}) превышается в ${RU_MONTHS_PREP[tr.exceedMonth - 1]} ${tr.year} г. (накопленный доход ${fmtRub(tr.cumulativeAtExceed)}) — НДС начисляется с 1 ${RU_MONTHS_GEN[tr.vatFromMonth - 1]} ${tr.vatFromYear} г.`;
  return tr.vatMonths === 0
    ? `${head}, поэтому весь ${tr.year} год фактически проходит на УСН без НДС.`
    : `${head}: ${tr.exemptMonths} мес. без НДС и ${tr.vatMonths} мес. с НДС.`;
}

function applyDefaultTaxYear(selectId, onChange) {
  const el = document.getElementById(selectId);
  const def = getDefaultTaxYear();
  if (el && TAX_YEAR_PRESETS[def] && el.value !== String(def)) {
    el.value = String(def);
    if (onChange) onChange(def);
  }
}
function initTaxesMode() {
  const body = document.getElementById('txTableBody');
  if (!body) return;

  function applyYearPresetToInputs(yr) {
    const p = TAX_YEAR_PRESETS[Number(yr)] || TAX_YEAR_PRESETS[2026];
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    };
    set('txLimVatFree', p.vatFreeLimit);
    set('txLimNds5', p.nds5Limit);
    set('txLimUsnMax', p.usnMaxLimit);
    set('txIpFixed', p.ipFixedContrib);
    set('txIpExtraMax', p.ipExtraMaxContrib);
  }

  function renderTx() {
    const monthlyRevenue = Math.max(0, readNumInput('txRev', 0));
    const monthlyCogs = Math.max(0, readNumInput('txCogs', 0));
    const monthlyMpFees = Math.max(0, readNumInput('txMp', 0));
    const taxYear = Number(document.getElementById('txYear')?.value) || 2026;
    const preset = TAX_YEAR_PRESETS[taxYear] || TAX_YEAR_PRESETS[2026];

    const prevRaw = String(document.getElementById('txPrevRev')?.value ?? '').trim();
    const prevYearIncome = prevRaw === '' ? null : Math.max(0, Number(prevRaw) || 0);

    const customLimits = {
      vatFreeLimit: Math.max(0, readNumInput('txLimVatFree', preset.vatFreeLimit)),
      nds5Limit: Math.max(0, readNumInput('txLimNds5', preset.nds5Limit)),
      usnMaxLimit: Math.max(0, readNumInput('txLimUsnMax', preset.usnMaxLimit)),
      ipFixedContrib: Math.max(0, readNumInput('txIpFixed', preset.ipFixedContrib)),
      ipExtraMaxContrib: Math.max(0, readNumInput('txIpExtraMax', preset.ipExtraMaxContrib)),
    };

    const annualRevenue = monthlyRevenue * 12;
    const list = compareTaxRegimes({
      monthlyRevenue,
      monthlyCogs,
      monthlyMpFees,
      taxYear,
      prevYearIncome,
      customLimits,
    });

    const bracketRegimes = list
      .filter((t) => t.allowsResale && t.inBracket)
      .sort((a, b) => b.netProfit - a.netProfit);
    const ipEligible = list
      .filter((t) => t.allowsResale && t.eligible)
      .sort((a, b) => b.netProfit - a.netProfit);

    const activePool = bracketRegimes.length ? bracketRegimes : ipEligible;
    const winner = activePool[0] || null;
    const runnerUp = activePool[1] || null;
    const banner = document.getElementById('txWinnerBanner');
    const usnMaxMln = (customLimits.usnMaxLimit / 1_000_000).toLocaleString('ru-RU');
    const nds7Row = list.find((t) => t.id === 'usn6_nds7');
    const exVatAt7 = nds7Row ? nds7Row.taxIncomeAnnual : Math.round((annualRevenue * 100) / 107);
    const vatTr = getVatExemptionTransition({
      monthlyRevenue,
      vatFreeLimit: customLimits.vatFreeLimit,
      prevYearIncome,
      taxYear,
    });

    if (banner) {
      if (!winner) {
        const reasonText =
          prevYearIncome !== null && prevYearIncome > customLimits.usnMaxLimit
            ? `доход прошлого года без НДС (${fmtRub(prevYearIncome)}) превышает предельный лимит УСН ${taxYear} г. (${usnMaxMln} млн ₽)`
            : `при ставке НДС 7% налоговый доход по КУДиР без НДС (${fmtRub(exVatAt7)}/год при продажах ${fmtRub(annualRevenue)}/год) превышает лимит УСН ${taxYear} г. (${usnMaxMln} млн ₽)`;
        banner.textContent = `⚠️ УСН недоступна в выбранном сценарии: ${reasonText}. Калькулятор моделирует УСН без НДС и со ставками НДС 5% / 7% (для УСН с обычным НДС 22% и вычетами либо ОСНО нужен отдельный расчёт с учётом входящего НДС).`;
      } else {
        const exVatNote =
          winner.ndsRate > 0
            ? ` (продажи с НДС ${fmtRub(annualRevenue)}/год → налоговый доход без НДС ${winner.ndsRate}%: ${fmtRub(winner.taxIncomeAnnual)}/год)`
            : ` (оборот ${fmtRub(annualRevenue)}/год без НДС)`;
        if (runnerUp) {
          const saveMonth = Math.max(0, winner.netProfit - runnerUp.netProfit);
          banner.textContent =
            saveMonth > 0
              ? `🏆 В ${taxYear} г.${exVatNote} выгоднее всего «${winner.name}»: экономия +${fmtRub(saveMonth)}/мес (+${fmtRub(saveMonth * 12)} в год) по сравнению с «${runnerUp.name}»`
              : `Оптимальный режим в ${taxYear} г.${exVatNote}: «${winner.name}» (чистая прибыль ${fmtRub(winner.netProfit)}/мес)`;
        } else {
          banner.textContent = `🏆 Оптимальный режим в ${taxYear} г.${exVatNote}: «${winner.name}» (чистая прибыль ${fmtRub(winner.netProfit)}/мес)`;
        }
        if (winner.ndsRate > 0 && vatTr.status === 'mid_year') {
          banner.textContent = `📐 Сценарий: НДС ${winner.ndsRate}% весь ${taxYear} год. ${banner.textContent}`;
        }
      }
    }

    const vatNoteEl = document.getElementById('txVatNote');
    if (vatNoteEl) {
      if (vatTr.status === 'mid_year' && (!winner || winner.ndsRate > 0)) {
        const decemberHint =
          vatTr.vatMonths === 0
            ? ` Строки «без НДС» в таблице помечены по годовому обороту, но именно они ближе к фактическому результату за ${taxYear} г.`
            : '';
        vatNoteEl.textContent = `⚠️ ${vatTransitionText(vatTr, monthlyRevenue, customLimits.vatFreeLimit)} ${SINGLE_RATE_CAVEAT}${decemberHint}`;
        vatNoteEl.style.display = '';
      } else {
        vatNoteEl.textContent = '';
        vatNoteEl.style.display = 'none';
      }
    }

    body.innerHTML = list
      .map((t) => {
        const isBest = winner && t.id === winner.id;
        const exVatLine =
          t.ndsRate > 0 && annualRevenue > 0
            ? `<div class="small muted">Налоговый доход по КУДиР без НДС ${t.ndsRate}%: <strong>${fmtRub(t.taxIncomeAnnual)}/год</strong> (НДС: ${fmtRub(t.ndsAnnual)}/год)</div>`
            : '';
        const warn = !t.eligible
          ? ` · ${t.ineligibleReason || 'превышен лимит!'}`
          : t.allowsResale && !t.inBracket
          ? ' · справочно для более высокого порога НДС'
          : '';
        return `<tr style="${isBest ? 'background:#ecfdf5;' : !t.eligible ? 'opacity:0.5;' : ''}">
          <td><strong>${isBest ? '🏆 ' : ''}${t.name}</strong><div class="small muted">${t.note}${warn}</div>${exVatLine}</td>
          <td class="num">${fmtRub(t.tax)}</td>
          <td class="num">${t.effRate}%</td>
          <td class="num"><strong style="color:${t.netProfit >= 0 ? '#059669' : '#dc2626'}">${fmtRub(t.netProfit)}</strong></td>
          <td class="num">${fmtRub(t.netProfit * 12)}</td>
        </tr>`;
      })
      .join('');
  }

  document.getElementById('txYear')?.addEventListener('change', (e) => {
    applyYearPresetToInputs(e.target.value);
    renderTx();
  });

  [
    'txRev',
    'txCogs',
    'txMp',
    'txPrevRev',
    'txLimVatFree',
    'txLimNds5',
    'txLimUsnMax',
    'txIpFixed',
    'txIpExtraMax',
  ].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderTx);
  });
  applyDefaultTaxYear('txYear', applyYearPresetToInputs);
  renderTx();
}

// ===== 6. САМОЗАНЯТЫЙ ИЛИ ИП НА МП =====
function initIpVsNpdMode() {
  const verdict = document.getElementById('ipVerdictBox');
  if (!verdict) return;

  function renderIp() {
    const origin = document.getElementById('ipOrigin').value;
    const rev = Math.max(0, readNumInput('ipMonthlyRev', 300000));
    const expPct = Math.max(0, Math.min(99, readNumInput('ipExpensesPct', 70)));
    const taxYear = Number(document.getElementById('ipYear')?.value) || 2026;
    const preset = TAX_YEAR_PRESETS[taxYear] || TAX_YEAR_PRESETS[2026];
    const prevRaw = String(document.getElementById('ipPrevRev')?.value ?? '').trim();
    const prevYearIncome = prevRaw === '' ? null : Math.max(0, Number(prevRaw) || 0);

    const annualRev = rev * 12;
    const totalExp = Math.round(rev * (expPct / 100));
    const list = compareTaxRegimes({
      monthlyRevenue: rev,
      monthlyCogs: Math.round(totalExp * 0.5),
      monthlyMpFees: Math.round(totalExp * 0.5),
      taxYear,
      prevYearIncome,
    });

    const bracketIp = list
      .filter((t) => t.allowsResale && t.inBracket)
      .sort((a, b) => b.netProfit - a.netProfit);
    const eligibleIp = list
      .filter((t) => t.allowsResale && t.eligible)
      .sort((a, b) => b.netProfit - a.netProfit);
    const activeIpPool = bracketIp.length ? bracketIp : eligibleIp;
    const bestIp = activeIpPool[0] || null;
    const secondIp = activeIpPool[1] || null;
    const npd = list.find((t) => t.id === 'npd4');

    const vatFreeMln = (preset.vatFreeLimit / 1_000_000).toLocaleString('ru-RU');
    const nds5Mln = (preset.nds5Limit / 1_000_000).toLocaleString('ru-RU');
    const usnMaxMln = (preset.usnMaxLimit / 1_000_000).toLocaleString('ru-RU');
    const exVatAt7 = Math.round((annualRev * 100) / 107);
    const vatTr = getVatExemptionTransition({
      monthlyRevenue: rev,
      vatFreeLimit: preset.vatFreeLimit,
      prevYearIncome,
      taxYear,
    });
    const transitionNote =
      bestIp && bestIp.ndsRate > 0 && vatTr.status === 'mid_year'
        ? ` ⚠️ ${vatTransitionText(vatTr, rev, preset.vatFreeLimit)} ${SINGLE_RATE_CAVEAT}`
        : '';
    // Пока действует освобождение, НДС не начисляется: с порогом сравнивается вся сумма продаж (а не доход «за вычетом НДС 5%»)
    const vatFreeReason =
      prevYearIncome !== null && prevYearIncome > preset.vatFreeLimit
        ? `доход прошлого года (${fmtRub(prevYearIncome)}) превышает порог освобождения от НДС (${vatFreeMln} млн ₽)`
        : `доход ${fmtRub(annualRev)}/год превышает порог освобождения от НДС (${vatFreeMln} млн ₽ в ${taxYear} г.)`;

    let vatRegimeNote = '';
    if (!bestIp) {
      vatRegimeNote = ` УСН недоступна в выбранном сценарии (со ставками НДС 5% / 7% лимит ${usnMaxMln} млн ₽ без НДС в ${taxYear} г. превышен).`;
    } else if (bestIp.ndsRate === 7) {
      vatRegimeNote = ` При продажах ${fmtRub(annualRev)}/год налоговый доход без НДС составляет ${fmtRub(bestIp.taxIncomeAnnual)}/год (диапазон ${nds5Mln}–${usnMaxMln} млн ₽ в ${taxYear} г.) — применяется УСН с НДС 7%, рекомендуем «${bestIp.name}».${transitionNote}`;
    } else if (bestIp.ndsRate === 5) {
      vatRegimeNote = ` В расчёте на весь год ${vatFreeReason} — УСН без НДС недоступна, оптимален режим «${bestIp.name}» (налоговый доход без НДС 5% — ${fmtRub(bestIp.taxIncomeAnnual)}/год).${transitionNote}`;
    } else {
      vatRegimeNote = ` Оптимальный режим без НДС в ${taxYear} г. (до ${vatFreeMln} млн ₽/год): «${bestIp.name}».`;
    }

    if (!bestIp) {
      verdict.textContent = `⚠️ УСН недоступна в выбранном сценарии: в расчёте со ставкой НДС 7% доход без НДС (${fmtRub(exVatAt7)}/год${prevYearIncome ? `, прошлый год ${fmtRub(prevYearIncome)}` : ''}) превышает лимит ${usnMaxMln} млн ₽ в ${taxYear} году. Калькулятор не моделирует УСН с обычным НДС 22% (с вычетом входящего НДС) и ОСНО.`;
    } else if (origin === 'resale') {
      verdict.textContent =
        `⚠️ Для перепродажи закупленных товаров самозанятость (НПД) запрещена законом 422-ФЗ — нужен статус ИП.${vatRegimeNote}`;
    } else if (origin === 'marked') {
      verdict.textContent =
        `⚠️ Товары с маркировкой «Честный ЗНАК» (одежда, обувь, текстиль, парфюм, БАДы) самозанятым продавать нельзя — требуется ИП.${vatRegimeNote}`;
    } else if (annualRev > 2_400_000) {
      verdict.textContent =
        `⚠️ Годовой оборот ${fmtRub(annualRev)} превышает лимит самозанятого (2,4 млн ₽/год) — открывайте ИП.${vatRegimeNote}`;
    } else {
      verdict.textContent =
        `✅ Вы можете стартовать как самозанятый (товар своего производства без маркировки ЧЗ, оборот ${fmtRub(annualRev)}/год в пределах 2,4 млн ₽), но при масштабировании карточку нельзя перенести с физлица на ИП — многие сразу открывают ИП за 0 ₽.${vatRegimeNote}`;
    }

    const summaryEl = document.getElementById('ipMathSummary');
    if (summaryEl) {
      if (!bestIp) {
        summaryEl.innerHTML = `<div class="small muted">При продажах <strong>${fmtRub(rev)}/мес</strong> (${fmtRub(annualRev)}/год; доход без НДС 7% — <strong>${fmtRub(exVatAt7)}/год</strong>) <strong>УСН недоступна в выбранном сценарии</strong> (лимит ${taxYear} г. — ${usnMaxMln} млн ₽ без НДС; режимы с обычным НДС 22% и вычетом входящего НДС в данном калькуляторе не моделируются).</div>`;
      } else {
        const exVatInfo =
          bestIp.ndsRate > 0
            ? ` (налоговый доход без НДС ${bestIp.ndsRate}% — <strong>${fmtRub(bestIp.taxIncomeAnnual)}/год</strong>)`
            : '';
        const altNote = secondIp
          ? ` (на альтернативном режиме «${secondIp.name}» налог + взносы составят ${fmtRub(secondIp.tax)}/мес, чистыми ${fmtRub(secondIp.netProfit)}/мес)`
          : '';
        const npdNote =
          npd && npd.eligible && origin === 'own'
            ? `, на НПД 4% — <strong>${fmtRub(npd.tax)}/мес</strong>`
            : annualRev > 2_400_000
            ? ' (НПД 4% недоступен свыше 2,4 млн ₽/год)'
            : '';
        summaryEl.innerHTML = `<div class="small muted">В ${taxYear} г. на обороте <strong>${fmtRub(rev)}/мес</strong> (${fmtRub(annualRev)}/год)${exVatInfo} при расходах ${expPct}% оптимален режим <strong>${bestIp.name}</strong>: налог + взносы ИП составят <strong>${fmtRub(bestIp.tax)}/мес</strong>, чистыми <strong>${fmtRub(bestIp.netProfit)}/мес</strong>${altNote}${npdNote}.</div>`;
      }
    }
  }

  ['ipOrigin', 'ipMonthlyRev', 'ipExpensesPct', 'ipYear', 'ipPrevRev'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderIp);
    document.getElementById(id)?.addEventListener('change', renderIp);
  });
  applyDefaultTaxYear('ipYear');
  renderIp();
}

initCommon();
const mode = BOOT.pageInit?.mode;
if (mode === 'calculator') initCalculatorMode(BOOT.pageInit);
else if (mode === 'compare') initCompareMode();
else if (mode === 'price-finder') initPriceFinderMode();
else if (mode === 'warehouses') initWarehousesMode();
else if (mode === 'taxes') initTaxesMode();
else if (mode === 'ip-vs-npd') initIpVsNpdMode();
