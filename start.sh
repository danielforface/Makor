#!/bin/sh
set -eu
cd "$(dirname "$0")"
export MAKOR_DATA="${MAKOR_DATA:-${XDG_DATA_HOME:-$HOME/.local/share}/makor-desk}"
exec node server.mjs --open
