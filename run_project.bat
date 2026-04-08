@echo off
echo Starting Backend (FastAPI)...
cd backend
start cmd /k ".\venv\Scripts\Activate.ps1 && python main.py"

echo Starting Frontend (Vite React)...
cd ../frontend
start cmd /k "npm run dev"

echo Both services started!
