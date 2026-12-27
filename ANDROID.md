# Сборка .apk для Android — полная инструкция

Это приложение — **Tauri v2**: интерфейс (React) работает в системном WebView,
а ядро — нативный Rust-бинарник. Благодаря этому один и тот же код собирается
и под Linux (.AppImage/.deb), и под Android (.apk/.aab).

Инструкция описывает весь путь «с нуля до установленного на телефон .apk»:
окружение → инициализация → debug-сборка → release-сборка с подписью →
устранение типичных ошибок.

> Все команды выполняются из папки `client/`, если не сказано иное.
> Примеры даны для Linux; отличия для Windows/macOS — в скобках.

---

## Содержание

1. [Что получится в итоге](#1-что-получится-в-итоге)
2. [Инструменты (ставятся один раз)](#2-инструменты-ставятся-один-раз)
3. [Инициализация Android-проекта (один раз)](#3-инициализация-android-проекта-один-раз)
4. [Быстрый путь: debug .apk за 2 команды](#4-быстрый-путь-debug-apk-за-2-команды)
5. [Разработка прямо на телефоне (hot reload)](#5-разработка-прямо-на-телефоне-hot-reload)
6. [Release .apk с собственной подписью](#6-release-apk-с-собственной-подписью)
7. [Версии приложения (versionName / versionCode)](#7-версии-приложения-versionname--versioncode)
8. [Тонкие .apk под конкретные процессоры](#8-тонкие-apk-под-конкретные-процессоры)
9. [Публикация в Google Play (кратко)](#9-публикация-в-google-play-кратко)
10. [Частые ошибки и решения](#10-частые-ошибки-и-решения)
11. [Что уже адаптировано в репозитории](#11-что-уже-адаптировано-в-репозитории)
12. [TL;DR — чек-лист](#12-tldr--чек-лист)

---

## 1. Что получится в итоге

| Режим | Команда | Файл |
|---|---|---|
| Debug (для себя) | `npm run tauri:android:apk:debug` | `src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk` |
| Release (подписанный) | `npm run tauri:android:apk` | `src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk` |
| Bundle для Google Play | `npm run tauri:android:build` | `src-tauri/gen/android/app/build/outputs/bundle/universalRelease/app-universal-release.aab` |

По умолчанию собирается **universal** .apk — один файл сразу для всех
процессоров (arm64-v8a, armeabi-v7a, x86, x86_64). Как собрать отдельно под
arm64 (файл заметно меньше) — [раздел 8](#8-тонкие-apk-под-конкретные-процессоры).

Минимальная поддерживаемая версия Android — **7.0 (API 24)**, задана в
`client/src-tauri/tauri.conf.json` → `bundle.android.minSdkVersion`.

---

## 2. Инструменты (ставятся один раз)

Нужно четыре вещи: **JDK 17+**, **Android SDK** (с NDK), **Rust** и
**Rust-таргеты под Android**.

### 2.1. JDK 17 или новее

Gradle (сборщик Android-проектов) требует Java 17 минимум, лучше 21:

```bash
# Ubuntu / Debian
sudo apt update && sudo apt install -y openjdk-21-jdk

# Fedora
sudo dnf install -y java-21-openjdk-devel

# Arch
sudo pacman -S jdk21-openjdk
```

Проверка:

```bash
java -version   # должно быть 21.x или 17.x
```

> Если установлена Android Studio — отдельный JDK не обязателен, можно
> использовать её встроенный JBR: `JAVA_HOME=/opt/android-studio/jbr`.

### 2.2. Android SDK + NDK

**Вариант А — Android Studio (проще всего).** Установите Android Studio,
откройте `Settings → Languages & Frameworks → Android SDK` и отметьте:

- **SDK Platforms**: Android API 37 (последняя платформа);
- **SDK Tools**: Android SDK Platform-Tools, Android SDK Build-Tools,
  Android SDK Command-line Tools (latest), **NDK (Side by side)** — версию 28 или новее.

Стандартные пути SDK: Linux `~/Android/Sdk`, Windows
`%LOCALAPPDATA%\Android\Sdk`, macOS `~/Library/Android/sdk`.

**Вариант Б — только командная строка (без Android Studio).**

```bash
mkdir -p ~/Android/Sdk/cmdline-tools
cd /tmp

# актуальную ссылку скопируйте со страницы:
# https://developer.android.com/studio#command-line-tools-only
wget -O cmdtools.zip "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"
unzip -q cmdtools.zip -d ~/Android/Sdk/cmdline-tools
mv ~/Android/Sdk/cmdline-tools/cmdline-tools ~/Android/Sdk/cmdline-tools/latest

SDKM=~/Android/Sdk/cmdline-tools/latest/bin/sdkmanager
yes | $SDKM --sdk_root=$HOME/Android/Sdk --licenses

$SDKM --sdk_root=$HOME/Android/Sdk \
  "platform-tools" \
  "platforms;android-37" \
  "build-tools;37.0.0" \
  "cmdline-tools;latest" \
  "ndk;28.2.13676358"
```

> Номера версий: `platforms;android-37` и `build-tools;37.0.0` — то, что
> требует текущий `@tauri-apps/cli` (compileSdk 37). Номер NDK может
> отличаться — список доступных: `sdkmanager --list | grep "ndk;"`.
> Если при сборке Gradle попросит другую платформу — доустановите её тем же
> способом (см. [раздел 10](#10-частые-ошибки-и-решения)).

> Про NDK: берите **28.x или новее** — такие версии автоматически собирают
> библиотеки с поддержкой 16-КБ страниц памяти, которую Google Play требует
> для новых приложений (с ноября 2025 г.).

### 2.3. Rust и таргеты под Android

```bash
rustup update stable
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

Проверка: `rustup target list --installed` — должно быть 4 android-таргета.

### 2.4. Переменные окружения

**Linux** — добавьте в `~/.bashrc` (или `~/.zshrc`):

```bash
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64   # путь к вашему JDK
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/28.2.13676358"     # версия = имени папки в $ANDROID_HOME/ndk
export PATH="$ANDROID_HOME/platform-tools:$PATH"      # чтобы работал adb
```

> Актуальный путь JDK смотрите в `dirname $(dirname $(readlink -f $(which java)))`.
> Вместо жёсткого указания версии NDK можно так:
> `export NDK_HOME="$ANDROID_HOME/ndk/$(ls -1 $ANDROID_HOME/ndk | tail -1)"`

Применить без перелогина: `source ~/.bashrc`.

**Windows (PowerShell)** — вместо `export`:

```powershell
setx JAVA_HOME "C:\Program Files\Android\Android Studio\jbr"
setx ANDROID_HOME "$env:LocalAppData\Android\Sdk"
$v = (Get-ChildItem -Name "$env:LocalAppData\Android\Sdk\ndk" | Select-Object -Last 1)
setx NDK_HOME "$env:LocalAppData\Android\Sdk\ndk\$v"
```

После `setx` **перезапустите терминал**.

**macOS**: SDK обычно в `~/Library/Android/sdk`, JDK — `$(/usr/libexec/java_home)`.

Быстрая проверка, что всё видно:

```bash
echo $JAVA_HOME && echo $ANDROID_HOME && echo $NDK_HOME && adb --version
```

---

## 3. Инициализация Android-проекта (один раз)

```bash
cd client
npm install                 # если ещё не ставили
npm run tauri:android:init
```

Команда создаст `src-tauri/gen/android/` — Gradle-проект-обёртку
(Kotlin + манифест + иконки всех размеров). Эта папка в `.gitignore`
(она генерируется), **но её правки между сборками сохраняются**.

Если увидели ошибку `NDK_HOME environment variable isn't set` — вернитесь к
[разделу 2.4](#24-переменные-окружения): переменные должны быть видны в том
же терминале, где запускаете сборку.

Результат успешной инициализации:

```
src-tauri/gen/android/
├── app/                # главный Gradle-модуль (build.gradle.kts)
├── buildSrc/
├── gradle/
├── keystore.properties ← появится позже (раздел 6)
└── ...
```

---

## 4. Быстрый путь: debug .apk за 2 команды

```bash
cd client
npm run tauri:android:apk:debug
```

Первая сборка долгая (10–30 мин): качаются Gradle, зависимости AndroidX и
компилируется Rust под 4 архитектуры. Дальше — быстро.

Готовый файл:

```
src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
```

Установка на телефон по USB (отладка по USB включена, [раздел 5](#5-разработка-прямо-на-телефоне-hot-reload)):

```bash
adb install -r src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk
```

`-r` — переустановить с сохранением данных. Debug-версия подписана
отладочным ключом — ставится без всякой настройки, но **для распространения
не годится** (нужен свой ключ, раздел 6).

---

## 5. Разработка прямо на телефоне (hot reload)

1. Включите режим разработчика: **Настройки → О телефоне → 7 раз тапнуть
   «Номер сборки»**; затем **Для разработчиков → Отладка по USB** — вкл.
2. Подключите телефон кабелем, на телефоне разрешите отладку для этого ПК.
3. Проверка: `adb devices` — должно показать устройство.
4. Запуск:

```bash
cd client
npm run tauri:android:dev
```

Tauri сам соберёт debug-версию, установит на телефон, запустит и подключит
hot reload: правки фронтенда появляются на экране телефона за секунды.

> Если `adb devices` пустой: проверьте кабель (нужен «дата»-кабель),
> подтверждение на экране телефона; на Linux иногда нужны udev-правила
> (`sudo usermod -aG plugdev $USER` + перелогин).

---

## 6. Release .apk с собственной подписью

Release-сборка оптимизирована и подписана **вашим** ключом — только такую
можно раздавать и обновлять. Порядок такой (по официальной схеме Tauri):

### 6.1. Создайте ключ (один раз — и навсегда!)

`keytool` входит в JDK:

```bash
keytool -genkey -v -keystore ~/couple-upload.jks -keyalg RSA -keysize 2048 \
  -validity 10000 -alias couple
```

`keytool` спросит пароль (придумайте и сохраните) и данные владельца —
можно просто нажимать Enter, кроме пароля.

> **Критично важно:** файл `couple-upload.jks` и пароль — это личность
> приложения. Потеряете — не сможете выпускать обновления под тем же
> package name. Сделайте копию в надёжном месте (облако/флешка).
>
> На Windows добавьте флаг `-storetype JKS` и путь вида
> `%USERPROFILE%\couple-upload.jks`.

### 6.2. Файл `keystore.properties`

Создайте файл `client/src-tauri/gen/android/keystore.properties`:

```properties
password=ваш-пароль-от-keystore
keyAlias=couple
storeFile=/home/ваш-логин/couple-upload.jks
```

`storeFile` — **полный путь** к `.jks` (на Windows с двойными слэшами:
`C:\\Users\\Имя\\couple-upload.jks`).

### 6.3. Подключите ключ в `build.gradle.kts`

Откройте `client/src-tauri/gen/android/app/build.gradle.kts`.

1) В начало файла (до всего остального) добавьте импорты:

```kotlin
import java.util.Properties
import java.io.FileInputStream
```

2) Найдите блок `android { ... }` и добавьте `signingConfigs` **перед**
`buildTypes`:

```kotlin
android {
    // ... compileSdk, defaultConfig и т.д. ...

    signingConfigs {
        create("release") {
            val keystorePropertiesFile = rootProject.file("keystore.properties")
            val keystoreProperties = Properties()
            if (keystorePropertiesFile.exists()) {
                keystoreProperties.load(FileInputStream(keystorePropertiesFile))
                keyAlias = keystoreProperties["keyAlias"] as String
                keyPassword = keystoreProperties["password"] as String
                storeFile = file(keystoreProperties["storeFile"] as String)
                storePassword = keystoreProperties["password"] as String
            }
        }
    }

    buildTypes {
        // ...
    }
}
```

3) Внутри `buildTypes` пропишите release-конфигурации использование ключа:

```kotlin
    buildTypes {
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
            // ...остальное содержимое блока оставьте как есть...
        }
    }
```

### 6.4. Соберите

```bash
cd client
npm run tauri:android:apk
```

Готовый подписанный .apk:

```
src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk
```

Проверить подпись можно так: `apksigner verify --print-certs <путь-к-apk>`
(`apksigner` лежит в `$ANDROID_HOME/build-tools/<версия>/`).

> Имя файла без `unsigned` = подпись применилась. Если на выходе
> `app-universal-release-unsigned.apk` — Gradle не увидел
> `keystore.properties`/патч: проверьте путь файла и пункт 6.3.

---

## 7. Версии приложения (versionName / versionCode)

- **versionName** (то, что видно пользователям) — поле `version` в
  `client/src-tauri/tauri.conf.json` (сейчас `0.1.0`);
- **versionCode** (внутренний целочисленный, растёт с каждым релизом) —
  `bundle.android.versionCode` (сейчас `1`).

Перед каждым публичным релизом увеличивайте `versionCode` минимум на 1 —
Google Play и Android отказываются ставить apk с кодом ≤ уже установленного.

---

## 8. Тонкие .apk под конкретные процессоры

Universal .apk содержит нативные библиотеки сразу под 4 архитектуры и потому
весит больше. Реальным телефонам нужен только arm64:

```bash
# только современные телефоны (arm64-v8a) — самый частый случай
npm run tauri android build -- --apk --target aarch64

# или отдельный apk на каждую архитектуру
npm run tauri android build -- --apk --split-per-abi
```

Файлы появятся рядом с universal-версией: `app-aarch64-release.apk`,
`app-armv7a-release.apk` и т.д.

---

## 9. Публикация в Google Play (кратко)

1. Нужен аккаунт разработчика Google Play (разовый взнос $25).
2. Соберите **.aab**: `npm run tauri:android:build` →
   `src-tauri/gen/android/app/build/outputs/bundle/universalRelease/app-universal-release.aab`.
3. Требование Google Play с ноября 2025: нативные библиотеки с поддержкой
   **16-КБ страниц** — при использовании NDK 28+ выполняется автоматически.
4. Первую загрузку сделайте вручную через Play Console (проверка подписи),
   дальнейшие релизы можно автоматизировать через Google Play Developer API.
5. Подпись для Play — **upload key** из раздела 6; сам магазин применит
   ещё и App Bundle-подпись (Play App Signing).

---

## 10. Частые ошибки и решения

| Ошибка | Причина | Решение |
|---|---|---|
| `NDK_HOME environment variable isn't set` при `android init` | переменные не видны в текущем терминале | `echo $NDK_HOME` — пусто? задайте по [2.4](#24-переменные-окружения) и перезапустите терминал |
| `failed to find target with hash string 'android-XX'` | в SDK нет платформы, которую просит Gradle | `$SDKM "platforms;android-XX"` (номер будет в тексте ошибки) |
| `SDK location not found` | Gradle не видит SDK | проверьте `ANDROID_HOME`; либо создайте `src-tauri/gen/android/local.properties` со строкой `sdk.dir=/home/вы/Android/Sdk` |
| `You have not accepted the license agreements` | лицензии SDK | `yes \| $SDKM --licenses` |
| Rust: `linker 'aarch64-linux-android-clang' not found` | `NDK_HOME` указывает не на папку NDK | `ls $NDK_HOME` должен показывать `toolchains/`; поправьте путь |
| `error: linking with cc failed` / `-lunwind` | старый Rust или старый NDK | `rustup update stable`; используйте NDK 28+, либо r26d как запасной вариант |
| `adb devices` — пусто | отладка не включена / кабель / udev | [раздел 5](#5-разработка-прямо-на-телефоне-hot-reload); попробуйте `adb kill-server && adb start-server` |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` при установке | на телефоне стоит версия с другой подписью (например, debug) | удалите старое приложение с телефона и ставьте заново |
| На выходе `app-universal-release-unsigned.apk` | Gradle не применил signingConfig | проверьте [6.2](#62-файл-keystoreproperties) и [6.3](#63-подключите-ключ-в-buildgradlekts), затем пересоберите |
| Gradle висит на `Downloading https://services.gradle.org/...` | первая сборка качает Gradle | нужен интернет; можно поставить Gradle в систему и включить offline-режим |
| `OutOfMemoryError` в Gradle | мало памяти JVM | в `gen/android/gradle.properties` добавьте `org.gradle.jvmargs=-Xmx4g` |
| `Unable to determine activity` / приложение ставится, но не запускается | повреждённый `gen/` | удалите `src-tauri/gen` и повторите `npm run tauri:android:init` (правки из раздела 6 придётся применить заново) |

> После удаления/пересоздания `gen/` всегда восстанавливайте:
> `keystore.properties` и патч `build.gradle.kts` (раздел 6).

---

## 11. Что уже адаптировано в репозитории

Чтобы проект собирался под Android «из коробки», в нём уже сделано:

- **`client/src-tauri/tauri.conf.json`** — стабильный `identifier`
  `app.sn.couple` (package name приложения), `bundle.android.minSdkVersion: 24`
  (Android 7.0+), `bundle.android.versionCode: 1`;
- **`client/src-tauri/Cargo.toml`** — crate-type `staticlib/cdylib/rlib`
  (обязательно для мобильных сборок), release-профиль с `lto` и `strip`
  (меньше размер бинарника);
- **`client/src-tauri/src/lib.rs`** — мобильная точка входа
  `#[cfg_attr(mobile, tauri::mobile_entry_point)]`;
- **`client/scripts/generate-icons.mjs`** — генерирует `src-tauri/app-icon.png`
  и все размеры иконок, из которых `android init` собирает mipmap-набор;
- **`client/package.json`** — скрипты `tauri:android:*`;
- **`client/src-tauri/.gitignore`** — `gen/` не попадает в git.

Известное ограничение: вибрация через `navigator.vibrate` в Android WebView
не поддерживается системой, поэтому на телефоне вибро-отклик может не
работать (ошибок не вызывает). Если захотите настоящую вибрацию — подключите
официальный плагин `@tauri-apps/plugin-haptics`.

---

## 12. TL;DR — чек-лист

```bash
# 0) один раз: JDK 21, SDK (platform-tools, android-37, build-tools, NDK 28+), rustup-таргеты
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
export JAVA_HOME=... ANDROID_HOME=... NDK_HOME=...   # в ~/.bashrc

# 1) один раз: сгенерировать Android-проект
cd client && npm install && npm run tauri:android:init

# 2) debug-apk на телефон — сразу работает
npm run tauri:android:apk:debug
adb install -r src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk

# 3) release-apk: создать ключ + keystore.properties + патч build.gradle.kts (раздел 6), затем
npm run tauri:android:apk
# → src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk
```
