#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${1:-}"
if [ -z "$DOMAIN" ]; then
  echo "Usage: sudo bash deploy/publish-server.sh yourdomain.com"
  exit 1
fi

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "==> Deploying WINZILLA BOOK from $APP_DIR for subdomains:"
echo "    Client:    https://client.$DOMAIN"
echo "    SDM:       https://sdm.$DOMAIN"
echo "    Master:    https://master.$DOMAIN"
echo "    Dashboard: https://dashboard.$DOMAIN"

cd "$APP_DIR"

PERSIST_DIR="/var/lib/winzilla-book"
mkdir -p "$PERSIST_DIR"
if [ -f "$APP_DIR/data/winzill-db.json" ] && [ ! -f "$PERSIST_DIR/winzill-db.json" ]; then
  cp "$APP_DIR/data/winzill-db.json" "$PERSIST_DIR/winzill-db.json"
  echo "==> Migrated existing database to persistent folder $PERSIST_DIR"
fi

echo "==> Installing dependencies and building unified + split Client/Master bundles..."
npm install --production=false
npm run build

if ! command -v pm2 >/dev/null 2>&1; then
  echo "==> Installing PM2 globally..."
  npm install -g pm2
fi

echo "==> Starting WINZILLA BOOK server on port 3000 via PM2 (Data preserved in $PERSIST_DIR)..."
pm2 delete winzilla-book >/dev/null 2>&1 || true
pm2 start "$APP_DIR/deploy/ecosystem.config.cjs"
pm2 save

if command -v nginx >/dev/null 2>&1; then
  NGINX_CONF="/etc/nginx/sites-available/winzilla-book"
  sed "s/YOUR_DOMAIN/$DOMAIN/g" "$APP_DIR/deploy/nginx-subdomains.conf" > "$NGINX_CONF"
  ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/winzilla-book
  nginx -t
  systemctl reload nginx
  echo "==> Nginx configured for client.$DOMAIN, sdm.$DOMAIN, master.$DOMAIN & dashboard.$DOMAIN"

  if command -v certbot >/dev/null 2>&1; then
    echo "==> Requesting SSL certificates via Certbot..."
    certbot --nginx -d "client.$DOMAIN" -d "sdm.$DOMAIN" -d "master.$DOMAIN" -d "dashboard.$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email || true
  else
    echo "==> Tip: Install certbot to enable HTTPS: apt install certbot python3-certbot-nginx -y"
  fi
else
  echo "==> Nginx not found. Install nginx and re-run, or point your reverse proxy to 127.0.0.1:3000."
fi

echo "==> Done! Client: http(s)://client.$DOMAIN | SDM: http(s)://sdm.$DOMAIN | Master: http(s)://master.$DOMAIN | Dashboard: http(s)://dashboard.$DOMAIN"
