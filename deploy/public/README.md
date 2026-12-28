# Публичное демо ScheduleMASU (edge Caddy из infra + поддомен)

Этот стек готовит проект для витрины в резюме: на поддомене открывается
web-версия мобильного клиента (Expo Router → статический SPA), а `/api`,
`/health` и `/ready` проксируются в API с моковыми LDAP и расписанием.

```text
Интернет
   │  HTTPS :443 (Let's Encrypt, выпускает infra Caddy)
   ▼
VPS:80/443 → [infra: edge Caddy] → schedulemasu-web:80
                                        │
                                        ├── /                 → статика Expo (nginx)
                                        └── /api, /health, /ready → api:3000 (Express, DEMO_MODE=1)
                                                                       │
                                                                       ▼
                                                                  Redis (внутри Docker-сети)
```

Почему так:

- **Мобильное приложение не открывается по ссылке само по себе.** Web-сборка
  того же клиента (react-native-web) даёт рекрутеру живое демо в браузере.
- **Реальный API требует LDAP университета и служебный токен внешнего API.**
  Для публичной витрины в `DEMO_MODE=1` работают тестовый пользователь
  `demo / demo` и моковое расписание; боевой LDAP-режим не затрагивается.
- **TLS и порты 80/443 принадлежат `infra`.** В репозитории `infra` общий
  Docker-Caddy принимает HTTP/HTTPS и проксирует домены в проекты по сети
  `edge`. ScheduleMASU не публикует порты на хост вообще.
- **В сеть `edge` подключается только `web`.** У него уникальный alias
  `schedulemasu-web`; `api` и `redis` остаются во внутренней сети проекта, а
  `web`-nginx проксирует `/api`, `/health` и `/ready` в `api:3000`.
- **Встроенный nginx из `api/docker-compose.yml` не используется** — он
  остаётся для внутреннего контура `srv-project.mauniver.ru`; публичный
  стек описан отдельно в `deploy/public/docker-compose.yml`.

## Структура файлов

| Файл | Назначение |
|---|---|
| `deploy/public/docker-compose.yml` | Redis + API + web-демо; порты не публикуются, `web` в сети `edge` |
| `deploy/public/.env.example` | Имена образов GHCR |
| `deploy/public/deploy.sh` | Pull публичных образов GHCR + `up -d --no-build` + проверка `/health` |
| `api/.env.demo.example` | Окружение API для демо-режима |
| `mobile/Dockerfile.web` | Сборка Expo web в статику (`output: "single"`) + nginx SPA |
| `mobile/nginx.web.conf` | Статика, SPA-fallback и проксирование `/api`, `/health`, `/ready` в `api:3000` |
| `infra/sites/schedulemasu.caddy` | Сайт-блок поддомена (лежит в репозитории `infra`) |

## 1. DNS и существующие проекты

Добавьте A/AAAA-запись поддомена
`schedulemasu.kadarmetovdn.duckdns.org` (или свой домен — тогда поправьте его
в `infra/sites/schedulemasu.caddy`) на IP VPS. Проверьте:

```bash
dig +short schedulemasu.kadarmetovdn.duckdns.org
```

На VPS уже должен работать `infra` (edge Caddy на 80/443) и другие проекты,
например EquipmentTracker. ScheduleMASU не должен:

- публиковать порты `80`/`443` (и вообще какие-либо порты на хост);
- запускать внутренний `api/docker-compose.yml` (он занимает порт 80 и
  использует имена `ldap-api`/`ldap-nginx`);
- трогать чужие сайты в `infra/sites/*.caddy` — только добавить свой файл и
  перезагрузить Caddy.

Порты 80/443/22 уже открыты для `infra`; дополнительно открывать ничего не
нужно. Сеть `edge` создаёт `infra`:

```bash
docker network inspect edge
```

## 2. Код и окружение на сервере

```bash
git clone https://github.com/horizon-spark/ScheduleMASU.git /path/to/ScheduleMASU
cd /path/to/ScheduleMASU

cp api/.env.demo.example api/.env
chmod 600 api/.env
# Сгенерируйте секрет и вставьте в JWT_SECRET (минимум 32 символа):
openssl rand -base64 48
nano api/.env

cp deploy/public/.env.example deploy/public/.env
# при необходимости поправьте образы (лучше тег sha-<commit> вместо latest)
```

В `api/.env` обязательно:

- `NODE_ENV=production`;
- `JWT_SECRET` — минимум 32 символа (с коротким API намеренно не стартует);
- `REDIS_URL=redis://redis:6379`;
- `DEMO_MODE=1` (в демо-режиме `LDAP_*` и `SCHEDULE_API_*` не нужны).

Пакеты GHCR публичные — `docker login ghcr.io` на сервере не требуется.

## 3. Запуск стека

Из корня репозитория (сеть `edge` уже должна существовать):

```bash
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml pull
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml up -d
```

Или собрать образы прямо на сервере (Node на хосте не нужен — сборка идёт
в Docker; но учитывайте пиковое потребление RAM/CPU, см. ниже):

```bash
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml up -d --build
```

Проверка до подключения Caddy:

```bash
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml ps
docker network inspect edge --format '{{range .Containers}}{{.Name}} {{end}}'
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml exec web \
  wget -qO- http://127.0.0.1/health
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml exec web \
  wget -qO- http://127.0.0.1/ready
```

Ожидаемо: в сети `edge` есть `schedulemasu-web` (рядом с контейнерами других
проектов), `/health` содержит `"demo": true`, `/ready` —
`{"ok":true,"checks":{"redis":"ok","ldap":"demo"},...}`.

## 4. Подключение поддомена в infra Caddy

Файл `schedulemasu.caddy` уже лежит в репозитории `infra`:
`infra/sites/schedulemasu.caddy`. Если домен отличается, поправьте его там.
Затем в каталоге `infra`:

```bash
docker compose exec caddy caddy validate --config /etc/caddy/Caddyfile
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
docker compose logs --tail=50 caddy
```

Используйте именно `reload`, а не `restart`, чтобы не прерывать
EquipmentTracker и другие проекты. Caddy сам выпустит сертификат Let's Encrypt
по HTTP-01/TLS-ALPN и будет продлевать его автоматически.

## 5. Проверка

```bash
curl -I https://schedulemasu.kadarmetovdn.duckdns.org/
curl -s https://schedulemasu.kadarmetovdn.duckdns.org/health
curl -s https://schedulemasu.kadarmetovdn.duckdns.org/ready

# Вход в демо-режиме
curl -s -X POST https://schedulemasu.kadarmetovdn.duckdns.org/api/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"demo","password":"demo"}'
```

Откройте поддомен в браузере: на экране входа уже подставлены `demo / demo`,
нажмите «Войти» — откроется расписание с моковыми данными. Нативная сборка
приложения для реального контура по-прежнему использует
`EXPO_PUBLIC_API_BASE_URL=https://<ваш-домен>/api` и обычный LDAP-режим API.

## 6. Обновление из GHCR

После push в `main` CI прогоняет тесты и собирает образы `schedulemasu-api` и
`schedulemasu-web`, публикуя их в публичные пакеты GHCR с тегами
`sha-<commit>`, `main`, `staging` и `latest`. Теги `staging` и `production`
относятся к внутреннему контуру; для публичного демо используйте
`latest`/`main` или закрепите `sha-<commit>` в `deploy/public/.env`.

Пакеты публичные, поэтому `docker login ghcr.io` на сервере не нужен.
Обновление, когда потребуется:

```bash
cd /path/to/ScheduleMASU
git pull --ff-only
./deploy/public/deploy.sh
```

Скрипт `deploy/public/deploy.sh`:

- проверяет наличие `deploy/public/.env` и сети `edge`;
- делает `docker compose pull` публичных образов `schedulemasu-api` и
  `schedulemasu-web`;
- запускает `up -d --no-build` только для compose-проекта `schedulemasu`
  (без сборки на сервере и без влияния на EquipmentTracker);
- ждёт ответа `/health` через `web` и печатает статус контейнеров.

Те же действия вручную:

```bash
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml pull
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml up -d --no-build
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml ps
curl -s https://schedulemasu.kadarmetovdn.duckdns.org/health
```

Скрипт не выполняет `git pull` сам — обновление кода/конфигов делайте отдельно
перед запуском.

Если пакеты GHCR ещё не опубликованы или нужна сборка из исходников:

```bash
docker compose --env-file deploy/public/.env -f deploy/public/docker-compose.yml up -d --build
```

Сборка на VPS кратковременно потребляет заметно больше RAM/CPU, чем работа
двух проектов; по возможности собирайте образы в CI и тяните готовые из GHCR.

## 7. Несколько проектов на одном сервере

- Каждый проект занимает свой поддомен и подключается к сети `edge` под
  уникальным alias (`equipment-tracker-web`, `schedulemasu-web`).
- Caddy слушает только 80/443, сайты лежат в `infra/sites/*.caddy`.
- Контейнеры проектов не публикуют порты на `0.0.0.0`; наружу доступен только
  edge Caddy.
- У ScheduleMASU лимиты памяти: `api` — 256 МБ, `web` — 64 МБ, `redis` — 128 МБ;
  демо не сможет занять память, нужную EquipmentTracker.
- Секреты и `.env` в git не коммитятся (`api/.env`, `deploy/public/.env`).
- Не используйте `docker system prune --volumes` и `docker compose down -v` для
  чужих проектов — можно удалить тома с базой и бэкапами EquipmentTracker.

Ориентир по ресурсам для двух проектов + edge Caddy: 2 vCPU, 4 ГБ RAM,
2 ГБ swap и 10–15 ГБ свободного диска.

## 8. Ограничения демо-режима

- `DEMO_MODE=1` полностью отключает LDAP и внешний API: это витрина, а не
  боевой прокси. Не включайте его на сервере с реальными студентами.
- Логин `demo / demo` публично известен — не переиспользуйте этот пароль и
  `JWT_SECRET` на других стендах.
- Данные расписания генерируются детерминированно из моковых шаблонов и не
  связаны с реальным расписанием университета.
- Rate-limit и refresh-токены по-прежнему работают через Redis.
