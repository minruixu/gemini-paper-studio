#!/bin/zsh
# Direct parallel passthrough for geminicut (zero serial lock, zero thermal cooldown).
# Usage: scripts/heavy.sh command [args...]
(( $# )) || { print -u2 'Usage: scripts/heavy.sh command [args...]'; exit 64; }
exec "$@"
