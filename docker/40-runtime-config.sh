#!/bin/sh
# Lets the same image talk to any API: main.ts reads assets/config.json before bootstrapping.
# Also writes the security headers, because the CSP must allow connections to that same API.
set -eu

# API_URL goes into JSON and into the nginx config: accept only a plain http(s) URL or a path on this
# server, so a stray quote or semicolon cannot break (or add directives to) either of them.
# "//host" is refused: the browser would read it as another host.
if ! printf '%s' "${API_URL}" | grep -Eq '^(https?://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._~/-]*)?|/[A-Za-z0-9._~-]+(/[A-Za-z0-9._~-]+)*)$'; then
  echo "runtime config: API_URL must be /api or an http(s) URL such as https://api.example.com, got '${API_URL}'" >&2
  exit 1
fi
# connect-src takes the origin: a source with a path but no trailing slash would match that exact path only
# A path is on this server: 'self' already covers it
case "${API_URL}" in
  /*) API_ORIGIN='' ;;
  *) API_ORIGIN=$(printf '%s' "${API_URL}" | sed -E 's#^(https?://[^/]+).*#\1#') ;;
esac

mkdir -p /usr/share/nginx/html/assets
printf '{"apiUrl": "%s"}\n' "${API_URL}" > /usr/share/nginx/html/assets/config.json

# Included by nginx.conf in the server block and in every location that sets its own headers.
# The CSP is Report-Only for now: violations show up in the browser console without blocking anything.
# frame-ancestors is ignored in Report-Only, so X-Frame-Options enforces "no framing" meanwhile.
cat > /etc/nginx/security-headers.conf <<EOF
add_header Content-Security-Policy-Report-Only "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self' ${API_ORIGIN}; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "same-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
EOF

echo "runtime config: apiUrl=${API_URL}, connect-src ${API_ORIGIN}"
