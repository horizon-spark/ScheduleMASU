# 06. Развёртывание и эксплуатация

## 6.1. Окружения

| Окружение | Назначение | API | TLS | Клиент |
|---|---|---|---|---|
| Local (без Docker) | Разработка API | `node server.js` | Нет | Expo Go / dev build |
| Docker dev | Локальный стек | Compose + dev-оверлей | Нет | Expo Go / dev build |
| Staging | Внутренний тест | GHCR `:staging` | Пока HTTP | Preview APK |
| Production | Внутренний контур | GHCR `:production` | Планируется | RuStore APK |

Сервер находится за NAT: входящий SSH из GitHub Actions недоступен. Поэтому
используется pull-модель: CI публикует образы, сервер сам забирает их по
таймеру.

## 6.2. Требования

- Node.js 22+ (в CI и Docker используется Node 24).
- npm и закоммиченные `package-lock.json`.
- Docker Engine и Docker Compose v2 — для API.
- Доступ к LDAP и внешнему API расписания.
- Для клиента — Expo Go или development build.
- Для production — домен, сертификат корпоративного CA, открытые 80/443
  внутри сети университета.

## 6.3. Переменные окружения API

Полная таблица — в [03-api.md](./03-api.md#38-переменные-окружения).
Критичные для запуска:

```bash
NODE_ENV=production
JWT_SECRET=<минимум 32 символа>
REDIS_URL=redis://redis:6379
LDAP_URL=ldap://...
LDAP_BIND_DN=...
LDAP_BIND_CREDENTIALS=...
LDAP_SEARCH_BASE=...
SCHEDULE_API_URL=https://...
SCHEDULE_API_BEARER_TOKEN=...
```

Сгенерировать секрет:

```bash
openssl rand -base64 48
# или
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

## 6.4. Локальный запуск без Docker

```bash
cd api
npm ci
cp .env.example .env
```

В `.env`:

```bash
NODE_ENV=development
JWT_SECRET=dev-secret
REDIS_URL=redis://127.0.0.1:6379
```

Redis можно не запускать: удалите или закомментируйте `REDIS_URL`. Тогда кеш
отключён, refresh-токены не отзываются, rate-limit считается в памяти.

```bash
npm run dev
```

Проверка:

```bash
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/ready
```

## 6.5. Docker dev

Базовый compose использует `.env`, где `NODE_ENV=production`. С коротким
`JWT_SECRET` API намеренно не стартует. Для локальной разработки обязателен
dev-оверлей:

```bash
cd api
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

Что поднимается:

| Сервис | Контейнер | Порты | Особенности |
|---|---|---|---|
| `redis` | `ldap-redis` | нет | AOF, volume `schedulemasu-redis-data` |
| `api` | `ldap-api` | `expose 3000` | env_file `.env`, healthcheck `/health` |
| `nginx` | `ldap-nginx` | `80:80` | reverse proxy |

Проверка и логи:

```bash
curl http://127.0.0.1/health
curl http://127.0.0.1/ready
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs -f api
```

Остановка:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
```

Удалить и данные Redis:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml down -v
```

## 6.6. Docker prod (HTTP)

```bash
cd api
docker compose up -d --build
```

Базовый compose:

- публикует только Nginx на 80;
- API доступен только внутри `app-network`;
- Redis доступен только внутри `app-network`;
- ждёт healthy Redis перед стартом API;
- ждёт healthy API перед стартом Nginx;
- пишет логи с ротацией `10 MB × 3`;
- хранит Redis в named volume.

## 6.7. TLS-оверлей

### Схема

- Домен: `srv-project.mauniver.ru`.
- Сертификат: корпоративный CA университета.
- Порты 80/443 не проброшены наружу, доступ только из сети университета.
- Let's Encrypt/HTTP-01 не используется: внешний CA не проверит внутренний
  домен.

### 1. DNS

Во внутренней зоне `mauniver.ru`:

```text
srv-project.mauniver.ru -> <внутренний IP сервера>
```

Проверка:

```bash
getent hosts srv-project.mauniver.ru
# или
nslookup srv-project.mauniver.ru
```

### 2. Сертификат

Нужны:

- `fullchain.pem` — лист + промежуточные CA, без корневого;
- `privkey.pem` — приватный ключ без пароля.

Если CA выдаёт `.pfx`/`.p12`:

```bash
openssl pkcs12 -in cert.pfx -clcerts -nokeys -out leaf.pem
openssl pkcs12 -in cert.pfx -nocerts -nodes -out privkey.pem
# intermediate.pem — цепочка от CA
cat leaf.pem intermediate.pem > fullchain.pem
```

Установка:

```bash
cd /opt/schedulemasu/api
./scripts/install-tls-cert.sh /path/fullchain.pem /path/privkey.pem /path/ca-root.pem
```

Без корневого сертификата:

```bash
./scripts/install-tls-cert.sh /path/fullchain.pem /path/privkey.pem
```

Скрипт:

- проверяет, что сертификат и ключ читаются;
- проверяет цепочку, если передан CA;
- проверяет совпадение публичных ключей;
- кладёт файлы в `nginx/certs/` с правами `600`;
- каталог исключён из git, поэтому `git checkout --force` его не удаляет.

### 3. Запуск

```bash
cd /opt/schedulemasu/api
docker compose -f docker-compose.yml -f docker-compose.tls.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.tls.yml up -d --no-build
```

Для pull-деплоя в `/etc/schedulemasu/deploy.env`:

```bash
COMPOSE_FILES="-f docker-compose.yml -f docker-compose.tls.yml"
```

Затем:

```bash
sudo systemctl start schedulemasu-deploy.service
sudo journalctl -u schedulemasu-deploy.service -n 100 --no-pager
```

### 4. Firewall

```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
```

Порты должны быть открыты даже при доступе только из внутренней сети.

### 5. Проверка

```bash
curl -I http://srv-project.mauniver.ru/health   # 301 → https
curl https://srv-project.mauniver.ru/health
curl https://srv-project.mauniver.ru/ready

openssl s_client -connect srv-project.mauniver.ru:443 \
  -servername srv-project.mauniver.ru \
  -CAfile /path/ca-root.pem </dev/null
```

### 6. Продление

Корпоративный сертификат продлевается вручную:

```bash
cd /opt/schedulemasu/api
./scripts/install-tls-cert.sh /path/new-fullchain.pem /path/new-privkey.pem /path/ca-root.pem
docker compose -f docker-compose.yml -f docker-compose.tls.yml exec nginx nginx -s reload
```

Для локальной проверки без корпоративного CA:

```bash
./scripts/generate-self-signed-cert.sh srv-project.mauniver.ru <внутренний-IP>
```

Self-signed — только для тестов, не для приложения.

### 7. Доверие к CA на устройствах

- **Android:** пользовательский CA не доверяется приложениям без
  managed-профиля или development build с network security config.
- **iOS:** установить профиль CA и включить полное доверие в
  `Settings → General → About → Certificate Trust Settings`.
- **Expo Go** может не доверять пользовательскому CA.

## 6.8. CI/CD

Файл: `.github/workflows/ci.yml`.

### Jobs

| Job | Что делает |
|---|---|
| `api` | `npm ci`, lint, tests, `npm audit --omit=dev --audit-level=high` |
| `mobile` | `npm ci`, `tsc --noEmit`, lint, tests, audit |
| `docker` | После успешных `api` и `mobile`: buildx, login GHCR, сборка и публикация образов |

### Образы

- `ghcr.io/horizon-spark/schedulemasu-api`
- `ghcr.io/horizon-spark/schedulemasu-nginx`

### Теги

| Событие | Теги |
|---|---|
| Push в `main` | `sha-<commit>`, `main`, `staging`, `latest` |
| Push тега `v*` | `sha-<commit>`, `<версия>`, `production` |
| Pull request | Образы собираются, но не публикуются |

SSH-деплоя из Actions нет: сервер за NAT.

## 6.9. Pull-деплой

### Файлы

```text
api/deploy/deploy.sh
api/deploy/deploy.env.example
api/deploy/systemd/schedulemasu-deploy.service
api/deploy/systemd/schedulemasu-deploy.timer
```

### Как работает

1. systemd-таймер запускает `schedulemasu-deploy` каждые 5 минут
   (`OnBootSec=2min`, `RandomizedDelaySec=30s`, `Persistent=true`).
2. Скрипт читает `/etc/schedulemasu/deploy.env`.
3. Берёт lock `/var/lock/schedulemasu-deploy.lock`; параллельный запуск
   выходит.
4. Логинится в GHCR, если задан `GHCR_TOKEN`.
5. Выполняет `docker compose pull api nginx`.
6. Проверяет, что образы существуют.
7. Читает image ID и label `org.opencontainers.image.revision`.
8. Если `PULL_GIT=1`, делает `git fetch` и `git checkout --force` на ревизию
   образа.
9. Сравнивает текущие image ID и прошлую ревизию из state-файла.
10. Если всё совпадает — выходит «already up to date».
11. Иначе `docker compose up -d --no-build --remove-orphans`.
12. Ждёт `healthy` у API до `HEALTH_TIMEOUT_SEC` (90 с).
13. Проверяет, что Nginx запущен.
14. Пишет ревизию в `/var/lib/schedulemasu/deploy.state`.
15. Чистит неиспользуемые образы.

### Установка

```bash
cd /opt/schedulemasu

sudo install -m 755 api/deploy/deploy.sh /usr/local/bin/schedulemasu-deploy
sudo mkdir -p /etc/schedulemasu /var/lib/schedulemasu
sudo cp api/deploy/deploy.env.example /etc/schedulemasu/deploy.env
sudo chmod 600 /etc/schedulemasu/deploy.env

sudo nano /etc/schedulemasu/deploy.env

sudo cp api/deploy/systemd/schedulemasu-deploy.service /etc/systemd/system/
sudo cp api/deploy/systemd/schedulemasu-deploy.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now schedulemasu-deploy.timer

sudo systemctl start schedulemasu-deploy.service
```

### Пример `deploy.env`

```bash
DEPLOY_PATH=/opt/schedulemasu/api
API_IMAGE=ghcr.io/horizon-spark/schedulemasu-api
NGINX_IMAGE=ghcr.io/horizon-spark/schedulemasu-nginx
IMAGE_TAG=production

PULL_GIT=1
GIT_BRANCH=main

COMPOSE_FILES="-f docker-compose.yml -f docker-compose.tls.yml"
HEALTH_TIMEOUT_SEC=90
STATE_FILE=/var/lib/schedulemasu/deploy.state
LOCK_FILE=/var/lock/schedulemasu-deploy.lock

# GHCR_USER=github-user
# GHCR_TOKEN=ghp_...
```

Если TLS ещё не настроен:

```bash
COMPOSE_FILES="-f docker-compose.yml"
```

### Проверка

```bash
sudo systemctl status schedulemasu-deploy.service --no-pager -l
sudo journalctl -u schedulemasu-deploy.service -n 100 --no-pager
systemctl list-timers schedulemasu-deploy.timer
```

### Важно: установленная копия скрипта

systemd запускает `/usr/local/bin/schedulemasu-deploy`, а не файл из
репозитория. После изменения `api/deploy/deploy.sh` нужно переустановить:

```bash
sudo install -m 755 /opt/schedulemasu/api/deploy/deploy.sh /usr/local/bin/schedulemasu-deploy
```

### Известный исправленный баг

Compose подставлял только `API_IMAGE` без `IMAGE_TAG`, поэтому скачивал
`:latest`, а скрипт проверял `:staging`. Исправлено в `b5b0643`: скрипт
экспортирует полные имена образов с тегом.

## 6.10. Релиз

```bash
git tag v1.0.0
git push origin v1.0.0
```

После сборки тег `production` обновится, и в течение нескольких минут таймер
обновит контейнеры. Для предпродакшена:

```bash
IMAGE_TAG=staging
```

и обновление идёт с `main`.

## 6.11. Ручной деплой и откат

```bash
cd /opt/schedulemasu/api
export API_IMAGE=ghcr.io/horizon-spark/schedulemasu-api:sha-<commit>
export NGINX_IMAGE=ghcr.io/horizon-spark/schedulemasu-nginx:sha-<commit>

docker compose -f docker-compose.yml -f docker-compose.tls.yml pull api nginx
docker compose -f docker-compose.yml -f docker-compose.tls.yml up -d --no-build --remove-orphans
```

Для отката подставьте `sha-<предыдущий commit>`: старые образы остаются
локально. `--no-build` гарантирует, что сервер не начнёт собирать образ при
отсутствии тега.

**Автоматического rollback нет.** Если health-check не прошёл, deploy падает,
а контейнеры/образы откатываются вручную.

## 6.12. Redis и логи

### Redis

- Образ `redis:7-alpine`.
- AOF включён: `--appendonly yes --appendfsync everysec`.
- Named volume `schedulemasu-redis-data`.
- Данные переживают перезапуск контейнера и хоста.
- При первом деплое с новым volume Redis пересоздаётся: текущие сессии
  сбрасываются, пользователям нужно войти заново.

### Логи

- `api`, `nginx`, `redis` — json-file, `10 MB × 3`.
- API пишет структурированные JSON-логи в production и pretty в dev.
- Секреты маскируются.

## 6.13. Резервное копирование

Обязательно сохранить вне сервера:

- `api/.env`;
- `/etc/schedulemasu/deploy.env`;
- `api/nginx/certs/fullchain.pem` и `privkey.pem`;
- ключ подписи Android и пароли к нему;
- при необходимости — snapshot volume Redis.

Потеря ключа подписи Android означает невозможность обновлять приложение в
RuStore.

## 6.14. Мониторинг

Сейчас есть только health-проверки:

- Docker healthcheck API — `GET /health`;
- `GET /ready` — Redis + LDAP;
- systemd journal для deploy;
- логи Docker.

Нет:

- внешнего uptime-мониторинга;
- алертов;
- метрик Prometheus;
- распределённой трассировки;
- crash-reporting клиента.

## 6.15. Troubleshooting

| Симптом | Причина и решение |
|---|---|
| API перезапускается с `JWT_SECRET must be at least 32 characters` | Запущен базовый compose без dev-оверлея или в `.env` production-значения. Используйте `docker-compose.dev.yml` или длинный секрет. |
| API не стартует с `REDIS_URL is required in production` | В production задайте `REDIS_URL` или используйте dev-оверлей. |
| `/ready` возвращает 503 | Проверьте Redis и LDAP. Поле `checks` покажет, что именно упало. |
| Nginx не стартует с TLS | Нет `nginx/certs/fullchain.pem` или `privkey.pem`. Установите сертификат. |
| Телефон не подключается к API | Указан `localhost`; нужен LAN-IP компьютера, общая сеть и открытый порт 80. |
| Изменения `mobile/.env` не применяются | Перезапустите `npx expo start` (при необходимости `-c`). |
| `npm ci` падает с рассинхронизацией lock | Выполните `npm install` в нужной папке и закоммитьте `package-lock.json`. |
| Deploy скачивает не тот тег | Проверьте `IMAGE_TAG` и что установлена свежая копия `schedulemasu-deploy`. |
| Deploy пишет «already up to date», но код старый | Проверьте label `org.opencontainers.image.revision`, state-файл и образы. |
| После первого деплоя пользователей разлогинило | Ожидаемо: Redis volume создан заново. |
| Android не доверяет сертификату | Нужен managed-профиль или development build с network security config. |
| `expo export` падает | Для production-экспорта нужен HTTPS-адрес API. |
| `systemctl` запускает старый deploy-скрипт | Переустановите `/usr/local/bin/schedulemasu-deploy`. |

## 6.16. Публичное демо для резюме (edge Caddy из infra + поддомен)

Внутренний контур с Nginx и корпоративным TLS остаётся без изменений. Для
публичной витрины добавлен отдельный стек:

- `deploy/public/docker-compose.yml` — Redis, API и web-сборка Expo-клиента;
  порты на хост не публикуются, `web` подключается к внешней сети `edge` с
  уникальным alias `schedulemasu-web`, а `api` и `redis` остаются во внутренней
  сети проекта. Лимиты памяти: `api` 256 МБ, `web` 64 МБ, `redis` 128 МБ;
- `mobile/nginx.web.conf` — статика Expo, SPA-fallback и проксирование
  `/api`, `/health`, `/ready` в `api:3000` внутри сети проекта;
- `api/.env.demo.example` — окружение с `DEMO_MODE=1`: вход `demo / demo`,
  моковые LDAP и расписание, без доступа к реальным LDAP/upstream;
- Caddy-маршрут — `infra/sites/schedulemasu.caddy` в репозитории `infra`;
  порты 80/443 и TLS принадлежат `infra` edge Caddy;
- `mobile/Dockerfile.web` — сборка статики Expo Router (`web.output: "single"`);
- CI дополнительно собирает и публикует `ghcr.io/horizon-spark/schedulemasu-web`.

Пошаговая инструкция по DNS, запуску за `infra` и проверке —
[`deploy/public/README.md`](../deploy/public/README.md).

## 6.17. Чек-лист деплоя

- [ ] `.env` заполнен, `JWT_SECRET` ≥ 32 символов.
- [ ] `REDIS_URL` задан, Redis не опубликован наружу.
- [ ] `SCHEDULE_API_BEARER_TOKEN` актуален.
- [ ] LDAP-доступ и сервисная учётка работают.
- [ ] Сертификаты установлены, `nginx -t` проходит.
- [ ] `COMPOSE_FILES` соответствует наличию TLS.
- [ ] Docker healthcheck API — healthy.
- [ ] `/health` и `/ready` отвечают.
- [ ] Nginx не отдаёт HTML на 502/503/504.
- [ ] Логи не содержат секретов.
- [ ] Резервные копии секретов и ключей сделаны.
- [ ] После изменения `deploy.sh` скрипт переустановлен.
