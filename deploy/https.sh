#!/bin/bash
DOMAIN="${1:-sitararoyale.tech}"
certbot --nginx -d $DOMAIN $(getent ahostsv4 www.$DOMAIN >/dev/null 2>&1 && echo "-d www.$DOMAIN") --non-interactive --agree-tos --register-unsafely-without-email --redirect
