#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."

echo "Building frontend..."
cd frontend && npm run build && cd ..

echo "Starting Docker container..."
docker compose up --build -d
echo "PM App is running at http://localhost:8000"
