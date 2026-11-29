@echo off
title Free Fire Vision Pipeline (12 Teams + Live Spectator Feed @ 60 FPS)
echo ===================================================================
echo   FREE FIRE VISION TRACKER (12 TEAMS + LIVE SPECTATOR @ 60 FPS)
echo   Usage: start_triple.bat [source1] [source3] [extra flags...]
echo   Example with OBS Virtual Cam: start_triple.bat vision-engine\Assets\video_10.mp4 obs
echo ===================================================================
echo.

set SRC1=vision-engine\Assets\video_6.mp4
set SRC3=obs
if not "%~1"=="" set SRC1=%~1
if not "%~2"=="" set SRC3=%~2

python -u vision-engine\launch_triple.py --source1 "%SRC1%" --source3 "%SRC3%" --fps 60 %3 %4 %5 %6
pause
