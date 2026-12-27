#!/bin/bash
set -euo pipefail
IFS= read -r credential
[[ "$credential" =~ ^[a-f0-9]{64}$ ]] || exit 20
[[ "$(id -u)" == 0 ]] || exit 21
# Recipe v1 targets fresh Ubuntu 24.04 guests with PostgreSQL 16 packages.
. /etc/os-release
[[ "$ID" == ubuntu && "$VERSION_ID" == 24.04 ]] || exit 22
if dpkg-query -W -f='${Status}' postgresql-16 2>/dev/null | grep -q 'install ok installed'; then exit 23; fi
[[ ! -e /var/lib/postgresql && ! -e /etc/postgresql ]] || exit 24
export DEBIAN_FRONTEND=noninteractive
apt-get update >/dev/null
apt-get install -y postgresql-16 >/dev/null
cat > /etc/postgresql/16/main/conf.d/rtfm.conf <<'CONFIG'
listen_addresses = '127.0.0.1'
port = 5432
password_encryption = 'scram-sha-256'
CONFIG
cat > /etc/postgresql/16/main/pg_hba.conf <<'HBA'
local all postgres peer
local all all peer
host all all 127.0.0.1/32 scram-sha-256
HBA
chown postgres:postgres /etc/postgresql/16/main/pg_hba.conf /etc/postgresql/16/main/conf.d/rtfm.conf
chmod 640 /etc/postgresql/16/main/pg_hba.conf /etc/postgresql/16/main/conf.d/rtfm.conf
systemctl enable postgresql >/dev/null
systemctl restart postgresql@16-main
# Only generated hex enters this fixed SQL statement. Never enable shell tracing.
runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 postgres >/dev/null <<SQL
CREATE ROLE rtfm_provisioner LOGIN PASSWORD '${credential}' NOSUPERUSER CREATEDB CREATEROLE NOREPLICATION NOBYPASSRLS;
SQL
unset credential
systemctl is-active --quiet postgresql@16-main
printf 'RTFM_RECIPE_OK\n'
