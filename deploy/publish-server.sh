#!/usr/bin/env bash
set -euo pipefail

DOMAIN="${1:-}"
if [ -z "$DOMAIN" ]; then
  echo "Usage: sudo bash deploy/publish-server.sh yourdomain.com"
  exit 1
fi

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "==> Deploying WINZILLA BOOK from $APP_DIR for $DOMAIN:"
echo "    Main/API:  https://$DOMAIN"
echo "    Client:    https://client.$DOMAIN"
echo "    SDM:       https://sdm.$DOMAIN"
echo "    Master:    https://master.$DOMAIN"
echo "    Dashboard: https://dashboard.$DOMAIN"

if command -v apt-get >/dev/null 2>&1; then
  if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/^v\([0-9]*\).*/\1/')" -lt 20 ]; then
    echo "==> Installing Node.js 22 LTS..."
    curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
    apt-get install -y nodejs
  fi
  if ! command -v nginx >/dev/null 2>&1 || ! command -v certbot >/dev/null 2>&1; then
    echo "==> Installing Nginx & Certbot..."
    apt-get update -y
    apt-get install -y nginx certbot python3-certbot-nginx
  fi
fi

cd "$APP_DIR"

PERSIST_DIR="/var/lib/winzilla-book"
mkdir -p "$PERSIST_DIR"
if [ -f "$APP_DIR/data/winzill-db.json" ] && [ ! -f "$PERSIST_DIR/winzill-db.json" ]; then
  cp "$APP_DIR/data/winzill-db.json" "$PERSIST_DIR/winzill-db.json"
  echo "==> Migrated existing database to persistent folder $PERSIST_DIR"
fi

echo "==> Installing dependencies and building unified + split Client/Master bundles..."
npm install --include=dev --legacy-peer-deps
NODE_OPTIONS="--max-old-space-size=2048" npm run build

if ! command -v pm2 >/dev/null 2>&1; then
  echo "==> Installing PM2 globally..."
  npm install -g pm2
fi

echo "==> Starting WINZILLA BOOK server on port 3000 via PM2 (Data preserved in $PERSIST_DIR)..."
pm2 delete winzilla-book >/dev/null 2>&1 || true
pm2 start "$APP_DIR/deploy/ecosystem.config.cjs" --update-env
pm2 save

if command -v nginx >/dev/null 2>&1; then
  NGINX_CONF="/etc/nginx/sites-available/winzilla-book"
  sed "s/YOUR_DOMAIN/$DOMAIN/g" "$APP_DIR/deploy/nginx-subdomains.conf" > "$NGINX_CONF"
  ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/winzilla-book
  rm -f /etc/nginx/sites-enabled/default
  nginx -t
  systemctl reload nginx
  echo "==> Nginx configured for $DOMAIN and subdomains"

  if command -v certbot >/dev/null 2>&1; then
    echo "==> Requesting SSL certificates via Certbot..."
    certbot --nginx -d "$DOMAIN" -d "www.$DOMAIN" -d "client.$DOMAIN" -d "play.$DOMAIN" -d "sdm.$DOMAIN" -d "master.$DOMAIN" -d "dashboard.$DOMAIN" -d "admin.$DOMAIN" --non-interactive --agree-tos --register-unsafely-without-email --redirect || true
  fi
fi

echo "==> Done! Main: https://$DOMAIN | Client: https://client.$DOMAIN | SDM: https://sdm.$DOMAIN | Master: https://master.$DOMAIN"
