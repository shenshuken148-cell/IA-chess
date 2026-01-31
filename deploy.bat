@echo off
cd /d "D:\PROYECTO_AJEDREZ\chess-multiplayer"
git init
git remote add origin https://gitlab.com/shenshuken148/ai-chess-master.git
git config user.email "shenshuken148@example.com"
git config user.name "Shen Shuken"
git add .
git commit -m "Configuración para Render - Shen Shuken"
git branch -M main
git push -uf origin main
pause
