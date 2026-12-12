# Graph Report - live_analytics_leaderboard  (2026-12-11)

## Corpus Check
- 109 files · ~157,942 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 37 file(s) not represented in the graph (top: .css 29, (none) 4, .bat 3)

## Summary
- 1285 nodes · 2437 edges · 82 communities (51 shown, 31 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 157 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0422e753`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ScoreboardStore
- frontend_team_table/package.json
- server
- ndarray
- Frontend Package & Build Config
- run_live_scoreboard
- Stage 4: OCR & Roster-Constrained Fuzzy Matching
- server.js
- React Broadcast UI & Pages
- DarkMasker
- SQLite Kill Event Ledger
- HPTrackerPipeline
- Spectator Squad UI Layout
- WebSocket & SSE Broadcast Hub
- TournamentStore
- Storm Arena Leaderboard Reference
- HP HUD Overlap Bug Screenshot
- Vision Engine HUD Bug Screenshot
- React SVG Brand Asset
- Vite SVG Brand Asset
- launch_triple.py
- Free Fire World Series Live Standings HTML Entrypoint
- HP Tracker Python Dependencies (opencv-python, numpy)
- React + Vite
- frontend_4player_roster/package.json
- pipeline.py
- frontend_4player_roster/src/App.jsx
- SupabaseDataStore
- points_format.js
- ThreadedScoreboardDetector
- DirectWindowCapture
- BadgeColorEngine
- Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture
- cv2
- db/index.js
- 48 Difficult Free Fire (FF) Player Names — 12 Teams
- server/package.json
- theme-ff-old-winterlands/02-scoreboard/script.js
- ._ai_worker_loop
- Free Fire World Series (FFWS) Official Points System
- import_roster.py
- theme-ff-old-winterlands/04-killfeed-highlight/script.js
- SimulatedSpectatorFeed
- .detect_weapon_slots
- __init__.py
- React + Vite
- scoreboard_detector.py
- theme-2-royal-gold/02-scoreboard/script.js
- ChangeGatedDetector
- theme-2-royal-gold/03-player-card/script.js
- theme-2-royal-gold/04-killfeed-highlight/script.js
- theme-4-frost/02-scoreboard/script.js
- theme-4-frost/03-player-card/script.js
- theme-4-frost/04-killfeed-highlight/script.js
- theme-8-celestial-amethyst/02-scoreboard/script.js
- theme-8-celestial-amethyst/03-player-card/script.js
- theme-8-celestial-amethyst/04-killfeed-highlight/script.js
- theme-ff-old-winterlands/01-match-intro/script.js
- theme-ff-old-winterlands/03-player-card/script.js
- theme-ff-old-winterlands/05-results-mvp/script.js
- theme-2-royal-gold/01-match-intro/script.js
- theme-2-royal-gold/05-results-mvp/script.js
- theme-4-frost/01-match-intro/script.js
- theme-4-frost/05-results-mvp/script.js
- theme-8-celestial-amethyst/01-match-intro/script.js
- theme-8-celestial-amethyst/05-results-mvp/script.js
- design_sync.js
- team_names.py
- import_roster.py
- BarAnalyzer
- .process_frame
- PlayerKillState
- wait_for_stream_barrier
- _AsyncVideoFileReader

## God Nodes (most connected - your core abstractions)
1. `ThreadedScoreboardDetector` - 72 edges
2. `server` - 38 edges
3. `HPTrackerPipeline` - 34 edges
4. `run_live_scoreboard()` - 30 edges
5. `ScoreboardStore` - 29 edges
6. `DarkMasker` - 21 edges
7. `adminApiFetch()` - 21 edges
8. `KillLedger` - 17 edges
9. `SupabaseDataStore` - 17 edges
10. `main()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Phase 2: Two-Layer State Merge & Instant SSE Broadcast` --references--> `broadcastState()`  [INFERRED]
  implementation_plan_auth_admin_panel_tailscale_funnel_architecture.md → server/server.js
- `HP Tracker Python Dependencies (opencv-python, numpy)` --conceptually_related_to--> `Vision Engine Python Dependencies`  [INFERRED]
  hp_tracker/requirements.txt → vision-engine/requirements.txt
- `LiveKillDetectionPipeline` --uses--> `ROICaptureManager`  [INFERRED]
  vision-engine/pipeline.py → vision-engine/capture.py
- `LiveKillDetectionPipeline` --uses--> `ChangeGatedDetector`  [INFERRED]
  vision-engine/pipeline.py → vision-engine/detector.py
- `LiveKillDetectionPipeline` --uses--> `TemporalConsensusEngine`  [INFERRED]
  vision-engine/pipeline.py → vision-engine/consensus.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Active Spectator Target Synchronization (Turn6e4U5W9 / Squad 4)** — assets_squad_8_left_squad_status_hud, assets_squad_8_right_spectator_roster_panel, assets_squad_8_gameplay_viewport_spectated_player, assets_squad_8_squad_4_roster_group [EXTRACTED 1.00]
- **Multi-Squad Live Kill Leaderboard Display** — assets_squad_8_right_spectator_roster_panel, assets_squad_8_squad_3_roster_group, assets_squad_8_squad_4_roster_group, assets_squad_8_squad_5_roster_group [EXTRACTED 1.00]
- **Synchronized Multi-View Squad Telemetry** — assets_ss_squad_hud_panel, assets_ss_live_leaderboard_drawer, assets_ss_storm_arena_viewport [EXTRACTED 1.00]
- **Six-Stage Live Esports Kill-Tracking Architecture** — plan_stage1_roster_manifest_normalization, plan_stage2_video_ingestion_roi_blueprint, plan_stage3_change_gated_row_parsing_icon_classification, plan_stage4_ocr_roster_fuzzy_matching, plan_stage5_temporal_consensus_revival_dedup, plan_stage6_event_sourced_ranking_overlay_referee [EXTRACTED 1.00]
- **Live Scoreboard AI Tracker Composite HUD Overlay** — vision_engine_assets_health_bug_live_scoreboard_ai_tracker_header, vision_engine_assets_health_bug_hp_tracker_spectator_hud, vision_engine_assets_health_bug_live_leaderboard_panel [EXTRACTED 1.00]

## Communities (82 total, 31 thin omitted)

### Community 1 - "frontend_team_table/package.json"
Cohesion: 0.08
Nodes (34): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+26 more)

### Community 2 - "server"
Cohesion: 0.18
Nodes (15): authenticateAdminRequest(), checkLoginRateLimit(), checkReadAccess(), checkVisionKeyRequest(), clearLoginRateLimit(), getClientIp(), getJwtSecret(), getOverlayKey() (+7 more)

### Community 4 - "Frontend Package & Build Config"
Cohesion: 0.07
Nodes (36): dependencies, cloudflared@^0.7.3, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0 (+28 more)

### Community 6 - "Stage 4: OCR & Roster-Constrained Fuzzy Matching"
Cohesion: 0.32
Nodes (7): PandaScore Esports CV Pipeline, End-to-End 6-Stage System Architecture, Stage 1: Pre-Match Roster Manifest & Normalization, Stage 2: High-Signal Video Ingestion & ROI Blueprint, Stage 3: Change-Gated Row Parsing & Icon Classification, Stage 4: OCR & Roster-Constrained Fuzzy Matching, Stage 6: Event-Sourced Ranking Engine, OBS Overlay & Referee Fail-Safe

### Community 7 - "server.js"
Cohesion: 0.07
Nodes (43): RFC-6455, ALLOWED_LOGO_EXTS, ALLOWED_MEDIA_EXTS, broadcastSseEvent(), broadcastTournament(), broadcastZoneState(), computeZoneState(), __dirname (+35 more)

### Community 8 - "React Broadcast UI & Pages"
Cohesion: 0.06
Nodes (59): AdminRoute(), AdminSessionView(), App(), ObsRoute(), PublicRoute(), resolveRouteMode(), ScheduleBroadcastRoute(), StandingsBroadcastRoute() (+51 more)

### Community 12 - "Spectator Squad UI Layout"
Cohesion: 0.27
Nodes (9): 3D Gameplay Viewport and Spectated Player (Turn6e4U5W9 Driving ATV, Pink Slot 4), Left Squad Status HUD (Slots 1-4: nBsndb, karanrajj124, SOHILbhai, Turn6e4U5W9), Right Spectator Roster Panel (ALL and NEARBY Tabs with Multi-Squad Kill Leaderboard), Safe Zone Shrinking Banner and Revival Point Heart Indicators (7 m), Squad 8 Spectator Mode UI Screenshot, Squad 3 Roster Group (Red: ?MAxx 2 kills, THE GOD07 1 kill, TP TOTAL 0 kills, YASH LIVE 0 kills), Squad 4 Active Spectated Roster Group (Pink: NBSNDB 2 kills, KARANRAJJ124 0 kills, SOHILBHAI 0 kills, TURN6E4U5W9 0 kills), Squad 5 Roster Group (Purple: MOOD6H7C9L 1 kill, ZIX!EGO_¥¥ 0 kills, Slot 3 ornate name 0 kills, CORN3V6_1N 0 kills) (+1 more)

### Community 14 - "TournamentStore"
Cohesion: 0.16
Nodes (15): buildDefaultCumulativeMap(), buildDefaultState(), buildDefaultUnderMapAd(), buildDefaultZonePhases(), CANONICAL_SLOTS, createFixtureSlot(), DEFAULT_MAPS, DESIGN_PRESETS (+7 more)

### Community 15 - "Storm Arena Leaderboard Reference"
Cohesion: 0.39
Nodes (7): ALL / NEARBY Tabbed Leaderboard Filter, Free Fire Storm Arena Live Leaderboard UI Screenshot, Diamond Skull Kill Score Metric Column, Right-Side Live Leaderboard Drawer, Squad-Grouped Color-Coded Leaderboard Rows, Top-Left Persistent Squad Status HUD, Storm Arena 3D Lobby Viewport

### Community 16 - "HP HUD Overlap Bug Screenshot"
Cohesion: 0.60
Nodes (6): Health Bug UI Screenshot (health_bug.png), HP TRACKER: SPECTATOR HUD Bounding Box Overlay, HP Readout Horizontal Overflow Overlapping Live Leaderboard Bug, LIVE LEADERBOARD (KILLS) Overlay Panel (Team Red 4, Team Blue 1, Team Pink 1), LIVE SCOREBOARD AI TRACKER Top Status Bar (FPS 23.7, TEAMS 3, ALIVE 12, KILLS 6), P1: 100.0% [ALIVE] Green HP Bar and Text Readout

### Community 17 - "Vision Engine HUD Bug Screenshot"
Cohesion: 0.60
Nodes (6): HP Tracker Spectator HUD ROI (Player 1 Green Health Bar), HUD Text Overlap Bug (P1 Status Label Collides With #2 Team Blue), Live Leaderboard (Kills) Panel (Red, Blue, Pink Teams), Live Scoreboard AI Tracker Status Bar (FPS, Teams, Alive, Kills), P1 Health Status Label (P1: 100.0% [ALIVE]), Health Bug HUD Screenshot (Spectator HP vs Leaderboard Overlap)

### Community 21 - "launch_triple.py"
Cohesion: 0.21
Nodes (10): _build_worker_cmd(), _is_server_healthy(), main(), shutdown(), _no_proxy_opener(), _reset_barrier(), _reset_timer(), load_vision_api_key() (+2 more)

### Community 22 - "Free Fire World Series Live Standings HTML Entrypoint"
Cohesion: 0.67
Nodes (3): Free Fire World Series Live Standings HTML Entrypoint, Tailwind CDN Esports Broadcast Theme Config, Frontend React + Vite Template Guide

### Community 27 - "frontend_4player_roster/package.json"
Cohesion: 0.08
Nodes (33): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+25 more)

### Community 28 - "pipeline.py"
Cohesion: 0.09
Nodes (6): ROICaptureManager, TemporalConsensusEngine, emit_kill_to_server(), load_sample_roster(), run_simulation_pipeline(), RosterMatcher

### Community 29 - "frontend_4player_roster/src/App.jsx"
Cohesion: 0.13
Nodes (19): App(), buildLogoCandidates(), DEMO_LAST_4_TEAMS, deriveShortTag(), getTriangleClass(), getTriangleLabel(), resolveLogoUrl(), TeamCrestFallback() (+11 more)

### Community 31 - "points_format.js"
Cohesion: 0.23
Nodes (12): parsePointsFormatText(), broadcastState(), ensureFrontendBuilds(), flushLiveStateFiles(), getNewestMtimeMs(), handleClientFrame(), reloadTeamNamesIfChanged(), startServer() (+4 more)

### Community 32 - "ThreadedScoreboardDetector"
Cohesion: 0.10
Nodes (4): ThreadedScoreboardDetector, _clamp_pt(), _current_box(), _on_mouse()

### Community 34 - "DirectWindowCapture"
Cohesion: 0.14
Nodes (5): DirectWindowCapture, list_capturable_windows(), _cb(), _proc_basename(), _resolve_target_window_hwnd()

### Community 36 - "Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture"
Cohesion: 0.12
Nodes (15): 1. Objective, 2. System & Network Architecture (Tailscale Funnel), 3. Database Schema (MySql), 4. Backend Implementation (`server/`), 5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`), 6. Frontend UI & Admin Architecture (`frontend/`), 7. Tailscale Funnel Setup & Deployment Steps, 8. Verification Checklist (+7 more)

### Community 37 - "cv2"
Cohesion: 0.18
Nodes (9): BarAnalyzer, TemporalFilter, interactive_calibrate(), interactive_plot_border(), select_roi_fitted(), _box(), _on_mouse(), nothing() (+1 more)

### Community 38 - "db/index.js"
Cohesion: 0.10
Nodes (20): db, __dirname, __filename, LOCAL_FALLBACK_PATH, SCHEMA_PATH, __dirname, __filename, __dirname (+12 more)

### Community 39 - "48 Difficult Free Fire (FF) Player Names — 12 Teams"
Cohesion: 0.14
Nodes (13): 48 Difficult Free Fire (FF) Player Names — 12 Teams, Team 10: <img src="./logos/FX.png" alt="FX Logo" width="24" height="24" align="absmiddle" /> FX, Team 11: <img src="./logos/FL.png" alt="FL Logo" width="24" height="24" align="absmiddle" /> FL, Team 12: <img src="./logos/BRU.png" alt="BRU Logo" width="24" height="24" align="absmiddle" /> BRU, Team 1: <img src="./logos/TAG.png" alt="TAG Logo" width="24" height="24" align="absmiddle" /> TAG, Team 2: <img src="./logos/RES.png" alt="RES Logo" width="24" height="24" align="absmiddle" /> RES, Team 3: <img src="./logos/TSG.png" alt="TSG Logo" width="24" height="24" align="absmiddle" /> TSG, Team 4: <img src="./logos/TG.png" alt="TG Logo" width="24" height="24" align="absmiddle" /> TG (+5 more)

### Community 40 - "server/package.json"
Cohesion: 0.14
Nodes (17): bcryptjs, dotenv, jsonwebtoken, pg, ws, dependencies, bcryptjs@^3.0.3, dotenv@^18.0.10 (+9 more)

### Community 41 - "theme-ff-old-winterlands/02-scoreboard/script.js"
Cohesion: 0.18
Nodes (5): CONFIG, formatTime(), renderHUD(), SNOW_GUST_IN, SNOW_GUST_OUT

### Community 43 - "Free Fire World Series (FFWS) Official Points System"
Cohesion: 0.25
Nodes (7): 1. Match Scoring Overview, 2. Placement Points Distribution, 3. Elimination Points, 4. Scoring Example, 5. Tiebreaker Rules, 6. Grand Finals: Champion Rush Format, Free Fire World Series (FFWS) Official Points System

### Community 44 - "import_roster.py"
Cohesion: 0.27
Nodes (7): default_roster_input_dir(), find_latest_roster_file(), import_roster_file(), main(), sync_roster_folder_if_changed(), default_team_names_path(), save_team_names()

### Community 45 - "theme-ff-old-winterlands/04-killfeed-highlight/script.js"
Cohesion: 0.17
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 50 - "scoreboard_detector.py"
Cohesion: 0.10
Nodes (7): _find_obs_camera_index(), _get_windows_camera_names(), _is_virtual_cam_alias(), list_available_cameras(), _parse_camera_index(), _probe_camera_index(), _resolve_video_source_path()

### Community 51 - "theme-2-royal-gold/02-scoreboard/script.js"
Cohesion: 0.20
Nodes (5): CONFIG, formatTime(), renderHUD(), SIGNATURE_IN, SIGNATURE_OUT

### Community 54 - "theme-2-royal-gold/03-player-card/script.js"
Cohesion: 0.20
Nodes (5): CONFIG, renderPlayer(), renderTiers(), SIGNATURE_IN, SIGNATURE_OUT

### Community 55 - "theme-2-royal-gold/04-killfeed-highlight/script.js"
Cohesion: 0.18
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 56 - "theme-4-frost/02-scoreboard/script.js"
Cohesion: 0.20
Nodes (5): CONFIG, formatTime(), renderHUD(), SIGNATURE_IN, SIGNATURE_OUT

### Community 57 - "theme-4-frost/03-player-card/script.js"
Cohesion: 0.20
Nodes (5): CONFIG, renderPlayer(), renderTiers(), SIGNATURE_IN, SIGNATURE_OUT

### Community 58 - "theme-4-frost/04-killfeed-highlight/script.js"
Cohesion: 0.18
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 59 - "theme-8-celestial-amethyst/02-scoreboard/script.js"
Cohesion: 0.20
Nodes (5): CONFIG, formatTime(), renderHUD(), SIGNATURE_IN, SIGNATURE_OUT

### Community 60 - "theme-8-celestial-amethyst/03-player-card/script.js"
Cohesion: 0.20
Nodes (5): CONFIG, renderPlayer(), renderTiers(), SIGNATURE_IN, SIGNATURE_OUT

### Community 61 - "theme-8-celestial-amethyst/04-killfeed-highlight/script.js"
Cohesion: 0.18
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 62 - "theme-ff-old-winterlands/01-match-intro/script.js"
Cohesion: 0.18
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 63 - "theme-ff-old-winterlands/03-player-card/script.js"
Cohesion: 0.18
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 64 - "theme-ff-old-winterlands/05-results-mvp/script.js"
Cohesion: 0.18
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 65 - "theme-2-royal-gold/01-match-intro/script.js"
Cohesion: 0.20
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 66 - "theme-2-royal-gold/05-results-mvp/script.js"
Cohesion: 0.20
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 67 - "theme-4-frost/01-match-intro/script.js"
Cohesion: 0.20
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 68 - "theme-4-frost/05-results-mvp/script.js"
Cohesion: 0.20
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 69 - "theme-8-celestial-amethyst/01-match-intro/script.js"
Cohesion: 0.20
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 70 - "theme-8-celestial-amethyst/05-results-mvp/script.js"
Cohesion: 0.20
Nodes (3): CONFIG, SIGNATURE_IN, SIGNATURE_OUT

### Community 71 - "design_sync.js"
Cohesion: 0.73
Nodes (5): applyDesignId(), connectStream(), fetchCurrentDesign(), isAdminLocation(), scheduleReconnect()

### Community 73 - "team_names.py"
Cohesion: 0.33
Nodes (5): _flush_block(), _derive_tag(), load_team_names(), _normalize_players(), resolve_team_identity()

### Community 74 - "import_roster.py"
Cohesion: 0.17
Nodes (8): _clean_player_token(), _extract_logo_and_clean(), _match_header_color(), _match_rgb_or_hex_color(), match_slot_color(), _normalize_logo_ref(), _parse_json_roster(), parse_roster_text()

### Community 76 - ".process_frame"
Cohesion: 0.18
Nodes (3): run_live_detector(), LiveKillDetectionPipeline, VideoSourceManager

## Knowledge Gaps
- **13 isolated node(s):** `RFC-6455`, `RFC-6455`, `Squad 3 Roster Group (Red: ?MAxx 2 kills, THE GOD07 1 kill, TP TOTAL 0 kills, YASH LIVE 0 kills)`, `Squad 5 Roster Group (Purple: MOOD6H7C9L 1 kill, ZIX!EGO_¥¥ 0 kills, Slot 3 ornate name 0 kills, CORN3V6_1N 0 kills)`, `Iconify Logos Icon Set` (+8 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 539 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`)` connect `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture` to `._ai_worker_loop`?**
  _High betweenness centrality (0.136) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `server` (e.g. with `.applyKillDelta()` and `.applyPointsDelta()`) actually correct?**
  _`server` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6455`, `RFC-6455`, `Squad 3 Roster Group (Red: ?MAxx 2 kills, THE GOD07 1 kill, TP TOTAL 0 kills, YASH LIVE 0 kills)` to the rest of the system?**
  _13 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend_team_table/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07563025210084033 - nodes in this community are weakly interconnected._
- **Are the 14 inferred relationships involving `run_live_scoreboard()` (e.g. with `_on_preview_mouse()` and `.capture_weapon_template()`) actually correct?**
  _`run_live_scoreboard()` has 14 INFERRED edges - model-reasoned connections that need verification._
- **Should `ndarray` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Should `Frontend Package & Build Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07207207207207207 - nodes in this community are weakly interconnected._