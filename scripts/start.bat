@echo off
cd /d "%~dp0\.."

echo Building frontend...
cd frontend && call npm run build && cd ..

echo Starting Docker container...
docker compose up --build -d
echo PM App is running at http://localhost:8000
