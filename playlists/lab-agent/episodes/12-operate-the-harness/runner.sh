#!/bin/sh
set -eu
[ "$#" -eq 1 ] || { echo 'Usage: runner.sh CONFIG_JSON' >&2; exit 1; }
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
NODE=${NODE_BIN:-/usr/bin/node}
# Read and validate with the same module used by the service.
STATE=$("$NODE" --input-type=module -e 'const {config}=await import(process.argv[1]); console.log((await config(process.argv[2])).stateDir)' "file://$HERE/executor.ts" "$1")
exec flock --no-fork --exclusive --nonblock "$STATE/runner.lock" "$NODE" "$HERE/service.ts" "$1"
