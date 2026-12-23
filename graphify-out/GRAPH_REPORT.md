# Graph Report - live_analytics_leaderboard  (2026-12-23)

## Corpus Check
- 119 files · ~187,537 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 38 file(s) not represented in the graph (top: .css 28, (none) 4, .bat 4)

## Summary
- 1360 nodes · 2858 edges · 78 communities (53 shown, 25 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 159 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `99194565`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ScoreboardStore
- frontend_team_table/package.json
- server
- ndarray
- Frontend Package & Build Config
- server
- Stage 4: OCR & Roster-Constrained Fuzzy Matching
- server.js
- ref_react
- DarkMasker
- SQLite Kill Event Ledger
- team_names.py
- JollyRogerSchedulePoster.jsx
- ChangeGatedDetector
- TournamentStore
- time
- frontend/src/App.jsx
- .detect_weapon_slots
- React SVG Brand Asset
- Vite SVG Brand Asset
- StreamStartsActionPanel.jsx
- Free Fire World Series Live Standings HTML Entrypoint
- HP Tracker Python Dependencies (opencv-python, numpy)
- React + Vite
- frontend_4player_roster/package.json
- LeaderboardStandingsTab.jsx
- frontend_4player_roster/src/App.jsx
- SamuraiFinalPoster.jsx
- ThreadedScoreboardDetector
- ._select_roi_fitted
- calibrate_window.py
- DirectWindowCapture
- BadgeColorEngine
- Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture
- cv2
- SupabaseDataStore
- 48 Difficult Free Fire (FF) Player Names — 12 Teams
- StreamStartsPanel.jsx
- theme-ff-old-winterlands/02-scoreboard/script.js
- Free Fire World Series (FFWS) Official Points System
- HPTrackerPipeline
- theme-ff-old-winterlands/04-killfeed-highlight/script.js
- handleWsUpgrade
- launch_triple.py
- BroadcastHub
- React + Vite
- scoreboard_detector.py
- resolveStandingsLogo
- run_live_scoreboard
- import_roster.py
- pipeline.py
- syncPointsFormatIfChanged
- theme-4-frost/02-scoreboard/script.js
- theme-4-frost/03-player-card/script.js
- theme-4-frost/04-killfeed-highlight/script.js
- theme-8-celestial-amethyst/02-scoreboard/script.js
- theme-8-celestial-amethyst/03-player-card/script.js
- theme-8-celestial-amethyst/04-killfeed-highlight/script.js
- theme-ff-old-winterlands/01-match-intro/script.js
- theme-ff-old-winterlands/03-player-card/script.js
- theme-ff-old-winterlands/05-results-mvp/script.js
- _AsyncVideoFileReader
- TemporalFilter
- theme-4-frost/01-match-intro/script.js
- theme-4-frost/05-results-mvp/script.js
- theme-8-celestial-amethyst/01-match-intro/script.js
- theme-8-celestial-amethyst/05-results-mvp/script.js
- design_sync.js
- GameSchedulePoster.jsx
- AdminDashboard.jsx
- PlayerKillState

## God Nodes (most connected - your core abstractions)
1. `ThreadedScoreboardDetector` - 74 edges
2. `server` - 48 edges
3. `HPTrackerPipeline` - 44 edges
4. `resolveStandingsLogo()` - 31 edges
5. `ScoreboardStore` - 30 edges
6. `run_live_scoreboard()` - 26 edges
7. `DarkMasker` - 22 edges
8. `adminApiFetch()` - 22 edges
9. `TournamentStore` - 21 edges
10. `KillLedger` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Phase 2: Two-Layer State Merge & Instant SSE Broadcast` --references--> `broadcastState()`  [INFERRED]
  implementation_plan_auth_admin_panel_tailscale_funnel_architecture.md → server/server.js
- `ThreadedScoreboardDetector` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/scoreboard_detector.py → hp_tracker/core/hp_pipeline.py
- `_calibrate_gear()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_calibrate_hp()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_sync_roi_keys()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Six-Stage Live Esports Kill-Tracking Architecture** — plan_stage1_roster_manifest_normalization, plan_stage2_video_ingestion_roi_blueprint, plan_stage3_change_gated_row_parsing_icon_classification, plan_stage4_ocr_roster_fuzzy_matching, plan_stage5_temporal_consensus_revival_dedup, plan_stage6_event_sourced_ranking_overlay_referee [EXTRACTED 1.00]

## Communities (78 total, 25 thin omitted)

### Community 1 - "frontend_team_table/package.json"
Cohesion: 0.08
Nodes (34): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+26 more)

### Community 2 - "server"
Cohesion: 0.18
Nodes (15): authenticateAdminRequest(), checkLoginRateLimit(), checkReadAccess(), checkVisionKeyRequest(), clearLoginRateLimit(), getClientIp(), getJwtSecret(), getOverlayKey() (+7 more)

### Community 4 - "Frontend Package & Build Config"
Cohesion: 0.07
Nodes (36): dependencies, cloudflared@^0.7.3, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0 (+28 more)

### Community 5 - "server"
Cohesion: 0.11
Nodes (26): broadcastSseEvent(), broadcastTimerState(), broadcastWsMessage(), broadcastZoneState(), computeTimerState(), computeZoneState(), enqueueTeamEliminations(), _findMatchingLogoInDir() (+18 more)

### Community 6 - "Stage 4: OCR & Roster-Constrained Fuzzy Matching"
Cohesion: 0.32
Nodes (7): PandaScore Esports CV Pipeline, End-to-End 6-Stage System Architecture, Stage 1: Pre-Match Roster Manifest & Normalization, Stage 2: High-Signal Video Ingestion & ROI Blueprint, Stage 3: Change-Gated Row Parsing & Icon Classification, Stage 4: OCR & Roster-Constrained Fuzzy Matching, Stage 6: Event-Sourced Ranking Engine, OBS Overlay & Referee Fail-Safe

### Community 7 - "server.js"
Cohesion: 0.05
Nodes (37): RFC-6455, ALLOWED_LOGO_EXTS, ALLOWED_MEDIA_EXTS, detectNetworkInfo(), __dirname, DIST_PATH, elimSession, ensureFrontendBuilds() (+29 more)

### Community 8 - "ref_react"
Cohesion: 0.14
Nodes (8): getSlotBarState(), isTeamAliveOnBoard(), LeaderboardCard(), resolveTeamLogoUrl(), SvgDefs(), getRankSuffix(), ObsOverlay(), RefereePanel()

### Community 11 - "team_names.py"
Cohesion: 0.16
Nodes (10): _derive_tag(), load_team_names(), load_vision_api_key(), _normalize_players(), prompt_lobby_team_names(), push_team_names_to_server(), resolve_team_identity(), resolve_team_logo() (+2 more)

### Community 12 - "JollyRogerSchedulePoster.jsx"
Cohesion: 0.34
Nodes (14): JollyRogerHexShield(), PIRATE_CRIMSON_WOOD_BG, PIRATE_STEEL_PLANK_BG, PirateCornerRivets(), PirateCrownIcon(), PirateCutlassesSvg(), PirateHeaderSkullCrest(), PirateWavingFlagSvg() (+6 more)

### Community 14 - "TournamentStore"
Cohesion: 0.11
Nodes (24): buildDefaultCumulativeMap(), buildDefaultState(), buildDefaultStreamStarts(), buildDefaultUnderMapAd(), buildDefaultZonePhases(), CANONICAL_SLOTS, createFixtureSlot(), DEFAULT_MAPS (+16 more)

### Community 15 - "time"
Cohesion: 0.13
Nodes (5): run_live_detector(), wait_for_stream_barrier(), generate_benchmark_video(), SimulatedSpectatorFeed, VideoSourceManager

### Community 16 - "frontend/src/App.jsx"
Cohesion: 0.16
Nodes (21): AdminRoute(), AdminSessionView(), AllTeamsBroadcastRoute(), App(), CastersDeskBroadcastRoute(), ObsRoute(), PublicRoute(), resolveRouteMode() (+13 more)

### Community 21 - "StreamStartsActionPanel.jsx"
Cohesion: 0.28
Nodes (12): AllTeamsPanel(), CastersDeskPanel(), formatClock(), isImagePath(), resolveYoutubeEmbed(), StreamStartsActionPanel(), BROADCAST_SLATE_THEMES, resolveBroadcastMediaUrl() (+4 more)

### Community 22 - "Free Fire World Series Live Standings HTML Entrypoint"
Cohesion: 0.67
Nodes (3): Free Fire World Series Live Standings HTML Entrypoint, Tailwind CDN Esports Broadcast Theme Config, Frontend React + Vite Template Guide

### Community 27 - "frontend_4player_roster/package.json"
Cohesion: 0.08
Nodes (33): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+25 more)

### Community 28 - "LeaderboardStandingsTab.jsx"
Cohesion: 0.60
Nodes (5): downloadFile(), exportStandingsCsv(), LeaderboardStandingsTab(), toEmptyRosterRows(), toStandingsRowsFromLive()

### Community 29 - "frontend_4player_roster/src/App.jsx"
Cohesion: 0.13
Nodes (19): App(), buildLogoCandidates(), DEMO_LAST_4_TEAMS, deriveShortTag(), getTriangleClass(), getTriangleLabel(), resolveLogoUrl(), TeamCrestFallback() (+11 more)

### Community 30 - "SamuraiFinalPoster.jsx"
Cohesion: 0.28
Nodes (14): SAMURAI_SEIGAIHA_CRIMSON_BG, SAMURAI_SEIGAIHA_DARK_BG, SAMURAI_WASHI_GRAIN_BG, SamuraiBrushEdgeSvg(), SamuraiCornerFiligree(), SamuraiCrownIcon(), SamuraiHexShield(), getOrdinal() (+6 more)

### Community 32 - "._select_roi_fitted"
Cohesion: 0.15
Nodes (3): _clamp_pt(), _current_box(), _on_mouse()

### Community 33 - "calibrate_window.py"
Cohesion: 0.27
Nodes (9): _calibrate_gear(), _calibrate_hp(), main(), _open_window_capture(), _prompt_window_choice(), run_calibrator(), _sync_roi_keys(), _visible_windows() (+1 more)

### Community 34 - "DirectWindowCapture"
Cohesion: 0.14
Nodes (5): DirectWindowCapture, list_capturable_windows(), _cb(), _proc_basename(), _resolve_target_window_hwnd()

### Community 36 - "Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture"
Cohesion: 0.12
Nodes (15): 1. Objective, 2. System & Network Architecture (Tailscale Funnel), 3. Database Schema (MySql), 4. Backend Implementation (`server/`), 5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`), 6. Frontend UI & Admin Architecture (`frontend/`), 7. Tailscale Funnel Setup & Deployment Steps, 8. Verification Checklist (+7 more)

### Community 37 - "cv2"
Cohesion: 0.23
Nodes (8): BarAnalyzer, run_full_harness(), interactive_calibrate(), select_roi_fitted(), _box(), _on_mouse(), nothing(), run_hsv_tuner()

### Community 38 - "SupabaseDataStore"
Cohesion: 0.06
Nodes (35): bcryptjs, dotenv, jsonwebtoken, pg, ws, db, __dirname, __filename (+27 more)

### Community 39 - "48 Difficult Free Fire (FF) Player Names — 12 Teams"
Cohesion: 0.14
Nodes (13): 48 Difficult Free Fire (FF) Player Names — 12 Teams, Team 10: <img src="./logos/FX.png" alt="FX Logo" width="24" height="24" align="absmiddle" /> FX, Team 11: <img src="./logos/FL.png" alt="FL Logo" width="24" height="24" align="absmiddle" /> FL, Team 12: <img src="./logos/BRU.png" alt="BRU Logo" width="24" height="24" align="absmiddle" /> BRU, Team 1: <img src="./logos/TAG.png" alt="TAG Logo" width="24" height="24" align="absmiddle" /> TAG, Team 2: <img src="./logos/RES.png" alt="RES Logo" width="24" height="24" align="absmiddle" /> RES, Team 3: <img src="./logos/TSG.png" alt="TSG Logo" width="24" height="24" align="absmiddle" /> TSG, Team 4: <img src="./logos/TG.png" alt="TG Logo" width="24" height="24" align="absmiddle" /> TG (+5 more)

### Community 40 - "StreamStartsPanel.jsx"
Cohesion: 0.39
Nodes (8): formatCountdownParts(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed(), StreamStartsPanel(), StreamStartsSketchyPanel(), THEME_CONFIGS, ThemeSketchEmblem()

### Community 41 - "theme-ff-old-winterlands/02-scoreboard/script.js"
Cohesion: 0.18
Nodes (5): CONFIG, formatTime(), renderHUD(), SNOW_GUST_IN, SNOW_GUST_OUT

### Community 43 - "Free Fire World Series (FFWS) Official Points System"
Cohesion: 0.25
Nodes (7): 1. Match Scoring Overview, 2. Placement Points Distribution, 3. Elimination Points, 4. Scoring Example, 5. Tiebreaker Rules, 6. Grand Finals: Champion Rush Format, Free Fire World Series (FFWS) Official Points System

### Community 44 - "HPTrackerPipeline"
Cohesion: 0.09
Nodes (4): HPTrackerPipeline, run_visualizer(), interactive_plot_border(), _draw_calibration_preview()

### Community 45 - "theme-ff-old-winterlands/04-killfeed-highlight/script.js"
Cohesion: 0.17
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 46 - "handleWsUpgrade"
Cohesion: 0.29
Nodes (12): attachWsDrain(), broadcastState(), broadcastTournament(), dropWsClient(), encodeWsFrame(), getActiveEliminationState(), handleClientFrame(), handleWsUpgrade() (+4 more)

### Community 47 - "launch_triple.py"
Cohesion: 0.27
Nodes (6): _build_worker_cmd(), _is_server_healthy(), main(), _no_proxy_opener(), _reset_barrier(), default_team_names_path()

### Community 50 - "scoreboard_detector.py"
Cohesion: 0.11
Nodes (7): _find_obs_camera_index(), _get_windows_camera_names(), _is_virtual_cam_alias(), list_available_cameras(), _parse_camera_index(), _probe_camera_index(), _resolve_video_source_path()

### Community 51 - "resolveStandingsLogo"
Cohesion: 0.17
Nodes (21): CelestialAmethystFinalPoster(), CrestDiamondBadge(), CrownIcon(), DiamondMark(), padTwo(), PodiumCard(), CrestDiamondBadge(), CrownIcon() (+13 more)

### Community 53 - "import_roster.py"
Cohesion: 0.10
Nodes (15): _clean_player_token(), _closest_palette_color(), default_roster_input_dir(), _extract_logo_and_clean(), _extract_rgb_tuple(), import_roster_file(), main(), _match_rgb_or_hex_color() (+7 more)

### Community 54 - "pipeline.py"
Cohesion: 0.09
Nodes (6): ROICaptureManager, TemporalConsensusEngine, emit_kill_to_server(), load_sample_roster(), run_simulation_pipeline(), RosterMatcher

### Community 55 - "syncPointsFormatIfChanged"
Cohesion: 0.27
Nodes (10): DEFAULT_PLACEMENT_POINTS, findLatestPointsFormatFile(), isPointsFormatFilename(), parsePointsFormatText(), flushLiveStateFiles(), reloadTeamNamesIfChanged(), syncPointsFormatIfChanged(), syncRosterInputFolderIfChanged() (+2 more)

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
Cohesion: 0.42
Nodes (9): applyDesignId(), closeTransport(), connectStream(), fetchCurrentDesign(), handleGesture(), handleStreamPayload(), isAdminLocation(), scheduleReconnect() (+1 more)

### Community 72 - "GameSchedulePoster.jsx"
Cohesion: 0.36
Nodes (8): GameSchedulePoster(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed(), HyperStreetSchedulePoster(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed()

### Community 76 - "AdminDashboard.jsx"
Cohesion: 0.16
Nodes (33): ColorTeamTable(), deriveTag(), SLOT_ORDER, DesignSelectorTab(), FALLBACK_DESIGN_PRESETS, TARGET_OVERLAYS, MAP_OPTIONS, MatchScheduleTab() (+25 more)

## Knowledge Gaps
- **11 isolated node(s):** `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set`, `React Logo SVG (react.svg)`, `Vite Logo SVG (Iconify iconify--logos)` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 508 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`)` connect `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture` to `._ai_worker_loop`?**
  _High betweenness centrality (0.163) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `ThreadedScoreboardDetector` (e.g. with `_calibrate_gear()` and `_calibrate_hp()`) actually correct?**
  _`ThreadedScoreboardDetector` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend_team_table/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07563025210084033 - nodes in this community are weakly interconnected._
- **Are the 13 inferred relationships involving `server` (e.g. with `.applyKillDelta()` and `.applyPointsDelta()`) actually correct?**
  _`server` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Should `Frontend Package & Build Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07207207207207207 - nodes in this community are weakly interconnected._
- **Are the 8 inferred relationships involving `HPTrackerPipeline` (e.g. with `BarAnalyzer` and `DarkMasker`) actually correct?**
  _`HPTrackerPipeline` has 8 INFERRED edges - model-reasoned connections that need verification._