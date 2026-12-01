# 07. Разработка

## 7.1. Требования

| Инструмент | Версия |
|---|---|
| Node.js | 22+ (CI и Docker — 24) |
| npm | С закоммиченным `package-lock.json` (lockfile v3) |
| Docker | Engine + Compose v2 — для API |
| Expo Go | Для быстрого запуска клиента |
| Android-устройство / эмулятор | Для проверки UI и release-сборки |

Корневого `package.json` нет: `api/` и `mobile/` — независимые пакеты.

## 7.2. Установка

```bash
cd api && npm ci
cd mobile && npm ci
```

- `npm ci` — для чистого клона, CI и воспроизводимости; не меняет lock-файл.
- `npm install` — при изменении зависимостей; обновлённый lock нужно
  коммитить.
- Новые Expo-пакеты ставить через `npx expo install <package>`, а не
  `npm install`.

## 7.3. Окружение

```bash
cp api/.env.example api/.env
cp mobile/.env.example mobile/.env
```

### API

Минимум для локального запуска без Docker:

```bash
NODE_ENV=development
JWT_SECRET=dev-secret
# REDIS_URL можно не задавать
LDAP_URL=ldap://...
LDAP_BIND_DN=...
LDAP_BIND_CREDENTIALS=...
LDAP_SEARCH_BASE=...
SCHEDULE_API_URL=https://...
SCHEDULE_API_BEARER_TOKEN=...
```

`.env.example` рассчитан на production: в нём `NODE_ENV=production` и короткий
`JWT_SECRET`. Без правки этих значений процесс намеренно не стартует.

### Mobile

```bash
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1/api
# Для preview с HTTP:
# EXPO_PUBLIC_ALLOW_HTTP=1
```

`EXPO_PUBLIC_*` встраивается в бандл при старте dev-сервера. После правки
`.env` перезапустите Expo; при проблемах с кешем — `npx expo start -c`.

Если API запущен напрямую без Nginx, используйте порт `3000`:
`http://127.0.0.1:3000/api`, для Android-эмулятора — `http://10.0.2.2:3000/api`.

### Адрес API по платформам

| Где запущен клиент | `EXPO_PUBLIC_API_BASE_URL` |
|---|---|
| Android-эмулятор | `http://10.0.2.2/api` |
| iOS-симулятор, web | `http://127.0.0.1/api` |
| Физический телефон | `http://<LAN-IP-компьютера>/api` |

`localhost` с телефона указывает на сам телефон и не сработает. Телефон и
компьютер должны быть в одной сети, порт 80 открыт в файрволе. HTTP допустим
только в development/preview; production требует HTTPS.

## 7.4. Запуск

### API без Docker

```bash
cd api
npm run dev
```

Или с Redis:

```bash
docker run -d --rm --name schedulemasu-redis -p 6379:6379 redis:7-alpine
# REDIS_URL=redis://127.0.0.1:6379 в api/.env
npm run dev
```

### API в Docker

```bash
cd api
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
curl http://127.0.0.1/health
```

### Мобильный клиент

```bash
cd mobile
npx expo start
# или
npm run android
npm run web
```

## 7.5. Команды

### API

| Команда | Что делает |
|---|---|
| `npm start` | Запуск `node server.js` |
| `npm run dev` | Запуск с `--watch` |
| `npm test` | `node --test` |
| `npm run lint` | ESLint |
| `npm audit --omit=dev --audit-level=high` | Аудит production-зависимостей |

### Mobile

| Команда | Что делает |
|---|---|
| `npm start` | Expo dev server |
| `npm run android` | Android |
| `npm run ios` | iOS (в релизе не используется) |
| `npm run web` | Web |
| `npm test` | Vitest |
| `npx tsc --noEmit` | Typecheck |
| `npm run lint` | `expo lint` |
| `npx expo-doctor` | Диагностика зависимостей |
| `npx expo install --check` | Проверка совместимости пакетов |
| `npx expo export --platform web` | Production web-бандл |

Для web-export нужен HTTPS-адрес API:

```bash
EXPO_PUBLIC_API_BASE_URL=https://example.com/api npx expo export --platform web
```

Windows PowerShell:

```powershell
$env:EXPO_PUBLIC_API_BASE_URL='https://example.com/api'; npx expo export --platform web
```

## 7.6. Тесты

### API

```bash
cd api
npm test
```

25 тестов, `node:test` + `supertest`, внешние зависимости замоканы.

| Файл | Что проверяет |
|---|---|
| `test/api.test.js` | Health, security headers, CORS, отсутствие токена, refresh как access, проксирование `/api/update`, битый JSON, ротация refresh, сохранение профиля, невалидный/просроченный refresh, logout, `/api/me`, маппинг 404 и 5xx, rate-limit fresh |
| `test/cache.test.js` | Запись fresh и stale, отдача stale при ошибке, отсутствие stale, 404 не отдаёт stale, stale при force refresh |
| `test/tokens.test.js` | Хранение refresh и индекс пользователя, отзыв одного токена, отзыв всех сессий, отказ без username |

Тесты не требуют реальных Redis и LDAP. Для upstream поднимается локальный
HTTP-сервер.

### Mobile

```bash
cd mobile
npm test
```

40 тестов, Vitest.

| Файл | Что проверяет |
|---|---|
| `src/api/normalize.test.ts` | Безопасные значения по умолчанию, `subGroups`, битые элементы, массив вместо объекта, stale, приведение чисел, фильтрация групп/преподавателей |
| `src/api/retry.test.ts` | Повторяемые и неповторяемые ошибки, число попыток, `onRetry`, отмена |
| `src/constants/schedule.test.ts` | Понедельник недели, индекс дня, стартовая позиция (включая воскресенье), чётность, недели семестра, форматирование |
| `src/utils/cachePolicy.test.ts` | Просроченные записи, битые timestamps, лимит записей, отсутствие лишних удалений |
| `src/utils/apiError.test.ts` | Таймаут, сеть, HTTP-статусы, серверное сообщение, fallback, отсутствие секретов в summary |

### Полная проверка перед коммитом

```bash
# API
cd api
npm run lint && npm test

# Mobile
cd mobile
npm test && npx tsc --noEmit && npm run lint
```

## 7.7. CI

`.github/workflows/ci.yml` запускается на push в `main`, теги `v*`, pull
request и вручную.

Проверки:

- API: `npm ci`, lint, tests, audit.
- Mobile: `npm ci`, `tsc --noEmit`, lint, tests, audit.
- Docker: сборка и публикация образов после успешных проверок.

CI использует Node 24 и кеш npm по lock-файлам пакетов.

## 7.8. Соглашения

### Общие

- Секреты, `.env`, сертификаты и ключи подписи не коммитить.
- Перед изменениями проверять `git status`.
- Коммиты — в стиле Conventional Commits (`feat:`, `fix:`, `docs:`,
  `chore:`), как в истории проекта.
- Не пушить без явного разрешения.
- Для API использовать Node 24-совместимые команды: `node --test` без
  каталога.

### API

- CommonJS, без TypeScript.
- Express 4, маршруты собираются фабриками (`buildAuthRouter`,
  `buildScheduleRouter`, `buildHealthRouter`).
- Валидация параметров — до обращения к upstream.
- Новый кешируемый ресурс получает ключ и TTL в `TTL`.
- Ошибки upstream маппятся в понятные статусы, детали — в лог.
- Логи через `req.log`, без токенов и паролей.
- Тесты — `node:test` + `supertest`; внешние зависимости мокаются.

### Mobile

- TypeScript strict.
- Expo Router: экраны только в `src/app`, остальное — вне `src/app`.
- Новые экраны — файл в `src/app`, при необходимости `_layout.tsx`.
- Новые Expo-пакеты — через `npx expo install`.
- Нативные папки `ios/` и `android/` не создавать и не редактировать вручную:
  используется Continuous Native Generation.
- Компоненты не должны знать о сети: данные приходят из хуков/API.
- Все ответы upstream проходят через нормализацию.
- Ошибки для пользователя — на русском, коротко и с действием.
- Доступность: `accessibilityRole`, `accessibilityLabel`,
  `accessibilityState`, live regions, touch-target ≥ 44 pt.
- Крупный шрифт: для фиксированных высот использовать `fontScaleCaps`.
- Тесты — для чистой логики (даты, кеш, нормализация, ошибки, retry).

### Именование

- API-роуты — kebab-case и множественное число (`/faculties`, `/teachers`).
- Ключи кеша — `sched:<resource>`.
- Ключи AsyncStorage — camelCase (`selectedGroup`).
- Ключи SecureStore — `accessToken`, `refreshToken`, `userInfo`.

## 7.9. Как добавить эндпоинт

1. Определить upstream-путь и форму ответа.
2. Добавить маршрут в `api/src/routes/schedule.js`.
3. Провалидировать параметры регуляркой/диапазоном.
4. Выбрать ключ кеша и TTL в `TTL`.
5. Проверить маппинг ошибок upstream.
6. Добавить тест в `api/test/api.test.js`.
7. Добавить типизированную функцию в `mobile/src/api/schedule.ts`.
8. При необходимости добавить нормализацию в `mobile/src/api/normalize.ts` и
   тест.
9. Обновить документацию `docs/03-api.md`.

## 7.10. Как добавить экран

1. Создать файл в `mobile/src/app` (или в нужной группе).
2. Добавить `Stack.Screen` / `Tabs.Screen` при необходимости.
3. Учесть safe area и `StatusBar`.
4. Добавить `accessibilityRole`, `accessibilityLabel`, `accessibilityState`.
5. Проверить крупный шрифт (`fontScaleCaps`) и маленький экран.
6. Проверить пустое, загрузочное и ошибочное состояние.
7. Добавить тесты для вынесенной логики.
8. Проверить `npx tsc --noEmit`, `npm run lint`, `npm test`.
9. По возможности проверить `expo export --platform web` и Android-устройство.

## 7.11. Release-процесс клиента

Целевая площадка — RuStore, Android. Подробный чек-лист — в
[`mobile/RELEASE.md`](../mobile/RELEASE.md).

Коротко:

1. Решить package name: обновление старого `com.pmi.mauverse2` или новое
   приложение.
2. Настроить EAS credentials и production env.
3. Собрать production APK:

   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```

4. Проверить versionCode, подпись и установку.
5. Подготовить иконку, скриншоты, описание, категорию, рейтинг.
6. Опубликовать политику конфиденциальности по публичному URL.
7. Загрузить APK в RuStore и проверить обновление.

До фиксации package name APK в RuStore не загружать.

## 7.12. Troubleshooting

| Симптом | Решение |
|---|---|
| `npm` не запускается в PowerShell | Используйте `npm.cmd` или `cmd /c npm ...` |
| API падает с `JWT_SECRET must be at least 32 characters` | Для Docker используйте dev-оверлей; локально `NODE_ENV=development` |
| API падает с `REDIS_URL is required in production` | Задайте `REDIS_URL` или `NODE_ENV=development` |
| `/ready` 503 | Смотрите `checks.redis` и `checks.ldap` |
| Телефон не видит API | LAN-IP, одна сеть, порт 80, файрвол |
| Изменения `.env` не применяются | Перезапустите Expo с `-c` |
| `npm ci` падает | `npm install` и коммит lock-файла |
| Типы падают после обновления Expo | `npx expo install --check`, `npx expo-doctor` |
| Web-export падает | Нужен HTTPS-адрес API |
| Android-сборка не доверяет TLS | Managed-профиль или network security config |
| `expo-doctor` предупреждает о версиях | `npx expo install --fix` |

## 7.13. Известные пробелы

- Нет E2E-тестов и тестов на реальном LDAP.
- В CI нет `expo-doctor`, `trivy`, `gitleaks`, Dependabot.
- Нет smoke-теста Docker-образа.
- Нет тестов на компоненты и хуки (только чистая логика).
- Нет проверки релизной Android-сборки в CI.
- Нет политики конфиденциальности с публичным URL.
- Нет мониторинга и алертов.
- Нет автоматического rollback.
- TLS-контур не проверен на реальных устройствах с корпоративным CA.

## 7.14. Полезные команды

```bash
# Mobile
cd mobile
npm ci
npm test
npx tsc --noEmit
npm run lint
npx expo start -c
npx expo-doctor

# API
cd api
npm ci
npm test
npm run lint

# Локальный API без Redis
cd api
NODE_ENV=development REDIS_URL= npm run dev

# Docker dev
cd api
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build

# Логи
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f api

# Остановка
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
```
