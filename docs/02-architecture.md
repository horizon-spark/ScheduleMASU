# 02. Архитектура

## 2.1. Контекст системы

```mermaid
flowchart LR
    Student[Студент] -->|Логин, просмотр расписания| Mobile[Мобильное приложение<br/>Expo / React Native]
    Mobile -->|REST + Bearer token| Nginx[Nginx<br/>TLS, reverse proxy]
    Nginx -->|/api, /health, /ready| API[API-прокси<br/>Express / Node.js]
    API -->|LDAP bind и поиск| LDAP[(LDAP<br/>университета)]
    API -->|refresh-токены, кеш,<br/>rate-limit| Redis[(Redis 7)]
    API -->|Bearer token<br/>служебный| Upstream[Внешний API<br/>расписания]
```

Система состоит из четырёх исполняемых частей:

1. **Мобильный клиент** — единственная пользовательская точка входа.
2. **Nginx** — принимает HTTP/HTTPS, проксирует запросы в API, отдаёт JSON
   вместо HTML-страниц ошибок.
3. **API-прокси** — авторизация, выдача токенов, проксирование расписания,
   кеш, лимиты, health-проверки.
4. **Redis** — единственное состояние вне процесса API: refresh-сессии,
   счётчики rate-limit и кеш ответов upstream.

Внешние зависимости: LDAP университета и внешний API расписания.

## 2.2. Компоненты и ответственность

### Мобильный клиент (`mobile/`)

| Слой | Файлы | Ответственность |
|---|---|---|
| Маршрутизация | `src/app/**` | Экраны Expo Router, группы `(auth)`, `(app)`, корневой Stack, редиректы |
| Контекст авторизации | `src/context/AuthContext.tsx` | Восстановление сессии, вход, выход, хранение токенов в SecureStore |
| Сетевой статус | `src/context/NetworkStatusContext.tsx` | Определение офлайна через `expo-network` |
| HTTP-клиент | `src/api/client.ts` | Base URL, HTTPS-проверка, access-токен, refresh-очередь, обработка 401 |
| Авторизация | `src/api/auth.ts` | Вызовы login/logout, маппинг серверных ошибок в русские сообщения |
| Расписание | `src/api/schedule.ts` | Типизированные вызовы эндпоинтов расписания |
| Нормализация | `src/api/normalize.ts` | Приведение неполных ответов upstream к безопасной форме |
| Повторы | `src/api/retry.ts` | Bounded retry для временных ошибок |
| Состояние расписания | `src/hooks/useSchedule.ts` | Cache-first загрузка, недели, субъекты, ревалидация, гонки |
| Выбор профиля | `src/hooks/useProfileSelection.ts` | Факультеты, курсы, группы, миграция подгрупп |
| Кеш | `src/utils/scheduleCache.ts` | AsyncStorage + память, TTL, очистка, prune |
| Хранилище выбора | `src/utils/storage.ts` | Выбранные факультет, курс, группа, субъект |
| UI | `src/components/**` | Карточки, дни, недели, модалки, профиль, ошибки |

### API-прокси (`api/`)

| Модуль | Файл | Ответственность |
|---|---|---|
| Точка входа | `server.js` | Кластер воркеров, HTTP-таймауты, graceful shutdown |
| Приложение | `src/app.js` | Express, helmet, CORS, body-parser, маршруты, обработка ошибок |
| Конфигурация | `src/config.js` | Чтение env, production-проверки, значения по умолчанию |
| LDAP | `src/ldap.js` | Настройка Passport LDAP-стратегии |
| Токены | `src/auth/tokens.js` | Подпись access, выдача/проверка/отзыв refresh |
| Защита маршрутов | `src/middleware/auth.js` | Проверка Bearer access-токена |
| Лимиты | `src/middleware/rateLimit.js` | Login, общий API, fresh-лимит |
| Логирование | `src/middleware/requestLogger.js` | X-Request-Id, дочерний логгер, длительность запроса |
| Логгер | `src/logger.js` | Pino, redaction секретов, pretty в dev |
| Redis | `src/redis.js` | Ленивое подключение, таймауты, reconnect, деградация |
| Кеш | `src/cache.js` | TTL-кеш, stale-if-error, force refresh |
| Маршруты авторизации | `src/routes/auth.js` | login, refresh, logout, me |
| Маршруты расписания | `src/routes/schedule.js` | Проксирование upstream, валидация, кеш |
| Health | `src/routes/health.js` | liveness и readiness |

### Инфраструктура

| Компонент | Файлы | Ответственность |
|---|---|---|
| Docker Compose | `api/docker-compose.yml` | Redis, API, Nginx, сеть, volume, healthchecks, логи |
| Dev-оверлей | `api/docker-compose.dev.yml` | `NODE_ENV=development` для API |
| TLS-оверлей | `api/docker-compose.tls.yml` | 443, TLS-конфиг, сертификаты |
| Nginx | `api/nginx/nginx.conf`, `nginx.tls.conf` | Reverse proxy, JSON-ошибки, TLS, security headers |
| CI/CD | `.github/workflows/ci.yml` | Линтеры, тесты, сборка и публикация образов в GHCR |
| Pull-деплой | `api/deploy/**` | systemd-таймер, скачивание образов, переключение ревизии |

## 2.3. Структура репозитория

```text
ScheduleMASU/
├── .github/workflows/ci.yml     CI/CD: тесты и Docker-образы
├── api/
│   ├── server.js                Кластер и HTTP-сервер
│   ├── src/
│   │   ├── app.js               Express-приложение
│   │   ├── config.js            Конфигурация из env
│   │   ├── ldap.js              Passport LDAP
│   │   ├── redis.js             Redis-клиент
│   │   ├── cache.js             Кеш и stale-if-error
│   │   ├── logger.js            Pino
│   │   ├── auth/tokens.js       JWT и refresh-сессии
│   │   ├── middleware/          auth, rateLimit, requestLogger
│   │   └── routes/              auth, schedule, health
│   ├── test/                    node:test + supertest
│   ├── nginx/                   Конфиги и Dockerfile Nginx
│   ├── deploy/                  deploy.sh, systemd, пример env
│   ├── scripts/                 Установка TLS и self-signed сертификат
│   ├── docker-compose*.yml      Базовый, dev и TLS-оверлеи
│   └── Dockerfile               Node 24 Alpine, непривилегированный пользователь
├── mobile/
│   ├── src/
│   │   ├── app/                 Экраны Expo Router
│   │   ├── api/                 HTTP-клиент, авторизация, расписание, нормализация
│   │   ├── components/          UI-компоненты
│   │   ├── constants/           Тема, календарь
│   │   ├── context/             AuthContext, NetworkStatusContext
│   │   ├── hooks/               useSchedule, useProfileSelection
│   │   ├── types/               Модель субъекта расписания
│   │   └── utils/               Кеш, storage, ошибки, группы, субъекты
│   ├── app.json                 Expo-конфиг
│   ├── app.config.js            Динамический конфиг (HTTPS, cleartext)
│   ├── eas.json                 Профили EAS
│   └── assets/                  Иконки, splash, бренд
├── docs/                        Эта документация
├── README.md                    Быстрый старт
└── HANDOFF.md                   Операционный контекст
```

## 2.4. Runtime-топология

```mermaid
flowchart TB
    subgraph Host[Сервер / Docker host]
        subgraph Net[app-network, bridge]
            NginxC[nginx<br/>container: ldap-nginx<br/>:80 / :443]
            APIC[api<br/>container: ldap-api<br/>expose 3000]
            RedisC[redis<br/>container: ldap-redis<br/>:6379]
        end
        Volume[(volume<br/>schedulemasu-redis-data)]
        Certs[nginx/certs<br/>fullchain.pem, privkey.pem]
    end

    Internet[Клиент в сети университета] -->|HTTP/HTTPS| NginxC
    NginxC -->|proxy_pass api:3000| APIC
    APIC -->|TCP| RedisC
    RedisC --- Volume
    NginxC -.->|read-only| Certs
    APIC -->|LDAP| LDAP[(LDAP)]
    APIC -->|HTTPS| Upstream[Upstream API]
```

Особенности:

- Nginx — единственный сервис, публикующий порты наружу.
- API не публикует порт на хост, доступен только внутри `app-network`.
- Redis не публикует порт на хост.
- Сертификаты монтируются в Nginx read-only.
- Redis использует named volume `schedulemasu-redis-data` с AOF.

## 2.5. Поток входа

```mermaid
sequenceDiagram
    participant U as Пользователь
    participant M as Mobile
    participant N as Nginx
    participant A as API
    participant L as LDAP
    participant R as Redis

    U->>M: Логин и пароль
    M->>N: POST /api/login
    N->>A: proxy_pass
    A->>A: loginLimiter (10 / 15 мин)
    A->>L: bind сервисной учёткой + поиск пользователя
    L-->>A: displayName, mail, sAMAccountName
    A->>A: профиль требует sAMAccountName
    A->>A: signAccess (15 мин)
    A->>R: SET rt:jti, SADD rt:user:sub
    R-->>A: OK
    A-->>M: accessToken, refreshToken, user
    M->>M: SecureStore + память
    M-->>U: Экран расписания
```

Если LDAP недоступен по таймауту, API отвечает `503 LDAP_UNAVAILABLE` с
`Retry-After: 5`. Если учётные данные неверны — `401 INVALID_CREDENTIALS`.
Если Redis недоступен, а он настроен, refresh-токен не выдаётся:
`503 TOKEN_STORE_UNAVAILABLE`.

## 2.6. Поток запроса расписания и кеша

```mermaid
flowchart TD
    Start["GET /api/groups/:uid/schedule/:start/:end"] --> Auth{"Access token<br/>валиден?"}
    Auth -->|Нет| E401["401 TOKEN_EXPIRED / INVALID_TOKEN"]
    Auth -->|Да| Fresh{"?fresh=1?"}
    Fresh -->|Нет| Cache{"Свежий ключ<br/>в Redis?"}
    Cache -->|Да| Return["200 + данные"]
    Cache -->|Нет| Upstream["GET upstream"]
    Fresh -->|Да| Upstream
    Upstream -->|Успех| Store["SET key TTL<br/>SET key:stale STALE_TTL"]
    Store --> Return
    Upstream -->|Сеть / 408 / 5xx| Stale{"Есть key:stale?"}
    Stale -->|Да| StaleReturn["200 + X-Data-Stale: 1<br/>+ stale: true в теле"]
    Stale -->|Нет| Error["502 / 504"]
    Upstream -->|4xx| Error
```

- Обычный кеш живёт коротко: от 30 секунд до 10 минут в зависимости от ресурса.
- Последний успешный ответ дополнительно хранится `CACHE_STALE_TTL_SEC`
  (по умолчанию 24 часа).
- Stale не отдаётся на 4xx: это не временная ошибка.
- `?fresh=1` обходит свежий кеш, но при ошибке upstream тоже может отдать stale.

## 2.7. Поток обновления токена на клиенте

```mermaid
sequenceDiagram
    participant C as Компонент / хук
    participant API as api (axios)
    participant Raw as raw (axios)
    participant S as API-прокси
    participant AS as AuthContext

    C->>API: GET /api/...
    API->>S: Authorization: Bearer access
    S-->>API: 401 TOKEN_EXPIRED
    alt refresh уже идёт
        API->>API: запрос в pendingQueue
    else первый 401
        API->>Raw: POST /api/refresh
        Raw->>S: refreshToken
        S->>S: проверка jti в Redis, ротация
        S-->>Raw: новый access + refresh
        Raw-->>API: токены
        API->>AS: onTokensRefreshed
        AS->>AS: SecureStore + state
        API->>API: flushQueue(newAccess)
        API->>S: повтор исходного запроса
        S-->>C: 200
    end
```

Ключевые правила:

- Параллельные 401 не запускают несколько refresh: первый обновляет, остальные
  ждут в очереди.
- Сетевые ошибки и 5xx при refresh **не** разлогинивают: токены остаются,
  чтобы повторить позже.
- `400` или `401` при refresh означают, что сессия действительно невалидна:
  клиент очищает SecureStore, выбор и кеш, затем уходит на экран входа.
- Refresh-токен нельзя использовать как access: API проверяет `type`.

## 2.8. Модель данных

### Основные сущности upstream

```text
Faculty   { fac_id, facultee }
Course    { course_id, course }
Group     { group_id, group, speciality, course_id, fac_id,
            maingroup_id, UID, UID_mg }
Building  { bui_id, building }
Room      { room_id, room, room_type, bui_id }
Teacher   { teacher_id, teacher, UID }
Lesson    { date, slot, day_of_week, type, disciplines, room, teacher,
            subGroups, id?, index? }
```

Особенности:

- Историческая особенность API: факультеты приходят в поле `courses`.
- Для запроса расписания группе нужен `UID`; группы без `UID` отбрасываются.
- Для преподавателя нужны `UID` и имя.
- `subGroups` в расписании группы — подгруппы занятия; в расписании
  преподавателя/аудитории — названия групп.
- `id` есть только в расписании группы, `index` — только в расписании
  преподавателя/аудитории.

### Модель субъекта на клиенте

```ts
type ScheduleSubject =
  | { kind: "group";   uid: string;    title: string; subtitle?: string }
  | { kind: "teacher"; uid: string;    title: string; subtitle?: string }
  | { kind: "room";    roomId: number; title: string; subtitle?: string };
```

Стабильный ключ субъекта:

```text
group:<UID> | teacher:<UID> | room:<room_id>
```

Ключ используется для кеша, сравнения выбранного субъекта и защиты от лишних
перезагрузок.

## 2.9. Принципы проектирования

1. **Прокси как граница доверия.** Служебный токен upstream и LDAP-доступ
   никогда не покидают сервер.
2. **Fail-closed для отзыва токенов.** Если Redis настроен, но недоступен,
   API не выдаёт refresh и не подтверждает его валидность. Лучше временная
   ошибка, чем неотзываемая сессия.
3. **Fail-open для данных.** Если upstream временно упал, прокси отдаёт
   последний успешный ответ с явной пометкой stale. Пользователь видит данные,
   но понимает их возраст.
4. **Клиент не доверяет форме ответа.** Все ответы проходят нормализацию;
   битые элементы отбрасываются, экран не падает.
5. **Cache-first на клиенте.** Сначала показываем локальные данные, затем
   тихо обновляем. Спиннер — только когда данных нет.
6. **Один источник состояния на сервере.** Redis хранит сессии, лимиты и кеш;
   API-процессы остаются stateless и могут масштабироваться воркерами.
7. **Безопасные значения по умолчанию.** Production не стартует со слабым
   `JWT_SECRET` и без `REDIS_URL`; CORS в production выключен, пока не задан
   `CORS_ORIGINS`.
8. **Понятные отказы.** Nginx отдаёт JSON, API — коды ошибок, клиент —
   русские сообщения и кнопки повтора.

## 2.10. Масштабирование и ограничения

### Что уже поддерживает масштабирование

- Node.js cluster: число воркеров задаётся `WEB_CONCURRENCY` или равно
  `os.availableParallelism()`.
- API не хранит сессии в памяти: refresh-токены, лимиты и кеш — в Redis.
- Rate-limit через `rate-limit-redis` общий для всех воркеров и реплик.
- Nginx может проксировать на несколько API-инстансов при изменении upstream.

### Ограничения текущей архитектуры

- Один сервер и один Redis: нет репликации и автоматического failover.
- Нет базы данных: история, аудит и пользовательские настройки не хранятся.
- Нет фонового прогрева кеша: первый запрос после истечения TTL идёт в
  upstream.
- Нет автоматического rollback при неудачном health-check деплоя.
- Нет E2E-тестов и тестов на реальном LDAP.
- Нет распределённой трассировки: есть только сквозной `X-Request-Id`.
- TLS-контур внутренний: публичного домена и внешнего доступа нет.

## 2.11. Границы ответственности при отказе

| Отказ | Поведение |
|---|---|
| Redis недоступен, `REDIS_URL` задан | `/ready` → 503; login/refresh → 503; кеш не работает; обычные запросы расписания идут в upstream без кеша |
| Redis не задан (dev) | Кеш отключён; refresh не отзывается; rate-limit в памяти процесса |
| LDAP недоступен | `/ready` → 503; login → 503 `LDAP_UNAVAILABLE` |
| Upstream недоступен | 502/504; при наличии stale — 200 + `stale: true` |
| Upstream вернул 401/403 | 502 `Upstream auth misconfigured` — проблема конфигурации токена |
| Клиент без сети | Локальный кеш + баннер; повторная загрузка после восстановления |
| Refresh истёк/отозван | Клиент очищает сессию и уходит на вход |
| Неверный JSON в запросе | 400 `Bad request` |
| Слишком большое тело | 413 `Payload too large` |
