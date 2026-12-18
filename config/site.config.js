/**
 * ЕДИНЫЙ КОНФИГ ПРОЕКТА И МОНЕТИЗАЦИИ «МАРЖАМАРКЕТ»
 * После покупки домена и получения ссылок в Workle Pro отредактируйте этот файл
 * и выполните `npm run build` → `git push` (GitHub Pages обновится сам за 30 секунд!).
 */

export const siteConfig = {
  brandName: 'МаржаМаркет',
  tagline: 'Калькулятор реальной прибыли и юнит-экономики Wildberries и Ozon',
  // После покупки домена замените на https://ваш-домен.ru (без слэша на конце)
  siteUrl: process.env.SITE_URL || 'https://defffi.github.io/marzha-market',
  // Базовый путь: '/marzha-market/' для бесплатного адреса defffi.github.io/marzha-market/
  // Замените на '/' когда привяжете свой .ru домен!
  basePath: process.env.BASE_PATH || '/marzha-market/',
  contactEmail: 'support@dokismeta.ru',
  year: new Date().getFullYear(),

  // Взаимная перелинковка с вашим первым проектом!
  sisterProject: {
    name: 'ДокиСмета',
    url: 'https://dokismeta.ru',
    label: 'Сметы, счета и договоры для ИП → ДокиСмета',
  },

  // Яндекс.Метрика и подтверждение Вебмастера (впишите после добавления домена)
  yandexMetrikaId: process.env.YANDEX_METRIKA_ID || '',
  yandexVerification: process.env.YANDEX_VERIFICATION || '',
  googleVerification: process.env.GOOGLE_VERIFICATION || '',

  // Поддержка проекта / Boosty
  boostyUrl: 'https://boosty.to/dokismeta/donate',

  // Рекламная сеть Яндекса (РСЯ) — включите после набора первых 50–100 чел/день
  ads: {
    enabled: false,
    topBlockId: '',
    bottomBlockId: '',
  },

  // Нативные CPA-партнёрки из вашего Workle Pro (8 250 – 14 000 ₽ за 1 заявку!)
  // Замените url на ваши ссылки с erid из Workle Pro → «Ссылка для рекламы»
  affiliates: {
    wbBank: {
      enabled: true,
      tag: 'Реклама · РКО для селлеров Wildberries',
      title: 'Расчётный счёт для селлеров WB — 0 ₽ обслуживание и переводы без комиссии',
      description: 'Специальные условия для продавцов Wildberries: быстрые зачисления выручки, бесплатное открытие счёта и встроенная онлайн-бухгалтерия.',
      cta: 'Открыть счёт для WB →',
      url: process.env.AFF_WB_BANK_URL || '',
    },
    ozonBank: {
      enabled: true,
      tag: 'Реклама · РКО и регистрация ИП для Ozon',
      title: 'Счёт для бизнеса и бесплатная регистрация ИП от Ozon Банка',
      description: 'Открытие ИП без госпошлины и поездок в налоговую, выгодные тарифы для продавцов Ozon и бесплатное обслуживание.',
      cta: 'Открыть счёт Ozon →',
      url: process.env.AFF_OZON_BANK_URL || '',
    },
    alfaBank: {
      enabled: true,
      tag: 'Реклама · РКО для ИП и маркетплейсов',
      title: 'Расчётный счёт для ИП и ООО — 0 ₽ за открытие и обслуживание',
      description: 'Удобный вывод прибыли на личную карту, бесплатная бухгалтерия для УСН и персональные бонусы для селлеров.',
      cta: 'Узнать условия →',
      url: process.env.AFF_ALFA_BANK_URL || '',
    },
  },
};
