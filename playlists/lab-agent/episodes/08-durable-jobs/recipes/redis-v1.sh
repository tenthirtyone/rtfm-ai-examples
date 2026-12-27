#!/bin/bash
set -euo pipefail
# Fixed recipe v1. Receive a generated hex credential on stdin, never argv.
IFS= read -r credential
[[ "$credential" =~ ^[a-f0-9]{64}$ ]] || exit 20
[[ "$(id -u)" == 0 ]] || exit 21
command -v apt-get >/dev/null
command -v systemctl >/dev/null
# Refuse an existing installation or a previous partial recipe.
if dpkg-query -W -f='${Status}' redis-server 2>/dev/null | grep -q 'install ok installed'; then exit 22; fi
[[ ! -e /etc/rtfm-redis && ! -e /var/lib/rtfm-redis && ! -e /etc/systemd/system/rtfm-redis.service ]] || exit 23
export DEBIAN_FRONTEND=noninteractive
apt-get update >/dev/null
apt-get install -y redis-server >/dev/null
# This package was absent before this run. Disable its newly installed default unit.
systemctl disable --now redis-server >/dev/null
install -d -o root -g redis -m 750 /etc/rtfm-redis
install -d -o redis -g redis -m 700 /var/lib/rtfm-redis
umask 077
cat > /etc/rtfm-redis/redis.conf <<CONFIG
bind 127.0.0.1
port 6379
protected-mode yes
daemonize no
supervised no
dir /var/lib/rtfm-redis
appendonly yes
user default off
user rtfm on >${credential} ~rtfm:* +ping +set +get +del +exists
CONFIG
chown root:redis /etc/rtfm-redis/redis.conf
chmod 640 /etc/rtfm-redis/redis.conf
unset credential
cat > /etc/systemd/system/rtfm-redis.service <<'UNIT'
[Unit]
Description=RTFM Redis teaching service v1
After=network.target
[Service]
Type=simple
User=redis
Group=redis
ExecStart=/usr/bin/redis-server /etc/rtfm-redis/redis.conf
Restart=on-failure
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/rtfm-redis
PrivateTmp=true
[Install]
WantedBy=multi-user.target
UNIT
chmod 644 /etc/systemd/system/rtfm-redis.service
systemctl daemon-reload
systemctl enable --now rtfm-redis >/dev/null
systemctl is-active --quiet rtfm-redis
printf 'redis-v1\n' > /etc/rtfm-redis/recipe-version
chmod 644 /etc/rtfm-redis/recipe-version
printf 'RTFM_RECIPE_OK\n'
cat /proc/sys/kernel/random/boot_id
