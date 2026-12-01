#!/bin/bash
# Sitara Royale: one-shot installer for an Ubuntu 24.04 VPS. Run as root:  bash deploy/install.sh yourdomain.tech
set -e
DOMAIN="${1:-sitararoyale.tech}"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
APP=/opt/sitara
echo "==> Installing Sitara Royale for $DOMAIN"
id sitara >/dev/null 2>&1 || useradd --system --create-home --home-dir /home/sitara --shell /usr/sbin/nologin sitara
mkdir -p $APP
# keep players' data and the secret key if this is a re-run / update
for k in data app-key.txt; do [ -e "$APP/$k" ] && mv "$APP/$k" "/tmp/keep-$k"; done
cp -a "$SRC"/. $APP/
rm -rf $APP/deploy/.git
for k in data app-key.txt; do [ -e "/tmp/keep-$k" ] && { rm -rf "$APP/$k"; mv "/tmp/keep-$k" "$APP/$k"; }; done
mkdir -p $APP/data
chown -R sitara:sitara $APP
cd $APP
echo "==> Installing game libraries (a few minutes)"
sudo -u sitara -H bash -c "cd $APP && npm install --omit=dev --no-audit --no-fund"

cat > /etc/systemd/system/sitara.service <<UNIT
[Unit]
Description=Sitara Royale game server
After=network.target
[Service]
User=sitara
WorkingDirectory=$APP
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=BIND_HOST=127.0.0.1
Environment=TRUST_PROXY=1
Environment=PUBLIC_URL=https://$DOMAIN
Environment=DB_PATH=$APP/data/velvet.sqlite
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=3
LimitNOFILE=65535
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable sitara >/dev/null 2>&1
systemctl restart sitara

cat > /etc/nginx/sites-available/sitara <<NGX
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name $DOMAIN www.$DOMAIN _;
    client_max_body_size 25m;
    gzip on;
    gzip_types text/plain text/css application/json application/javascript image/svg+xml;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$remote_addr;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 90s;
    }
}
NGX
ln -sf /etc/nginx/sites-available/sitara /etc/nginx/sites-enabled/sitara
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# daily backup of the players' data (kept 14 days, in /var/backups/sitara)
mkdir -p /var/backups/sitara
cat > /usr/local/bin/sitara-backup <<'BK'
#!/bin/bash
set -e
D=/var/backups/sitara; F=$D/sitara-$(date +%F-%H%M).tar.gz
mkdir -p $D
cd /opt/sitara
node -e "
const Database=require('better-sqlite3');const db=new Database('data/velvet.sqlite',{readonly:true});
db.backup('/tmp/sitara-snap.sqlite').then(()=>{db.close()}).catch(e=>{console.error(e);process.exit(1)})"
tar czf $F -C /tmp sitara-snap.sqlite -C /opt/sitara app-key.txt
rm -f /tmp/sitara-snap.sqlite
find $D -name 'sitara-*.tar.gz' -mtime +14 -delete
echo "backup: $F"
BK
chmod +x /usr/local/bin/sitara-backup
echo "30 3 * * * root /usr/local/bin/sitara-backup >> /var/log/sitara-backup.log 2>&1" > /etc/cron.d/sitara-backup
systemctl enable fail2ban >/dev/null 2>&1 || true
systemctl start fail2ban >/dev/null 2>&1 || true

sleep 3
echo "==> Game status:"; systemctl is-active sitara
curl -s -o /dev/null -w "local check HTTP %{http_code}\n" http://127.0.0.1:3000/api/health || true

IP=$(curl -s -4 ifconfig.me || true)
RES=$(getent ahostsv4 $DOMAIN | awk '{print $1; exit}')
echo "Server IP: $IP   $DOMAIN points to: ${RES:-nothing yet}"
if [ -n "$RES" ] && [ "$RES" = "$IP" ]; then
  echo "==> Getting the free HTTPS certificate"
  certbot --nginx -d $DOMAIN $(getent ahostsv4 www.$DOMAIN >/dev/null 2>&1 && echo "-d www.$DOMAIN") --non-interactive --agree-tos --register-unsafely-without-email --redirect || echo "!! HTTPS step failed. Tell me the message above."
else
  echo "!! The domain does not point to this server yet, so HTTPS was skipped."
  echo "   Fix the A record to $IP, wait 5-30 minutes, then run:  bash $APP/deploy/https.sh $DOMAIN"
fi
echo "==> DONE"
