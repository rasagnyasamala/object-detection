@echo off
echo Starting Backend...
cd /d track-scan-see-main\backend
start "Backend" cmd /k "python app.py"
echo Backend started.

echo Starting Frontend...
cd /d track-scan-see-main
start "Frontend" cmd /k "npm install && npm run dev"
echo Frontend started.

echo Stack running. Test: python test_plate_traffic.py
pause

