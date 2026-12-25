@echo off
cd /d "%~dp0"
ollama pull qwen2.5:1.5b
if errorlevel 1 (pause & exit /b 1)
py -3 web.py
pause
