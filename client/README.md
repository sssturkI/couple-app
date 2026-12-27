# Client — S & N · Couple

React 19 + TypeScript + Vite 8 + Tailwind CSS 3 + [`motion`](https://motion.dev) + [`lenis`](https://lenis.org) + PWA + Tauri v2.

## Команды

```bash
npm install

npm run dev               # http://localhost:5173 (host: доступно с телефона в локальной сети)
npm run build             # tsc -b && vite build (+ генерация иконок и PWA-ассетов)
npm run preview           # http://localhost:4173 — прод-сборка
npm run lint              # oxlint (0 предупреждений)

npm run icons             # перегенерация PNG-иконок (public/ + src-tauri/icons/)

npm run tauri:dev         # нативное окно (Linux), режим разработки
npm run tauri:build       # .AppImage + .deb

# Android (.apk) — полная инструкция в ../ANDROID.md
npm run tauri:android:init && npm run tauri:android:apk:debug   # debug .apk
npm run tauri:android:apk                    # release .apk (подпись — ANDROID.md)
npm run tauri:android:build                  # .aab для Google Play
```

## Архитектура

```
src/
├── App.tsx                  # оболочка: окно max-w-440, Lenis-скролл, вкладки, вложенные экраны
├── components/
│   ├── SplashScreen.tsx     # стартовый экран (S/N сходятся, импульс, растворение 900 мс)
│   ├── HeartCard.tsx        # зона А: дни вместе + Lub-Dub-сердце
│   ├── MoodCarousel.tsx     # зона Б: бесконечная арка дней + Hold & Drag пикер + «Ещё ↓»
│   ├── FloatingNavBar.tsx   # парящий островок: розовая капсула (layoutId, пружина 350/28), Press & Scrub
│   ├── NestedScreen.tsx     # каркас вложенных экранов: выезд справа, свайп-закрытие, safe-area
│   ├── QuickActions.tsx     # быстрые действия (тосты до появления сервера)
│   ├── TodoToday.tsx        # задачи на сегодня (локально)
│   └── MemoryDiary.tsx      # дневник воспоминаний (локально)
├── screens/
│   ├── HomeScreen.tsx       # главная: каскад карточек
│   ├── CatalogTab.tsx       # каталог: bento-сетка разделов + вложенные экраны категорий
│   ├── PartnerTab.tsx       # партнёр: карточка пары, реакции, доска стикеров + настройки сервера
│   ├── ProfileScreen.tsx    # профиль
│   ├── MoodDetailScreen.tsx # настроение дня: плитки эмоций, самочувствие, энергия, записка
│   └── QuickActionsScreen.tsx # настройка быстрых действий (Reorder-сортировка)
├── lib/
│   ├── store.ts             # localStorage + useSyncExternalStore (реактивность)
│   ├── dates.ts             # работа с датами (дни вместе, месяцы, форматирование)
│   ├── moods.ts             # шкала настроений карусели
│   ├── moodTiles.ts         # 13 плиток эмоций в 3 группах + теги самочувствия
│   ├── quickActions.ts      # встроенные и кастомные быстрые действия
│   └── haptics.ts           # вибрация
└── services/api.ts          # мост к серверу: /api/health, статус сети
```

Данные живут в localStorage (`couple-app:data:v1`). Любой компонент читает их
через `useAppData()` и мгновенно реагирует на изменения.

Иконки генерируются скриптом `scripts/generate-icons.mjs` (чистый Node:
PNG-энкодер на `node:zlib`, сердце — неявная кривая `(x²+y²−1)³ − x²y³`).
