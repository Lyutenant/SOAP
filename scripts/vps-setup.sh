#!/usr/bin/env bash
# One-shot Soap Racer deployment for a Debian/Ubuntu VPS that already runs
# (or can run) nginx, reached over Tailscale.
# Run from inside the unpacked deliverable folder:  sudo ./setup-vps.sh
# Optional: PORT=7701 sudo ./setup-vps.sh   (default port 7700)
#
# What it does:
#   1. installs nginx if missing (apt),
#   2. copies this folder to /var/www/soap-racer,
#   3. adds an nginx site on its own port that only answers tailnet
#      source addresses (100.64.0.0/10) — public probes get 403,
#   4. also writes /etc/nginx/snippets/soap-racer.conf in case you prefer
#      serving it at /soap/ inside your existing port-80 server block.
# Re-running is safe; it updates the site in place.

set -euo pipefail

SITE_DIR=/var/www/soap-racer
NGINX_SITE=/etc/nginx/sites-available/soap-racer
SNIPPET=/etc/nginx/snippets/soap-racer.conf
PORT="${PORT:-7700}"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

fail() {
  echo "ERROR: $1" >&2
  exit 1
}

[[ $EUID -eq 0 ]] || fail "run with sudo: sudo ./setup-vps.sh"
command -v apt-get >/dev/null 2>&1 || fail "this script expects Debian/Ubuntu (apt). See README.md for manual steps."
[[ -f "$SRC_DIR/index.html" ]] || fail "run this script from inside the deliverable folder (index.html not found)."

echo "==> [1/4] Ensuring nginx is installed"
if ! command -v nginx >/dev/null 2>&1; then
  apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq nginx
fi

if ! [[ -f "$NGINX_SITE" ]] && ss -ltn 2>/dev/null | awk '{print $4}' | grep -qE "[:.]$PORT\$"; then
  fail "port $PORT is already in use by another service. Re-run with: PORT=<free-port> sudo ./setup-vps.sh"
fi

echo "==> [2/4] Copying site to $SITE_DIR"
mkdir -p "$SITE_DIR"
rm -rf "${SITE_DIR:?}"/*
cp -R "$SRC_DIR"/. "$SITE_DIR"/
rm -f "$SITE_DIR/setup-vps.sh"
chown -R www-data:www-data "$SITE_DIR" 2>/dev/null || true

echo "==> [3/4] Configuring nginx site on port $PORT (tailnet sources only)"
cat >"$NGINX_SITE" <<NGINX
server {
    listen $PORT;
    listen [::]:$PORT;
    root $SITE_DIR;
    index index.html;

    # Only the tailnet may talk to this site.
    allow 127.0.0.1;
    allow 100.64.0.0/10;
    allow fd7a:115c:a1e0::/48;
    deny all;

    gzip on;
    gzip_types application/javascript application/json application/wasm;

    # Hashed bundles are immutable; everything else revalidates.
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
    location / {
        add_header Cache-Control "no-cache";
    }
}
NGINX
ln -sf "$NGINX_SITE" /etc/nginx/sites-enabled/soap-racer

echo "==> [4/4] Writing optional subpath snippet ($SNIPPET)"
mkdir -p /etc/nginx/snippets
cat >"$SNIPPET" <<'NGINX'
# Optional alternative: serve Soap Racer at /soap/ inside your existing
# port-80 server block. Add this single line inside that server { } block:
#     include snippets/soap-racer.conf;
# then: sudo nginx -t && sudo systemctl reload nginx
location = /soap {
    return 301 /soap/;
}
location /soap/ {
    alias /var/www/soap-racer/;
    index index.html;
}
NGINX

nginx -t
systemctl enable --now nginx >/dev/null 2>&1 || true
systemctl reload nginx

TS_NAME=""
if command -v tailscale >/dev/null 2>&1; then
  TS_NAME="$(tailscale status --self=true --peers=false 2>/dev/null | awk 'NR==1{print $2}')"
fi

echo
echo "Done. From any device on your tailnet, open:"
echo "  http://${TS_NAME:-<vps-tailscale-name>}:$PORT/"
echo
echo "Prefer it behind your existing port-80 nginx at /soap/ instead?"
echo "Add 'include snippets/soap-racer.conf;' to that server block and reload."
