@echo off
chcp 65001 >nul
echo 正在启动墨迹工坊本地预览服务...
start "" "http://127.0.0.1:8765/"
python -m http.server 8765 --bind 127.0.0.1
