# Документация ScheduleMASU

> Состояние кода: ветка `main`, коммит `cf31a1b` (2026-12-01).
> Документация описывает текущую реализацию, а не желаемое будущее состояние.

**ScheduleMASU** — мобильное приложение для просмотра расписания Мурманского
арктического университета и API-прокси, который закрывает от клиента LDAP-вход,
токен внешнего API расписания и кеширование.

Проект состоит из двух независимых пакетов:

| Пакет | Назначение | Технологии |
|---|---|---|
| [`mobile/`](../mobile) | Мобильный клиент | Expo SDK 58, React Native 0.88, React 19, TypeScript, Expo Router |
| [`api/`](../api) | API-прокси | Node.js 22+, Express 4, Redis 7, Nginx 1.25 |

## Как читать документацию

| Документ | О чём |
|---|---|
| [01-overview.md](./01-overview.md) | Продукт, границы, сценарии, экраны, текущий статус |
| [02-architecture.md](./02-architecture.md) | Архитектура системы, компоненты, потоки запросов, данные |
| [03-api.md](./03-api.md) | Полный справочник API: эндпоинты, ошибки, кеш, лимиты, env |
| [04-mobile.md](./04-mobile.md) | Устройство мобильного клиента: навигация, состояние, кеш, UI |
| [05-security.md](./05-security.md) | Модель безопасности, токены, LDAP, угрозы и ограничения |
| [06-deployment.md](./06-deployment.md) | Docker, TLS, CI/CD, pull-деплой, эксплуатация, публичное демо |
| [deploy/public/README.md](../deploy/public/README.md) | Публикация web-демо и API на поддомене через edge Caddy (`infra`) |
| [07-development.md](./07-development.md) | Локальная разработка, тесты, соглашения, troubleshooting |
| [08-decisions.md](./08-decisions.md) | Принятые решения, компромиссы и известные ограничения |

Если нужен быстрый старт — [корневой README](../README.md). Если нужен
операционный контекст для нового разработчика — [HANDOFF.md](../HANDOFF.md).

## Коротко о системе

```text
Студент
  │  HTTPS / HTTP (внутренняя сеть)
  ▼
Мобильное приложение (Expo / React Native)
  │  REST + Bearer access token
  ▼
Nginx  ──►  API-прокси (Express)
                │
                ├──► LDAP        — проверка доменной учётной записи
                ├──► Redis       — refresh-токены, rate-limit, кеш
                └──► Upstream API расписания — данные расписания
```

- Клиент **не знает** токен внешнего API и не ходит в LDAP напрямую.
- Access-токен живёт 15 минут, refresh-токен — 30 дней и ротируется.
- Redis хранит refresh-сессии, счётчики rate-limit и кеш расписания.
- При недоступности upstream API прокси может отдать последний успешный ответ
  с пометкой `stale`.
- Мобильный клиент работает по стратегии cache-first и умеет показывать
  сохранённое расписание без сети.

## Быстрый старт

```bash
# 1. API в Docker (dev)
cd api
cp .env.example .env
# заполнить LDAP_*, SCHEDULE_API_* и JWT_SECRET
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build

# 2. Мобильный клиент
cd ../mobile
npm ci
cp .env.example .env
# EXPO_PUBLIC_API_BASE_URL=http://<IP-компьютера>/api
npx expo start
```

Полные шаги, варианты запуска без Docker и адреса для эмулятора — в
[07-development.md](./07-development.md).

## Факты о проекте

| Параметр | Значение |
|---|---|
| Платформа релиза | Android, целевая площадка — RuStore |
| Версия клиента | `1.0.0` |
| Expo SDK | 58 |
| React Native | 0.88.1 |
| React | 19.3.0 |
| TypeScript | strict |
| API-тесты | 30 тестов, `node:test` + `supertest` |
| Мобильные тесты | 40 тестов, Vitest |
| CI | GitHub Actions: lint, tests, typecheck, audit, Docker images |
| Деплой | Pull-модель: сервер сам забирает образы из GHCR по systemd-таймеру |
| Внешний доступ | Пока только внутренняя сеть университета |

## Соглашения документации

- Пути к файлам указаны от корня репозитория.
- Эндпоинты API указаны с префиксом `/api`, если не сказано иное.
- Секреты и реальные адреса заменены placeholder-значениями.
- «Прокси» и «API» используются как синонимы для пакета `api/`.
- «Клиент» и «приложение» — для пакета `mobile/`.
