#!/bin/sh
# Builds the image, starts it and checks what nginx answers: security headers on every kind of route
# (including the locations that set their own Cache-Control) and the runtime config.
# Needs Docker; runs in CI. Usage: sh docker/smoke-test.sh
set -eu

IMAGE=order-registration-frontend:smoke
NAME=order-registration-frontend-smoke
PORT=8099

docker build -t "$IMAGE" .

# A bad API_URL must stop the container instead of writing it into the nginx config
# (if nginx did start, `docker run` would never return: timeout stops waiting, exit status 124)
set +e
timeout 30 docker run --rm --name "$NAME-bad" -e 'API_URL=http://x.com"; add_header X y' "$IMAGE" >/dev/null 2>&1
status=$?
set -e
docker rm -f "$NAME-bad" >/dev/null 2>&1 || true
if [ "$status" -eq 0 ] || [ "$status" -eq 124 ]; then
  echo "FAIL: the container started with an invalid API_URL"
  exit 1
fi
echo "ok   invalid API_URL is refused"

set +e
timeout 30 docker run --rm --name "$NAME-bad" -e 'API_URL=//evil.example.com' "$IMAGE" >/dev/null 2>&1
status=$?
set -e
docker rm -f "$NAME-bad" >/dev/null 2>&1 || true
if [ "$status" -eq 0 ] || [ "$status" -eq 124 ]; then
  echo "FAIL: the container started with a protocol-relative API_URL"
  exit 1
fi
echo "ok   protocol-relative API_URL is refused"

docker run -d --rm --name "$NAME" -p "$PORT:80" -e API_URL=https://api.example.com/v1 "$IMAGE" >/dev/null
trap 'docker stop "$NAME" >/dev/null 2>&1 || true' EXIT

for i in $(seq 1 30); do
  curl -fs -o /dev/null "http://localhost:$PORT/" && break
  sleep 1
done

failures=0
# expect <path> <header line, matched case-insensitively as a fixed string>
expect() {
  if curl -s -D - -o /dev/null "http://localhost:$PORT$1" | tr -d '\r' | grep -qiF "$2"; then
    echo "ok   $1  $2"
  else
    echo "FAIL $1  missing: $2"
    failures=$((failures + 1))
  fi
}

# "/" and a deep link reach index.html through try_files; /index.html and config.json have their own location
for path in / /index.html /admin/products /assets/config.json /favicon.ico; do
  expect "$path" "Content-Security-Policy-Report-Only: default-src 'self'"
  expect "$path" "connect-src 'self' https://api.example.com;"
  expect "$path" "X-Content-Type-Options: nosniff"
  expect "$path" "X-Frame-Options: DENY"
  expect "$path" "Referrer-Policy: same-origin"
done
expect /index.html "Cache-Control: no-cache"
expect /admin/products "Cache-Control: no-cache"
expect /assets/config.json "Cache-Control: no-store"
# "always" adds the headers to error responses too
expect /missing.js "X-Content-Type-Options: nosniff"

if curl -s "http://localhost:$PORT/assets/config.json" | grep -qF '"apiUrl": "https://api.example.com/v1"'; then
  echo "ok   config.json has the API URL"
else
  echo "FAIL config.json"
  failures=$((failures + 1))
fi

# fonts and icons are self-hosted: nothing in the page, its CSS or the CSP points at Google
page=$(curl -s "http://localhost:$PORT/")
stylesheet=$(printf '%s' "$page" | grep -oE 'styles[.-][A-Za-z0-9]+\.css' | head -n 1)
csp=$(curl -s -D - -o /dev/null "http://localhost:$PORT/" | tr -d '\r' | grep -i '^Content-Security-Policy')
if printf '%s\n%s\n%s' "$page" "$(curl -s "http://localhost:$PORT/$stylesheet")" "$csp" | grep -qE 'googleapis|gstatic'; then
  echo "FAIL a Google fonts URL is still referenced"
  failures=$((failures + 1))
else
  echo "ok   no Google fonts URL in index.html, $stylesheet or the CSP"
fi
if curl -s "http://localhost:$PORT/$stylesheet" | grep -qE 'inter-latin-400-normal[.-][A-Za-z0-9]+\.woff2'; then
  echo "ok   the stylesheet loads Inter from the app itself"
else
  echo "FAIL Inter is not served by the app"
  failures=$((failures + 1))
fi

# reverse proxy: a stub takes the place of the API, under its service name, on a network of its own
NETWORK="$NAME-net"
PROXY_PORT=8098
cleanup() {
  docker rm -f "$NAME" "$NAME-proxy" "$NAME-api" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker network create "$NETWORK" >/dev/null
docker run -d --rm --name "$NAME-proxy" --network "$NETWORK" -p "$PROXY_PORT:80" -e API_URL=/api "$IMAGE" >/dev/null
for i in $(seq 1 30); do
  curl -fs -o /dev/null "http://localhost:$PROXY_PORT/" && break
  sleep 1
done
# nginx is up although "api" does not exist yet
docker run -d --rm --name "$NAME-api" --network "$NETWORK" --network-alias api nginx:stable-alpine sh -c '
  printf "%s" "server { listen 8080; location / { add_header WWW-Authenticate Basic always; return 401 \$request_uri; } }" \
    > /etc/nginx/conf.d/default.conf && exec nginx -g "daemon off;"' >/dev/null
for i in $(seq 1 30); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PROXY_PORT/api/")" = 401 ] && break
  sleep 1
done

# the prefix is removed and the query kept; a path with an extension is not taken for a static file
for path in "/products?page=1&size=2" /v3/api-docs.yaml; do
  body=$(curl -s "http://localhost:$PROXY_PORT/api$path")
  if [ "$body" = "$path" ]; then
    echo "ok   /api$path reaches the API as $path"
  else
    echo "FAIL /api$path reached the API as: $body"
    failures=$((failures + 1))
  fi
done
if curl -s -D - -o /dev/null "http://localhost:$PROXY_PORT/api/users/login" | grep -qi '^WWW-Authenticate'; then
  echo "FAIL the proxy passes WWW-Authenticate to the browser"
  failures=$((failures + 1))
else
  echo "ok   WWW-Authenticate does not reach the browser"
fi
if curl -s -D - -o /dev/null "http://localhost:$PROXY_PORT/" | tr -d '\r' | grep -qF "connect-src 'self' ;"; then
  echo "ok   the CSP of a relative API_URL allows only this server"
else
  echo "FAIL connect-src with a relative API_URL"
  failures=$((failures + 1))
fi

if [ "$failures" -ne 0 ]; then
  echo "$failures check(s) failed"
  exit 1
fi
echo "all checks passed"
