#!/usr/bin/env bash
# Обновление публичного демо ScheduleMASU на VPS из публичных образов GHCR.
# Не пересобирает образы на сервере и не трогает другие compose-проекты.
#
# Запуск из любого каталога:
#   ./deploy/public/deploy.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

ENV_FILE="deploy/public/.env"
COMPOSE_FILE="deploy/public/docker-compose.yml"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Не найден $ENV_FILE. Скопируйте deploy/public/.env.example и заполните." >&2
  exit 1
fi

if ! docker network inspect edge >/dev/null 2>&1; then
  echo "Нет Docker-сети edge. Сначала поднимите infra (edge Caddy)." >&2
  exit 1
fi

COMPOSE=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")

"${COMPOSE[@]}" pull
"${COMPOSE[@]}" up -d --no-build

for _ in $(seq 1 30); do
  if "${COMPOSE[@]}" exec -T web wget -qO- http://127.0.0.1/health >/dev/null 2>&1; then
    echo "ScheduleMASU обновлён и отвечает на /health."
    "${COMPOSE[@]}" ps
    exit 0
  fi
  sleep 2
done

echo "ScheduleMASU не прошёл проверку /health за 60 секунд." >&2
"${COMPOSE[@]}" ps >&2
"${COMPOSE[@]}" logs --tail=50 api web >&2
exit 1
