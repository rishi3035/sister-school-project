#!/usr/bin/env bash
set -euo pipefail
PORT="${1:-8090}"
echo "Starting Class IX AI Projects on http://localhost:${PORT}/"
python3 -m http.server "${PORT}" --bind 127.0.0.1
