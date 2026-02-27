#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."
docker compose down
echo "PM App stopped."
