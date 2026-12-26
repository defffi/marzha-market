/**
 * ЕДИНЫЙ КОНФИГ ПРОЕКТА И МОНЕТИЗАЦИИ «МАРЖАМАРКЕТ»
 * После покупки домена и получения ссылок в Workle Pro отредактируйте этот файл
 * и выполните `npm run build` → `git push` (GitHub Pages обновится сам за 30 секунд!).
 */

export const siteConfig = {
  brandName: 'МаржаМаркет',
  tagline: 'Калькулятор реальной прибыли и юнит-экономики Wildberries и Ozon',
  // Ваш домен (без слэша на конце)
  siteUrl: process.env.SITE_URL || 'https://marzhamarket.ru',
  // Базовый путь '/' для своего домена marzhamarket.ru
  basePath: process.env.BASE_PATH || '/',
  contactEmail: 'support@dokismeta.ru',
  year: new Date().getFullYear(),

  // Взаимная перелинковка с вашим первым проектом!
  sisterProject: {
    name: 'ДокиСмета',
    url: 'https://dokismeta.ru',
    label: 'Сметы, счета и договоры для ИП → ДокиСмета',
  },

  // Яндекс.Метрика и подтверждение Вебмастера
  yandexMetrikaId: process.env.YANDEX_METRIKA_ID || '115197210',
  yandexVerification: process.env.YANDEX_VERIFICATION || 'cf64c3bdea6f93a6',
  googleVerification: process.env.GOOGLE_VERIFICATION || 'BHpkukI-QhX8YiCnzkC2zu2gNJ0IUMMQGou9Jyzz9CU',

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
  // ВАЖНО: карточка без erid (в url `?erid=...` или в tag `erid: ...`) на сайт НЕ выводится —
  // вместо неё автоматически показывается другой оффер с маркировкой.
  affiliates: {
    wbBank: {
      // Оффер Workle № 2005609. Сейчас скрыт: нет erid.
      // Когда поддержка Workle пришлёт erid — впишите его в поле erid (и новую ссылку в url, если дадут),
      // баннер включится сам (erid допишется и в ссылку, и в подпись «Реклама»).
      enabled: true,
      erid: process.env.AFF_WB_BANK_ERID || '',
      // Официальные баннеры рекламодателя (свои креативы и тексты по правилам оффера запрещены)
      banner: {
        desktop: { src: 'assets/banners/wb/728x90.png', w: 728, h: 90 },
        mobile: { src: 'assets/banners/wb/300x250.png', w: 300, h: 250 },
        alt: 'WB Банк Бизнес — счёт для бизнеса',
      },
      tag: 'Реклама · ООО «ВБ Банк»',
      title: 'Расчётный счёт для селлеров WB — 0 ₽ обслуживание и переводы без комиссии',
      description: 'Специальные условия для продавцов Wildberries: быстрые зачисления выручки, бесплатное открытие счёта и встроенная онлайн-бухгалтерия.',
      cta: 'Открыть счёт для WB →',
      url: process.env.AFF_WB_BANK_URL || 'https://advt.pro/product/ProductId~01M8TS9E6HBB5AK22PSYE2NN9Y!ExecutorId~01MA4VZ6PBY5DJ1CXH8TVCWSRE!UserId~01MA4VZ6477KQR9GFCEHQ15QVW!LegacyUserId~6167711',
    },
    ozonBank: {
      enabled: true,
      tag: 'Реклама · ООО «ОЗОН Банк», ИНН 9703077050 · erid: 2SDnjcsjUS8',
      title: 'Счёт для бизнеса и бесплатная регистрация ИП от Ozon Банка',
      description: 'Открытие ИП без госпошлины и поездок в налоговую, выгодные тарифы для продавцов Ozon и бесплатное обслуживание.',
      cta: 'Открыть счёт Ozon →',
      url: process.env.AFF_OZON_BANK_URL || 'https://advt.pro/product/ProductId~01JN3KNYFW62YE50JFQGNC7RGW!ExecutorId~01MA4VZ6PBY5DJ1CXH8TVCWSRE!UserId~01MA4VZ6477KQR9GFCEHQ15QVW!LegacyUserId~6167711?erid=2SDnjcsjUS8',
    },
    alfaBank: {
      enabled: true,
      tag: 'Реклама · АО «АЛЬФА-БАНК», ИНН 7728168971 · erid: 2SDnjcSrq6L',
      title: 'Расчётный счёт для ИП и ООО — 0 ₽ за открытие и обслуживание',
      description: 'Удобный вывод прибыли на личную карту, бесплатная бухгалтерия для УСН и персональные бонусы для селлеров.',
      cta: 'Узнать условия →',
      url: process.env.AFF_ALFA_BANK_URL || 'https://advt.pro/product/ProductId~01HAPQ6X6BVVS91EJNR4DNA3F1!ExecutorId~01MA4VZ6PBY5DJ1CXH8TVCWSRE!UserId~01MA4VZ6477KQR9GFCEHQ15QVW!LegacyUserId~6167711?erid=2SDnjcSrq6L',
    },
  },
};
