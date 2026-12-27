# S & N · Couple App

Приложение-планер для пар: счётчик дней вместе, настроение по дням месяца,
задачи «на сегодня», быстрые действия и дневник воспоминаний.

Работает как **нативное кроссплатформенное приложение**:

- **веб / PWA** — устанавливается на домашний экран, полностью работает офлайн;
- **Linux** — нативное окно 430×860 через Tauri v2 (`.AppImage` / `.deb`);
- **Android** — `.apk` через Tauri v2;
- данные хранятся локально (offline-first), мост к серверу уже встроен.

## Структура

```
couple-app/
├── client/                  # React + TypeScript + Vite + Tailwind + motion + Lenis
│   ├── src/
│   │   ├── components/      # SplashScreen, HeartCard, MoodCarousel, FloatingNavBar, NestedScreen…
│   │   ├── screens/         # вкладки (Главная, Каталог, Партнёр, Профиль) + вложенные экраны
│   │   ├── lib/             # store.ts (localStorage + подписки), dates.ts, moods.ts
│   │   └── services/api.ts  # мост к серверу (проверка /api/health, статус сети)
│   ├── src-tauri/           # конфигурация Tauri v2 (Linux + Android)
│   └── scripts/generate-icons.mjs  # генерация всех PNG-иконок без зависимостей
├── server/                  # Express + Prisma (пока: GET /api/health)
└── run.sh                   # запуск как десктопного приложения (Linux)
```

## Быстрый старт

```bash
git clone https://github.com/sssturkI/couple-app.git
cd couple-app

# фронтенд
cd client
npm install
npm run dev          # http://localhost:5173

# бэкенд (опционально, для экрана «Партнёр»)
cd ../server
npm install
npm run dev          # http://localhost:3000, GET /api/health
```

> Иконки PWA/Tauri генерируются автоматически (`predev` / `prebuild`).
> Вручную: `npm run icons` (чистый Node, без зависимостей).

## Палитра и поведение

| Токен | Значение | Где используется |
|---|---|---|
| `#161214` | фон приложения, `theme_color` PWA | весь интерфейс |
| `#0F0C0E` | глубокий фон вокруг окна | десктоп |
| `#1F191C` / `#241C20` | карточки / вложенные элементы | — |
| `#1C171A` | нижняя панель навигации | — |
| `#2B2328` | границы, рамка окна | — |
| `#F7A8D8` → `#FF7AC6` | фирменный розовый градиент | сердце, капсула, акценты |

Что уже «нативного» в поведении:

- системный скроллбар скрыт, скролл инерционный (Lenis, `lerp: 0.1`);
- страница не «резинит», текст не выделяется свайпом, скроллится только контент;
- safe-area (вырезы экрана) учитывается сверху и снизу;
- на широком экране — центрированное окно `max-w-[440px]` с тонкой рамкой;
- вся анимация — Pointer Events + пружинная физика (`motion/react`);
- вибрация на Android в такт нажатиям.

## Три ключевые зоны интерфейса

1. **Карточка «N дней вместе» (HeartCard)** — живое сердце с Lub-Dub-ударом
   (`1.0 → 1.24 / 0.95 / 1.16` → пружина), заливкой розовым градиентом на 1.2 с,
   ripple-кольцами, взлетающими стикерами и shimmer-бликом по рамке.
   Дата начала отношений задаётся в Профиле — счётчик пересчитывается сам.
2. **Карусель «Настроение» (MoodCarousel)** — бесконечная арка дней месяца
   (28–31, определяется автоматически), инерция и магнитная доводка.
   Зажмите день на 220 мс — откроется капсула с 5 эмодзи; ведите палец
   вверх-вниз (активный эмодзи увеличивается и уходит вбок), отпустите —
   настроение зафиксируется и сохранится.
3. **Парящий островок (FloatingNavBar)** — розовая капсула перетекает между
   4 вкладками (пружина 350/28). Press & Scrub: зажмите островок и ведите
   пальцем — капсула приподнимается и скользит за X, переключая вкладки
   на лету; при открытии вложенного экрана островок уезжает вниз.

Вложенные экраны (подробное настроение дня, настройка быстрых действий,
категории каталога, тесты пары) выезжают справа поверх вкладок и
закрываются свайпом вправо за шапку — как в iOS.

## PWA: установка и офлайн

- Service Worker (Workbox) кэширует всю оболочку — после первой загрузки
  приложение стартует мгновенно и работает **без интернета** (проверено:
  при отключённой сети приложение загружается из кэша).
- Установка: значок → «Установить приложение» (Chrome/Chromium на Linux и
  Android) или кнопка «Установить» на вкладке «Профиль».
- На iPhone: «Поделиться» → «На экран “Домой”».

## Tauri v2: нативные сборки

Требуется Rust (`rustup`) и системные библиотеки Tauri
([Linux dependencies](https://tauri.app/start/prerequisites/)).

```bash
cd client
npm install                 # @tauri-apps/cli уже в devDependencies

# Linux: окно 430×860, тёмная тема
npm run tauri:dev           # запуск в режиме разработки
npm run tauri:build         # .AppImage + .deb в src-tauri/target/release/bundle/

# Android: .apk
npm run tauri:android:init        # один раз — создаст src-tauri/gen/android
npm run tauri:android:dev         # сборка + установка на телефон с hot reload
npm run tauri:android:apk:debug   # debug .apk — ставится сразу, без подписи
npm run tauri:android:apk         # release .apk (нужен свой ключ, см. ниже)
npm run tauri:android:build       # .aab для Google Play
```

Полная инструкция по Android: установка окружения (JDK, SDK, NDK, Rust-таргеты),
подпись release-ключом, пути к готовым .apk и разбор частых ошибок —
**[ANDROID.md](ANDROID.md)**.

Окно настраивается в `client/src-tauri/tauri.conf.json`
(`width: 430, height: 860, resizable: true, decorations: true, theme: dark`).

## Запуск одной командой (Linux)

```bash
./run.sh
```

Скрипт сам выберет лучший вариант: собранный бинарник Tauri → AppImage →
PWA через `vite preview`. Для ярлыка в меню приложений создайте
`~/.local/share/applications/couple-app.desktop`:

```ini
[Desktop Entry]
Name=S & N — Couple
Exec=/полный/путь/к/couple-app/run.sh
Icon=/полный/путь/к/couple-app/client/src-tauri/icons/icon.png
Type=Application
Categories=Utility;
```

## Данные и будущий сервер (важно)

Сейчас приложение **offline-first**: всё лежит в `localStorage`
(ключ `couple-app:data:v1`): профиль (имена, дата начала), настроения по
датам, задачи, дневник. Структура — в `client/src/lib/store.ts`.

Мост к серверу — `client/src/services/api.ts`:

- экран «Партнёр» уже умеет проверять `GET /api/health` (работает с текущим
  Express-сервером: «Сервер на связи · N мс»);
- когда в `server/` появятся эндпоинты, реализуйте интерфейс
  `CoupleRemoteStore` и добавьте синхронизацию в мутации `lib/store.ts` —
  компоненты переписывать не придётся: они общаются только со стором.

Экспорт/бэкоп всех данных: Профиль → «Экспортировать JSON».

## Как вносить изменения (git pull)

1. `git pull`
2. `cd client && npm install` (lock-файл пересоздастся автоматически —
   при желании закоммитьте свой `package-lock.json` для воспроизводимости)
3. `npm run dev`

Полезные команды клиента:

```bash
npm run dev      # разработка (+ авто-генерация иконок)
npm run build    # прод-сборка (tsc + vite + PWA)
npm run preview  # локальный прод-сервер
npm run lint     # oxlint (0 предупреждений)
npm run icons    # перегенерация иконок
```

## API сервера

- `GET /api/health` — проверка здоровья сервера
