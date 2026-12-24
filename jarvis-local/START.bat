@echo off
cd /d "%~dp0"
where ollama >nul 2>&1 || (echo Install Ollama first & pause & exit /b 1)
ollama pull qwen2.5:1.5b
if errorlevel 1 (pause & exit /b 1)
py -3 app.py
pause
