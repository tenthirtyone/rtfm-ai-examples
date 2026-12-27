#!/bin/sh
set -eu
[ "$#" -eq 4 ] || { echo 'Usage: snapshot.sh backup|restore CONFIG_DIR STATE_DIR BACKUP_DIR' >&2; exit 1; }
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
NODE=${NODE_BIN:-/usr/bin/node}
umask 077
exec flock --no-fork --exclusive --nonblock "$3/runner.lock" "$NODE" "$HERE/snapshot.ts" "$@"
