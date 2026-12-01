# 03. API-прокси: справочник

## 3.1. Общие сведения

| Параметр | Значение |
|---|---|
| Базовый URL в разработке (Docker + Nginx) | `http://127.0.0.1/api` |
| Базовый URL при прямом запуске API | `http://127.0.0.1:3000/api` |
| Базовый URL в production | `https://<домен>/api` |
| Формат | JSON |
| Аутентификация | `Authorization: Bearer <accessToken>` |
| Кодировка | UTF-8 |
| Лимит тела запроса | 100 КБ |
| Таймаут мобильного клиента | 15 секунд |
| Таймаут upstream | 10 секунд |
| Максимальный размер ответа upstream | 5 МБ |

Ответы авторизации и ошибок используют поле `success`. `/health` и `/ready`
возвращают собственные структуры, а ответы расписания проксируются из
upstream. Ошибки обычно содержат `code` и `message`.

Сквозной идентификатор запроса:

- API принимает `X-Request-Id` от Nginx или клиента, если он соответствует
  `^[A-Za-z0-9._-]{1,64}$`;
- иначе генерирует UUID;
- возвращает его в заголовке ответа `X-Request-Id`;
- передаёт его в upstream;
- включает его в логи.

## 3.2. Аутентификация

### POST /api/login

Проверяет доменную учётную запись через LDAP и выдаёт пару токенов.

**Запрос**

```http
POST /api/login
Content-Type: application/json

{
  "username": "ivanov",
  "password": "secret"
}
```

**Успешный ответ — 200**

```json
{
  "success": true,
  "accessToken": "<jwt>",
  "refreshToken": "<jwt>",
  "expiresIn": 900,
  "user": {
    "username": "ivanov",
    "displayName": "Иванов Иван Иванович",
    "email": "ivanov@example.ru"
  }
}
```

`expiresIn` — секунды жизни access-токена. Клиент его не использует для
планирования, но поле остаётся частью контракта.

**Ошибки**

| Статус | Код | Причина |
|---|---|---|
| 400 | — | Битый JSON или превышен лимит тела |
| 401 | `INVALID_CREDENTIALS` | Неверный логин или пароль |
| 429 | `RATE_LIMITED` | Больше 10 неудачных попыток за 15 минут для пары IP + логин |
| 500 | `LDAP_ERROR` | Непредвиденная ошибка LDAP |
| 502 | `LDAP_PROFILE_INCOMPLETE` | В LDAP-профиле нет `sAMAccountName` |
| 503 | `LDAP_UNAVAILABLE` | LDAP не ответил вовремя; заголовок `Retry-After: 5` |
| 503 | `TOKEN_STORE_UNAVAILABLE` | Redis недоступен, refresh-токен нельзя сохранить |

**Особенности**

- Пароль не логируется и не сохраняется.
- Успешные входы не учитываются в лимите (`skipSuccessfulRequests: true`).
- Профиль требует `sAMAccountName`; без него вход отклоняется, потому что
  логин используется как `sub` refresh-токена.
- LDAP-поиск по умолчанию ищет по `sAMAccountName` или `userPrincipalName`.

---

### POST /api/refresh

Обменивает refresh-токен на новую пару токенов. Выполняет ротацию: старый
`jti` удаляется, выдаётся новый refresh.

**Запрос**

```http
POST /api/refresh
Content-Type: application/json

{
  "refreshToken": "<jwt>"
}
```

**Успешный ответ — 200**

```json
{
  "success": true,
  "accessToken": "<new-jwt>",
  "refreshToken": "<new-jwt>",
  "expiresIn": 900
}
```

**Ошибки**

| Статус | Код | Причина |
|---|---|---|
| 400 | — | `refreshToken` отсутствует или не строка |
| 401 | `REFRESH_EXPIRED` | Истёк срок действия refresh |
| 401 | `INVALID_REFRESH` | Подпись, issuer/audience, `type` или `sub` неверны |
| 401 | `REFRESH_REVOKED` | `jti` уже использован или отозван |
| 503 | `TOKEN_STORE_UNAVAILABLE` | Redis недоступен; заголовок `Retry-After: 5` |

**Reuse detection**

Если `jti` не найден в Redis, API считает это возможной кражей:

1. отзывает **все** refresh-сессии пользователя;
2. пишет предупреждение в лог;
3. отвечает `401 REFRESH_REVOKED`.

Клиент в этом случае очищает сессию и просит войти заново.

---

### POST /api/logout

Отзывает refresh-токен.

**Запрос**

```http
POST /api/logout
Content-Type: application/json

{
  "refreshToken": "<jwt>"
}
```

**Ответ — 204 No Content**

Невалидный или отсутствующий refresh не считается ошибкой клиента: API всё
равно отвечает `204`. Access-токен продолжает жить до истечения срока (до
15 минут), потому что он не хранится на сервере.

---

### GET /api/me

Возвращает профиль из access-токена.

**Запрос**

```http
GET /api/me
Authorization: Bearer <accessToken>
```

**Успешный ответ — 200**

```json
{
  "success": true,
  "user": {
    "username": "ivanov",
    "displayName": "Иванов Иван Иванович",
    "email": "ivanov@example.ru"
  }
}
```

**Ошибки**

| Статус | Код | Причина |
|---|---|---|
| 401 | `NO_TOKEN` | Нет заголовка `Authorization` или он не Bearer |
| 401 | `TOKEN_EXPIRED` | Access-токен истёк |
| 401 | `INVALID_TOKEN` | Подпись, issuer/audience или `type` неверны |

## 3.3. Расписание

Все маршруты расписания требуют access-токен. Ответы проксируются из
внешнего API почти без изменений; при отдаче stale-копии добавляется поле
`stale: true`.

### Список эндпоинтов

| Метод | Путь | Upstream | Ключ кеша | TTL, с |
|---|---|---|---|---|
| GET | `/api/faculties` | `/faculties` | `sched:faculties` | 300 |
| GET | `/api/courses` | `/courses` | `sched:courses` | 300 |
| GET | `/api/faculties/:facId/groups` | `/faculties/:facId/groups` | `sched:groups:fac:<facId>` | 300 |
| GET | `/api/faculties/:facId/groups/main` | `/faculties/:facId/groups/main` | `sched:groups:fac:<facId>:main` | 300 |
| GET | `/api/faculties/:facId/courses/:courseId/groups` | `/faculties/:facId/courses/:courseId/groups` | `sched:groups:<facId>:<courseId>` | 300 |
| GET | `/api/faculties/:facId/courses/:courseId/groups/main` | `.../groups/main` | `sched:groups:<facId>:<courseId>:main` | 300 |
| GET | `/api/groups/:uid/subgroups` | `/groups/:uid/subgroups` | `sched:subgroups:<uid>` | 300 |
| GET | `/api/buildings` | `/buildings` | `sched:buildings` | 600 |
| GET | `/api/buildings/:buiId/rooms` | `/buildings/:buiId/rooms` | `sched:rooms:<buiId>` | 600 |
| GET | `/api/teachers` | `/teachers` | `sched:teachers` | 600 |
| GET | `/api/teachers/search?name=` | `/teachers/search?name=` | `sched:teachers:search:<name>` | 300 |
| GET | `/api/groups/:uid/dates` | `/groups/:uid/dates` | `sched:dates:group:<uid>` | 60 |
| GET | `/api/groups/:uid/schedule/today` | `/groups/:uid/schedule/today` | `sched:group:<uid>:today` | 60 |
| GET | `/api/groups/:uid/schedule/:start/:end` | `/groups/:uid/schedule/:start/:end` | `sched:group:<uid>:<start>:<end>` | 60 |
| GET | `/api/teachers/:uid/dates` | `/teachers/:uid/dates` | `sched:dates:teacher:<uid>` | 60 |
| GET | `/api/teachers/:uid/schedule/today` | `/teachers/:uid/schedule/today` | `sched:teacher:<uid>:today` | 60 |
| GET | `/api/teachers/:uid/schedule/:start/:end` | `/teachers/:uid/schedule/:start/:end` | `sched:teacher:<uid>:<start>:<end>` | 60 |
| GET | `/api/rooms/:roomId/schedule/:start/:end` | `/rooms/:roomId/schedule/:start/:end` | `sched:room:<roomId>:<start>:<end>` | 60 |
| GET | `/api/update` | `/` | `sched:update` | 30 |

### Пример ответа расписания

```json
{
  "success": true,
  "update": "2026-11-20 16:43:22",
  "timetable": [
    {
      "date": "2026-11-23",
      "slot": "09:00 - 10:30",
      "day_of_week": "Понедельник",
      "type": "Лекция",
      "disciplines": "Математический анализ",
      "room": "А-101",
      "teacher": "Иванов И.И.",
      "subGroups": ["1 подгруппа"],
      "id": 42
    }
  ]
}
```

При stale-ответе:

```json
{
  "success": true,
  "update": "2026-11-20 16:43:22",
  "timetable": [],
  "stale": true
}
```

Заголовок `X-Data-Stale: 1` дублирует признак для клиентов, которые умеют
читать заголовки.

### Валидация параметров

| Параметр | Правило |
|---|---|
| `facId`, `courseId`, `buiId` | `^[A-Za-z0-9_-]{1,64}$` |
| `uid` группы/преподавателя | `^[A-Za-z0-9_-]{1,64}$` |
| `roomId` | `^[A-Za-z0-9_-]{1,64}$` |
| `start`, `end` | `YYYY-MM-DD` |
| `start` / `end` | `start <= end` |
| `name` в поиске преподавателя | строка, после trim от 2 до 100 символов |

Повторяющийся параметр `?name=a&name=b` приходит массивом и отклоняется с
`400`: API ожидает одну строку.

Все идентификаторы дополнительно кодируются через `encodeURIComponent` при
построении upstream-пути.

### Параметр `?fresh=1`

- Игнорирует свежий кеш и заставляет проксировать запрос в upstream.
- Обновляет и обычный, и stale-кеш.
- При ошибке upstream может вернуть stale-копию.
- Ограничен отдельным лимитом 20 запросов в минуту на пользователя.

Клиент использует его для pull-to-refresh.

## 3.4. Кеширование

### Два ключа на ресурс

Для каждого успешного ответа сохраняются два ключа:

```text
sched:<resource>          TTL = короткий (30–600 секунд)
sched:<resource>:stale    TTL = CACHE_STALE_TTL_SEC (по умолчанию 86400)
```

### Когда отдаётся stale

Stale-копия отдаётся, если upstream завершился ошибкой, которую можно считать
временной:

- нет ответа: сеть, DNS, таймаут;
- HTTP 408;
- HTTP 5xx.

Stale **не** отдаётся на:

- HTTP 4xx (кроме 408);
- ошибку валидации;
- отсутствие stale-копии.

### Запись кеша

Кеш пишется только при непустом результате:

- `undefined` и `null` не сохраняются;
- пустой массив или объект сохраняются как валидный ответ.

### Отказ Redis

Если `REDIS_URL` не задан, кеш полностью отключён: каждый запрос идёт в
upstream. Если Redis задан, но недоступен, `getRedis()` возвращает `null`,
кеш не работает, а `/ready` отвечает 503.

## 3.5. Rate-limit

| Лимитер | Окно | Максимум | Ключ | Сообщение |
|---|---|---|---|---|
| Login | 15 минут | 10 неудачных | `IP + ":" + lowercase(username)` | `Too many login attempts` |
| API | 1 минута | 1000 | IP | `Too many requests` |
| Fresh | 1 минута | 20 | `username` / `sub` / IP | `Too many refresh requests` |

Особенности:

- Успешные входы не считаются (`skipSuccessfulRequests`).
- `passOnStoreError: true`: при отказе Redis лимитер не блокирует запросы.
- Если Redis недоступен, используется `MemoryStore`, счётчики считаются
  отдельно в каждом процессе. В логах появляется предупреждение.
- Ответ лимитера: `429` с `{ success: false, code: "RATE_LIMITED", message }`.

## 3.6. Health и readiness

### GET /health

Liveness-проверка. Не зависит от Redis и LDAP.

```json
{
  "ok": true,
  "pid": 123,
  "uptime": 1234.5,
  "loadavg": [0.1, 0.2, 0.3]
}
```

Всегда `200`, если процесс жив.

### GET /ready

Readiness-проверка. Проверяет Redis и LDAP.

```json
{
  "ok": true,
  "checks": {
    "redis": "ok",
    "ldap": "ok"
  }
}
```

Возможные значения:

| Поле | Значение | Смысл |
|---|---|---|
| `redis` | `ok` | PING успешен |
| `redis` | `disabled` | `REDIS_URL` не задан |
| `redis` | `fail` | Redis задан, но недоступен или PING не ответил за 2 с |
| `ldap` | `ok` | TCP-соединение с LDAP установлено |
| `ldap` | `fail` | TCP-соединение не установлено за 2 с |

Статус ответа: `200`, если всё критичное в порядке, иначе `503`.

LDAP проверяется только TCP-коннектом, без bind: это дешёвая проверка
доступности, а не проверка сервисной учётной записи.

## 3.7. Модель ошибок

### Общие ошибки API

| Статус | Тело | Когда |
|---|---|---|
| 400 | `{ success: false, message: "Bad request" }` | Битый JSON, ошибка body-parser |
| 404 | `{ success: false, message: "Not found" }` | Неизвестный маршрут |
| 413 | `{ success: false, message: "Payload too large" }` | Тело больше 100 КБ |
| 500 | `{ success: false, message: "Internal error" }` | Необработанная ошибка |
| 429 | `{ success: false, code: "RATE_LIMITED", message }` | Превышен лимит |

Детали внутренних ошибок наружу не отдаются, но пишутся в лог.

### Ошибки авторизации

| Статус | Код | Когда |
|---|---|---|
| 401 | `NO_TOKEN` | Нет access-токена |
| 401 | `TOKEN_EXPIRED` | Access истёк |
| 401 | `INVALID_TOKEN` | Неверный access или передан refresh |
| 401 | `INVALID_CREDENTIALS` | Неверный логин/пароль |
| 401 | `INVALID_REFRESH` | Неверный refresh |
| 401 | `REFRESH_EXPIRED` | Refresh истёк |
| 401 | `REFRESH_REVOKED` | Refresh отозван или повторно использован |
| 502 | `LDAP_PROFILE_INCOMPLETE` | В профиле нет `sAMAccountName` |
| 503 | `LDAP_UNAVAILABLE` | LDAP не ответил |
| 503 | `TOKEN_STORE_UNAVAILABLE` | Redis недоступен |

### Маппинг ошибок upstream

| Ситуация | Ответ прокси |
|---|---|
| Таймаут (`ECONNABORTED`, `ETIMEDOUT`) | `504` — `External API timeout, retry later` |
| Upstream 401 или 403 | `502` — `Upstream auth misconfigured` |
| Upstream 404 | `404` — `Resource not found` |
| Upstream 5xx | `502` — `External API error` |
| Нет ответа (сеть, DNS) | `502` — `External API unavailable` |

При 401/403 отдельно логируется подсказка проверить
`SCHEDULE_API_BEARER_TOKEN`.

## 3.8. Переменные окружения

### Сервер

| Переменная | Обязательна | По умолчанию | Описание |
|---|---|---|---|
| `PORT` | Нет | `3000` | Порт API внутри контейнера |
| `NODE_ENV` | Нет | `development` | `production` включает строгие проверки |
| `WEB_CONCURRENCY` | Нет | `0` | Число воркеров cluster; `0` — по числу CPU |
| `LOG_LEVEL` | Нет | `info` / `debug` | Уровень pino |

### JWT

| Переменная | Обязательна | По умолчанию | Описание |
|---|---|---|---|
| `JWT_SECRET` | **Да** | — | Секрет подписи; в production минимум 32 символа |
| `JWT_ACCESS_EXPIRES_IN` | Нет | `15m` | Время жизни access |
| `JWT_REFRESH_EXPIRES_IN` | Нет | `30d` | Время жизни refresh |
| `JWT_REFRESH_TTL_SEC` | Нет | `2592000` | TTL записи refresh в Redis |

> **Замечание.** Ответ `/api/login` и `/api/refresh` возвращает
> `expiresIn: 900` жёстко, независимо от `JWT_ACCESS_EXPIRES_IN`. Клиент это
> поле не использует. Если менять время жизни access, стоит привести ответ
> к конфигурации.

### LDAP

| Переменная | Обязательна | По умолчанию | Описание |
|---|---|---|---|
| `LDAP_URL` | **Да** | — | Например, `ldap://ldap.example.ru:389` |
| `LDAP_BIND_DN` | **Да** | — | DN сервисной учётной записи |
| `LDAP_BIND_CREDENTIALS` | **Да** | — | Пароль сервисной учётной записи |
| `LDAP_SEARCH_BASE` | **Да** | — | База поиска |
| `LDAP_SEARCH_FILTER` | Нет | `(|(sAMAccountName={{username}})(userPrincipalName={{username}}))` | Фильтр поиска |
| `LDAP_SEARCH_ATTRIBUTES` | Нет | `displayName,mail,sAMAccountName` | Атрибуты профиля |
| `LDAP_TIMEOUT_MS` | Нет | `5000` | Таймаут операции |
| `LDAP_CONNECT_TIMEOUT_MS` | Нет | `3000` | Таймаут подключения |

### Redis и кеш

| Переменная | Обязательна | По умолчанию | Описание |
|---|---|---|---|
| `REDIS_URL` | В production **да** | — | Например, `redis://redis:6379` |
| `REDIS_CONNECT_TIMEOUT_MS` | Нет | `2000` | Ожидание Redis при старте |
| `CACHE_STALE_TTL_SEC` | Нет | `86400` | TTL stale-копии |

### CORS

| Переменная | Обязательна | По умолчанию | Описание |
|---|---|---|---|
| `CORS_ORIGINS` | Нет | пусто | Список origin через запятую; `*` открывает всё |

В production при пустом значении CORS выключен. Для нативного клиента CORS
не нужен; он нужен только web-клиенту.

### Внешний API

| Переменная | Обязательна | По умолчанию | Описание |
|---|---|---|---|
| `SCHEDULE_API_URL` | **Да** | — | Базовый URL upstream |
| `SCHEDULE_API_TIMEOUT_MS` | Нет | `10000` | Таймаут запроса |
| `SCHEDULE_API_BEARER_TOKEN` | **Да** | — | Служебный токен upstream |

### Production-проверки

При `NODE_ENV=production` процесс завершается, если:

- не задан `REDIS_URL`;
- `JWT_SECRET` короче 32 символов.

Дополнительно пишется предупреждение, если `SCHEDULE_API_URL` не начинается
с `https://`.

## 3.9. Примеры запросов

### Вход и получение профиля

```bash
curl -s http://127.0.0.1/api/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"ivanov","password":"secret"}'

curl -s http://127.0.0.1/api/me \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

### Расписание группы на неделю

```bash
curl -s "http://127.0.0.1/api/groups/GROUP_UID/schedule/2026-11-23/2026-11-29" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

### Принудительное обновление

```bash
curl -s "http://127.0.0.1/api/groups/GROUP_UID/schedule/2026-11-23/2026-11-29?fresh=1" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

### Обновление сессии

```bash
curl -s http://127.0.0.1/api/refresh \
  -H 'Content-Type: application/json' \
  -d "{\"refreshToken\":\"$REFRESH_TOKEN\"}"
```

### Проверка здоровья

```bash
curl -s http://127.0.0.1/health
curl -s http://127.0.0.1/ready
```

## 3.10. Ограничения и замечания

- API не хранит пароли и не имеет пользовательской базы.
- Access-токен не отзывается: logout удаляет только refresh. Это осознанный
  компромисс ради stateless-проверки; окно риска — до 15 минут.
- `/api/update` проксирует корень upstream и возвращает время последнего
  обновления расписания.
- Ответы upstream не валидируются по схеме на сервере: прокси передаёт их
  как есть, нормализация выполняется на клиенте.
- Кеш не инвалидируется вручную: только TTL и `?fresh=1`.
- Нет версионирования API (`/v1`): контракт фиксирован текущим клиентом.
