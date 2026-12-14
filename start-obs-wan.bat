@echo off
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title FFWS Live Broadcast - Tailscale WAN Launcher

echo ====================================================================
echo   FREE FIRE LIVE BROADCAST - TAILSCALE WAN STARTUP
echo ====================================================================
echo.

:: 1. Read PORT and optional OVERLAY_KEY from server\.env (defaults: PORT=3001)
set "SERVER_PORT=3001"
set "CFG_OVERLAY_KEY="
if exist "server\.env" (
  for /f "usebackq eol=# tokens=1,* delims==" %%A in ("server\.env") do (
    set "K=%%~A"
    set "V=%%~B"
    if /i "!K!"=="PORT" if not "!V!"=="" set "SERVER_PORT=!V: =!"
    if /i "!K!"=="OVERLAY_KEY" if not "!V!"=="" set "CFG_OVERLAY_KEY=!V: =!"
  )
)

:: 2. Check Tailscale daemon state and active Tailscale IPv4 address
set "TAILSCALE_IP="
set "TAILSCALE_ONLINE=0"
for /f "delims=" %%I in ('tailscale ip -4 2^>nul') do (
  if not defined TAILSCALE_IP set "TAILSCALE_IP=%%~I"
)
tailscale status >nul 2>nul
if !ERRORLEVEL! EQU 0 (
  tailscale status 2>nul | findstr /i /c:"stopped" /c:"logged out" >nul
  if errorlevel 1 set "TAILSCALE_ONLINE=1"
)

if defined TAILSCALE_IP (
  set "PUBLIC_HOST=!TAILSCALE_IP!"
  set "VITE_PUBLIC_HOST=!TAILSCALE_IP!"
  if "!TAILSCALE_ONLINE!"=="1" (
    echo [OK] Tailscale CONNECTED - IPv4: !TAILSCALE_IP!
  ) else (
    echo [WARN] Tailscale daemon is currently STOPPED ^(cached IP: !TAILSCALE_IP!^).
    echo        Start/Connect the Tailscale app on Windows before loading !TAILSCALE_IP! on Device B.
  )
) else (
  echo [WARN] Could not detect Tailscale IPv4 via `tailscale ip -4`.
  echo        Make sure Tailscale is installed and signed in. Falling back to 127.0.0.1.
  set "PUBLIC_HOST=127.0.0.1"
  set "VITE_PUBLIC_HOST="
)

set "PORT=!SERVER_PORT!"
set "HEALTH_HOST=127.0.0.1"
if "!TAILSCALE_ONLINE!"=="1" if defined TAILSCALE_IP set "HEALTH_HOST=!TAILSCALE_IP!"
set "WAN_BASE=http://!PUBLIC_HOST!:!SERVER_PORT!"
set "KEY_QUERY="
set "KEY_AMP="
if not "!CFG_OVERLAY_KEY!"=="" (
  set "KEY_QUERY=?key=!CFG_OVERLAY_KEY!"
  set "KEY_AMP=^&key=!CFG_OVERLAY_KEY!"
)

:: 3. Start Unified Backend & Overlay Server on 0.0.0.0:%SERVER_PORT%
echo [1/2] Starting Unified Broadcast Server on 0.0.0.0:!SERVER_PORT!...
if "!TAILSCALE_ONLINE!"=="1" (
  start "FFWS-WAN-Server" cmd /k "cd /d ""%~dp0""&& set ""PORT=!SERVER_PORT!""&& set ""TAILSCALE_IP=!TAILSCALE_IP!""&& set ""PUBLIC_HOST=!PUBLIC_HOST!""&& node server\server.js"
) else (
  start "FFWS-WAN-Server" cmd /k "cd /d ""%~dp0""&& set ""PORT=!SERVER_PORT!""&& node server\server.js"
)

if /i "%~1"=="--dev" (
  echo [DEV] Starting Vite Frontends bound to 0.0.0.0 ^(ports 5173, 5174, 5175^)...
  start "FFWS-Frontend-5173" cmd /k "cd /d ""%~dp0frontend""&& set ""VITE_PUBLIC_HOST=!VITE_PUBLIC_HOST!""&& npm run dev"
  start "FFWS-HealthBar-5174" cmd /k "cd /d ""%~dp0frontend_team_table""&& npm run dev"
  start "FFWS-Top4-5175" cmd /k "cd /d ""%~dp0frontend_4player_roster""&& npm run dev"
)

:: 4. Wait cleanly for server readiness on 0.0.0.0 (%HEALTH_HOST%)
echo [2/2] Waiting for server readiness on http://!HEALTH_HOST!:!SERVER_PORT!/health ...
powershell -NoProfile -Command ^
  "$ok=$false; for($i=0;$i -lt 30;$i++){ try{ $r=Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 'http://!HEALTH_HOST!:!SERVER_PORT!/health'; if($r.StatusCode -eq 200){ $ok=$true; break } }catch{}; Start-Sleep -Milliseconds 500 }; if(-not $ok){ Write-Host '[WARN] Server still starting or port blocked'; exit 1 }"

echo.
echo ====================================================================
echo   ADMIN PANEL WAN URL ^(Open on Device B / Remote Operator Browser^)
echo ====================================================================
echo   Admin Console : !WAN_BASE!/admin
echo   Public View   : !WAN_BASE!/!KEY_QUERY!
echo.
echo ====================================================================
echo   OBS BROWSER SOURCE WAN URLS ^(Paste into OBS on Device B^)
echo ====================================================================
echo   1. Kill Leaderboard  ^(420x750 ^): !WAN_BASE!/?obs=1!KEY_AMP!
echo   2. Final Standing    ^(1085x610^): !WAN_BASE!/?view=final!KEY_AMP!
echo   3. Game Standing     ^(1085x610^): !WAN_BASE!/?view=game!KEY_AMP!
echo   4. OBS Schedule      ^(1085x610^): !WAN_BASE!/?view=schedule!KEY_AMP!
echo   5. Health Bar HUD    ^(500x420 ^): !WAN_BASE!/healthbar/!KEY_QUERY!
echo   6. Top-4 HUD         ^(1300x120^): !WAN_BASE!/top4/!KEY_QUERY!
echo   7. Top-Bar HUD       ^(400x80  ^): !WAN_BASE!/overlays/topbar.html!KEY_QUERY!
echo   8. Active Player HUD ^(600x200 ^): !WAN_BASE!/overlays/active_player.html!KEY_QUERY!
echo   9. Under-Map Ad      ^(400x112 ^): !WAN_BASE!/overlays/under_map_ad.html!KEY_QUERY!
echo  10. Safe Zone HUD     ^(360x60  ^): !WAN_BASE!/overlays/zone_status.html!KEY_QUERY!
echo  11. Game ^& Map Badge  ^(490x135 ^): !WAN_BASE!/overlays/game_badge.html!KEY_QUERY!
echo ====================================================================
echo.
pause

python .\launch_triple.py --source1 "window:BlueStacks App Player" --source3 "window:Projector - Preview"
