#!/usr/bin/env bash
# Roda os testes @smoke LOCAL: sobe API (banco descartável) e front, roda o Playwright e para só o que subiu.
# Não toca na API do desenvolvimento (8080) nem no banco "order-registration". Não sobe nem derruba Mongo/Redis.
set -uo pipefail

E2E_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
FRONT_DIR="$(cd "$E2E_DIR/.." && pwd)"
API_DIR="${E2E_API_DIR:-$FRONT_DIR/../order-registration-api}"
API_JAR="${E2E_API_JAR:-$API_DIR/target/order-registration-0.0.1-SNAPSHOT.jar}"

export E2E_API_URL="${E2E_API_URL:-http://localhost:8081}"
export E2E_BASE_URL="${E2E_BASE_URL:-http://localhost:4300}"
export E2E_ADMIN_USER="${E2E_ADMIN_USER:-admin}"
export E2E_ADMIN_PASSWORD="${E2E_ADMIN_PASSWORD:-Baseline-Admin-123}"
# Banco novo a cada rodada (data + hora): o catálogo começa vazio e nada de rodada anterior interfere.
E2E_DB="${E2E_DB:-e2e-$(date +%Y%m%d-%H%M%S)}"
NODE_BIN="${E2E_NODE_BIN:-$HOME/.nvm/versions/node/v22.23.4/bin}"
export PATH="$NODE_BIN:$PATH"
LOG_DIR="${E2E_LOG_DIR:-$E2E_DIR/logs}"

API_PORT="${E2E_API_URL##*:}"; API_PORT="${API_PORT%%/*}"
FRONT_PORT="${E2E_BASE_URL##*:}"; FRONT_PORT="${FRONT_PORT%%/*}"

if [ "$API_PORT" = "8080" ] || [ "$E2E_DB" = "order-registration" ]; then
  echo "ERRO: 8080 e o banco 'order-registration' sao do desenvolvimento. Use outra porta/banco." >&2
  exit 2
fi

port_busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

for dep in "Mongo:27017:docker start order-registration-api-mongodb" "Redis:6379:docker start order-registration-api-redis"; do
  IFS=: read -r name port hint <<<"$dep"
  if ! port_busy "$port"; then
    echo "ERRO: $name (porta $port) fora do ar. Suba o container e rode de novo: $hint" >&2
    echo "      (ou 'docker compose up -d' na pasta da API)" >&2
    exit 2
  fi
done
for p in "$API_PORT" "$FRONT_PORT"; do
  if port_busy "$p"; then
    echo "ERRO: a porta $p ja esta em uso (nao vou matar nada). Libere-a ou mude E2E_API_URL/E2E_BASE_URL." >&2
    exit 2
  fi
done
[ -f "$API_JAR" ] || { echo "ERRO: jar da API nao encontrado: $API_JAR (rode ./mvnw package -DskipTests na pasta da API)" >&2; exit 2; }
[ -d "$FRONT_DIR/node_modules" ] || { echo "ERRO: faltam as dependencias do front: (cd $FRONT_DIR && npm ci)" >&2; exit 2; }
[ -d "$E2E_DIR/node_modules" ] || { echo "ERRO: faltam as dependencias do e2e: (cd $E2E_DIR && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i)" >&2; exit 2; }

mkdir -p "$LOG_DIR"
PIDS=()
cleanup() {
  for pid in "${PIDS[@]}"; do
    if kill -0 "$pid" 2>/dev/null; then
      # o processo foi iniciado por este script em seu proprio grupo: derruba o grupo (java, node e filhos)
      kill -- "-$pid" 2>/dev/null || kill "$pid" 2>/dev/null
    fi
  done
  sleep 1
  for pid in "${PIDS[@]}"; do kill -9 -- "-$pid" 2>/dev/null || true; done
}
trap cleanup EXIT
trap 'exit 130' INT TERM

wait_http() { # url, rotulo, pid, segundos
  local url="$1" label="$2" pid="$3" limit="${4:-180}" i=0
  until curl -s -o /dev/null "$url"; do
    kill -0 "$pid" 2>/dev/null || { echo "ERRO: $label morreu ao subir (veja $LOG_DIR)" >&2; return 1; }
    i=$((i + 1)); [ "$i" -ge "$limit" ] && { echo "ERRO: $label nao ficou pronto em ${limit}s" >&2; return 1; }
    sleep 1
  done
}

echo "==> API em $E2E_API_URL, banco $E2E_DB"
(cd "$API_DIR"; MONGODB_URI="mongodb://localhost:27017/$E2E_DB" ADMIN_USERNAME="$E2E_ADMIN_USER" \
  ADMIN_PASSWORD="$E2E_ADMIN_PASSWORD" ALLOWED_HOST="$E2E_BASE_URL" SERVER_PORT="$API_PORT" \
  setsid java -jar "$API_JAR" >"$LOG_DIR/api.log" 2>&1 & echo $! >"$LOG_DIR/api.pid")
PIDS+=("$(cat "$LOG_DIR/api.pid")")

echo "==> front (ng serve) em $E2E_BASE_URL"
(cd "$FRONT_DIR"; setsid npx ng serve --port "$FRONT_PORT" --host 127.0.0.1 >"$LOG_DIR/front.log" 2>&1 & echo $! >"$LOG_DIR/front.pid")
PIDS+=("$(cat "$LOG_DIR/front.pid")")

# 401 tambem prova que a API respondeu; o curl sem -f aceita qualquer status HTTP
wait_http "$E2E_API_URL/products" "API" "${PIDS[0]}" 120 || exit 1
wait_http "$E2E_BASE_URL/" "front" "${PIDS[1]}" 240 || exit 1

echo "==> Playwright (@smoke)"
cd "$E2E_DIR"
npx playwright test --grep @smoke "$@"
STATUS=$?
echo "==> fim (codigo $STATUS); parando API e front iniciados por este script"
exit "$STATUS"
