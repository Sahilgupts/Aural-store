@echo off
cd /d "%~dp0"
echo Starting Aural Store...
echo Open http://127.0.0.1:8000 in your browser.
echo Press Ctrl+C to stop the server.
python manage.py runserver 127.0.0.1:8000
pause
