# Graph Report - live_analytics_leaderboard  (2026-12-26)

## Corpus Check
- 131 files · ~197,054 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 38 file(s) not represented in the graph (top: .css 28, (none) 4, .bat 4)

## Summary
- 1437 nodes · 3089 edges · 81 communities (51 shown, 30 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 121 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `15168769`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ScoreboardStore
- frontend_team_table/package.json
- server
- KillCountEngine
- Frontend Package & Build Config
- WeaponTrackerMixin
- Stage 4: OCR & Roster-Constrained Fuzzy Matching
- server.js
- ref_react
- DarkMasker
- SQLite Kill Event Ledger
- ThreadedScoreboardDetector
- JollyRogerSchedulePoster.jsx
- SpectatorHudMixin
- TournamentStore
- ArmorTrackerMixin
- frontend/src/App.jsx
- server
- React SVG Brand Asset
- Vite SVG Brand Asset
- StreamStartsActionPanel.jsx
- Free Fire World Series Live Standings HTML Entrypoint
- HP Tracker Python Dependencies (opencv-python, numpy)
- React + Vite
- frontend_4player_roster/package.json
- BroadcastHub
- frontend_4player_roster/src/App.jsx
- SamuraiFinalPoster.jsx
- ndarray
- SimulatedSpectatorFeed
- calibrate_window.py
- scoreboard_detector.py
- OverlayDrawMixin
- Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture
- cv2
- SupabaseDataStore
- 48 Difficult Free Fire (FF) Player Names — 12 Teams
- ._select_roi_fitted
- theme-ff-old-winterlands/02-scoreboard/script.js
- run_live_scoreboard
- Free Fire World Series (FFWS) Official Points System
- HPTrackerPipeline
- theme-ff-old-winterlands/04-killfeed-highlight/script.js
- handleWsUpgrade
- DirectWindowCapture
- TemporalFilter
- React + Vite
- pipeline.py
- resolveStandingsLogo
- BadgeColorEngine
- import_roster.py
- main.py
- scoreboard_store.js
- theme-4-frost/02-scoreboard/script.js
- theme-4-frost/03-player-card/script.js
- theme-4-frost/04-killfeed-highlight/script.js
- theme-8-celestial-amethyst/02-scoreboard/script.js
- theme-8-celestial-amethyst/03-player-card/script.js
- theme-8-celestial-amethyst/04-killfeed-highlight/script.js
- theme-ff-old-winterlands/01-match-intro/script.js
- theme-ff-old-winterlands/03-player-card/script.js
- theme-ff-old-winterlands/05-results-mvp/script.js
- server/package.json
- TemporalFilter
- theme-4-frost/01-match-intro/script.js
- theme-4-frost/05-results-mvp/script.js
- theme-8-celestial-amethyst/01-match-intro/script.js
- theme-8-celestial-amethyst/05-results-mvp/script.js
- design_sync.js
- tournamentMeta.js
- ChangeGatedDetector
- db/index.js
- BarAnalyzer
- AdminDashboard.jsx
- SlotFilter
- select_roi_fitted
- LeaderboardCard.jsx

## God Nodes (most connected - your core abstractions)
1. `server` - 48 edges
2. `HPTrackerPipeline` - 43 edges
3. `resolveStandingsLogo()` - 35 edges
4. `ScoreboardStore` - 31 edges
5. `ThreadedScoreboardDetector` - 29 edges
6. `adminApiFetch()` - 24 edges
7. `TournamentStore` - 22 edges
8. `WeaponTrackerMixin` - 22 edges
9. `DarkMasker` - 22 edges
10. `SpectatorHudMixin` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Phase 2: Two-Layer State Merge & Instant SSE Broadcast` --references--> `broadcastState()`  [INFERRED]
  implementation_plan_auth_admin_panel_tailscale_funnel_architecture.md → server/server.js
- `_calibrate_gear()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_calibrate_hp()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_draw_calibration_preview()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_sync_roi_keys()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Six-Stage Live Esports Kill-Tracking Architecture** — plan_stage1_roster_manifest_normalization, plan_stage2_video_ingestion_roi_blueprint, plan_stage3_change_gated_row_parsing_icon_classification, plan_stage4_ocr_roster_fuzzy_matching, plan_stage5_temporal_consensus_revival_dedup, plan_stage6_event_sourced_ranking_overlay_referee [EXTRACTED 1.00]

## Communities (81 total, 30 thin omitted)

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
Cohesion: 0.05
Nodes (50): RFC-6455, findLatestPointsFormatFile(), isPointsFormatFilename(), parsePointsFormatText(), ALLOWED_LOGO_EXTS, ALLOWED_MEDIA_EXTS, computeZoneState(), detectNetworkInfo() (+42 more)

### Community 11 - "ThreadedScoreboardDetector"
Cohesion: 0.14
Nodes (3): ThreadedScoreboardDetector, resolve_team_logo(), resolve_team_players()

### Community 12 - "JollyRogerSchedulePoster.jsx"
Cohesion: 0.33
Nodes (15): JollyRogerHexShield(), PIRATE_CRIMSON_WOOD_BG, PIRATE_STEEL_PLANK_BG, PirateCornerRivets(), PirateCrownIcon(), PirateCutlassesSvg(), PirateHeaderSkullCrest(), PirateWavingFlagSvg() (+7 more)

### Community 14 - "TournamentStore"
Cohesion: 0.11
Nodes (25): buildDayWeekTitle(), buildDefaultCumulativeMap(), buildDefaultState(), buildDefaultStreamStarts(), buildDefaultTournamentDetails(), buildDefaultUnderMapAd(), buildDefaultZonePhases(), CANONICAL_SLOTS (+17 more)

### Community 16 - "frontend/src/App.jsx"
Cohesion: 0.19
Nodes (20): AdminRoute(), AdminSessionView(), AllTeamsBroadcastRoute(), App(), CastersDeskBroadcastRoute(), ObsRoute(), PublicRoute(), resolveRouteMode() (+12 more)

### Community 17 - "server"
Cohesion: 0.11
Nodes (23): broadcastSseEvent(), broadcastTimerState(), broadcastZoneState(), computeTimerState(), enqueueTeamEliminations(), _findMatchingLogoInDir(), getActiveEliminationState(), isAllowedCorsOrigin() (+15 more)

### Community 21 - "StreamStartsActionPanel.jsx"
Cohesion: 0.19
Nodes (17): formatClock(), isImagePath(), resolveYoutubeEmbed(), StreamStartsActionPanel(), formatCountdownParts(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed() (+9 more)

### Community 22 - "Free Fire World Series Live Standings HTML Entrypoint"
Cohesion: 0.67
Nodes (3): Free Fire World Series Live Standings HTML Entrypoint, Tailwind CDN Esports Broadcast Theme Config, Frontend React + Vite Template Guide

### Community 27 - "frontend_4player_roster/package.json"
Cohesion: 0.08
Nodes (33): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+25 more)

### Community 29 - "frontend_4player_roster/src/App.jsx"
Cohesion: 0.11
Nodes (24): App(), buildLogoCandidates(), DEMO_LAST_4_TEAMS, deriveShortTag(), getTeamKey(), getTriangleClass(), getTriangleLabel(), preloadedTop4Logos (+16 more)

### Community 30 - "SamuraiFinalPoster.jsx"
Cohesion: 0.17
Nodes (22): GameSchedulePoster(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed(), HyperStreetSchedulePoster(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed() (+14 more)

### Community 32 - "SimulatedSpectatorFeed"
Cohesion: 0.16
Nodes (4): run_live_detector(), generate_benchmark_video(), SimulatedSpectatorFeed, VideoSourceManager

### Community 33 - "calibrate_window.py"
Cohesion: 0.27
Nodes (10): _calibrate_gear(), _calibrate_hp(), _draw_calibration_preview(), main(), _open_window_capture(), _prompt_window_choice(), run_calibrator(), _sync_roi_keys() (+2 more)

### Community 34 - "scoreboard_detector.py"
Cohesion: 0.09
Nodes (12): CalibrationMixin, _find_obs_camera_index(), _get_windows_camera_names(), _is_virtual_cam_alias(), list_available_cameras(), list_capturable_windows(), _cb(), _proc_basename() (+4 more)

### Community 36 - "Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture"
Cohesion: 0.12
Nodes (15): 1. Objective, 2. System & Network Architecture (Tailscale Funnel), 3. Database Schema (MySql), 4. Backend Implementation (`server/`), 5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`), 6. Frontend UI & Admin Architecture (`frontend/`), 7. Tailscale Funnel Setup & Deployment Steps, 8. Verification Checklist (+7 more)

### Community 39 - "48 Difficult Free Fire (FF) Player Names — 12 Teams"
Cohesion: 0.14
Nodes (13): 48 Difficult Free Fire (FF) Player Names — 12 Teams, Team 10: <img src="./logos/FX.png" alt="FX Logo" width="24" height="24" align="absmiddle" /> FX, Team 11: <img src="./logos/FL.png" alt="FL Logo" width="24" height="24" align="absmiddle" /> FL, Team 12: <img src="./logos/BRU.png" alt="BRU Logo" width="24" height="24" align="absmiddle" /> BRU, Team 1: <img src="./logos/TAG.png" alt="TAG Logo" width="24" height="24" align="absmiddle" /> TAG, Team 2: <img src="./logos/RES.png" alt="RES Logo" width="24" height="24" align="absmiddle" /> RES, Team 3: <img src="./logos/TSG.png" alt="TSG Logo" width="24" height="24" align="absmiddle" /> TSG, Team 4: <img src="./logos/TG.png" alt="TG Logo" width="24" height="24" align="absmiddle" /> TG (+5 more)

### Community 40 - "._select_roi_fitted"
Cohesion: 0.23
Nodes (3): _clamp_pt(), _current_box(), _on_mouse()

### Community 41 - "theme-ff-old-winterlands/02-scoreboard/script.js"
Cohesion: 0.18
Nodes (5): CONFIG, formatTime(), renderHUD(), SNOW_GUST_IN, SNOW_GUST_OUT

### Community 42 - "run_live_scoreboard"
Cohesion: 0.09
Nodes (4): _AsyncVideoFileReader, _resolve_video_source_path(), run_live_scoreboard(), wait_for_stream_barrier()

### Community 43 - "Free Fire World Series (FFWS) Official Points System"
Cohesion: 0.25
Nodes (7): 1. Match Scoring Overview, 2. Placement Points Distribution, 3. Elimination Points, 4. Scoring Example, 5. Tiebreaker Rules, 6. Grand Finals: Champion Rush Format, Free Fire World Series (FFWS) Official Points System

### Community 45 - "theme-ff-old-winterlands/04-killfeed-highlight/script.js"
Cohesion: 0.17
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 46 - "handleWsUpgrade"
Cohesion: 0.27
Nodes (13): attachWsDrain(), broadcastState(), broadcastTournament(), broadcastWsMessage(), dropWsClient(), encodeWsFrame(), handleClientFrame(), handleWsUpgrade() (+5 more)

### Community 51 - "resolveStandingsLogo"
Cohesion: 0.22
Nodes (15): CelestialAmethystFinalPoster(), CrestDiamondBadge(), CrownIcon(), DiamondMark(), padTwo(), PodiumCard(), ComicRow(), CrownIcon() (+7 more)

### Community 53 - "import_roster.py"
Cohesion: 0.08
Nodes (28): _clean_player_token(), _closest_palette_color(), default_roster_input_dir(), _extract_logo_and_clean(), _extract_rgb_tuple(), import_roster_file(), main(), _match_rgb_or_hex_color() (+20 more)

### Community 54 - "main.py"
Cohesion: 0.11
Nodes (5): TemporalConsensusEngine, emit_kill_to_server(), load_sample_roster(), run_simulation_pipeline(), RosterMatcher

### Community 55 - "scoreboard_store.js"
Cohesion: 0.17
Nodes (9): __dirname, __filename, DEFAULT_PLACEMENT_POINTS, DEFAULT_POINTS_CONFIG, ADMIN_OVERRIDES_PATH, CANONICAL_12_SLOTS, __dirname, __filename (+1 more)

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

### Community 65 - "server/package.json"
Cohesion: 0.16
Nodes (15): dotenv, jsonwebtoken, pg, ws, dependencies, dotenv@^18.0.10, jsonwebtoken@^9.0.3, pg@^8.23.1 (+7 more)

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

### Community 72 - "tournamentMeta.js"
Cohesion: 0.22
Nodes (18): AllTeamsPanel(), BAND_CONFIGS, CastersDeskPanel(), GLOW_OPTIONS, SPEED_OPTIONS, CrestDiamondBadge(), CrownIcon(), FrostFinalPoster() (+10 more)

### Community 74 - "db/index.js"
Cohesion: 0.18
Nodes (11): bcryptjs, db, __dirname, __filename, LOCAL_FALLBACK_PATH, SCHEMA_PATH, __dirname, __filename (+3 more)

### Community 75 - "BarAnalyzer"
Cohesion: 0.22
Nodes (4): BarAnalyzer, run_full_harness(), nothing(), run_hsv_tuner()

### Community 76 - "AdminDashboard.jsx"
Cohesion: 0.13
Nodes (39): ColorTeamTable(), deriveTag(), SLOT_ORDER, DesignSelectorTab(), FALLBACK_DESIGN_PRESETS, TARGET_OVERLAYS, downloadFile(), exportStandingsCsv() (+31 more)

### Community 78 - "select_roi_fitted"
Cohesion: 0.50
Nodes (3): select_roi_fitted(), _box(), _on_mouse()

### Community 79 - "LeaderboardCard.jsx"
Cohesion: 0.39
Nodes (7): getSlotBarState(), isTeamAliveOnBoard(), LeaderboardCard(), resolveTeamLogoUrl(), CANONICAL_SLOTS, getRankSuffix(), initialTeams

## Knowledge Gaps
- **11 isolated node(s):** `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set`, `React Logo SVG (react.svg)`, `Vite Logo SVG (Iconify iconify--logos)` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 534 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **30 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`)` connect `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture` to `ThreadedScoreboardDetector`?**
  _High betweenness centrality (0.158) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `server` (e.g. with `.applyKillDelta()` and `.applyPointsDelta()`) actually correct?**
  _`server` has 13 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend_team_table/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07563025210084033 - nodes in this community are weakly interconnected._
- **Are the 7 inferred relationships involving `HPTrackerPipeline` (e.g. with `BarAnalyzer` and `DarkMasker`) actually correct?**
  _`HPTrackerPipeline` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `Frontend Package & Build Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07207207207207207 - nodes in this community are weakly interconnected._
- **Should `WeaponTrackerMixin` be split into smaller, more focused modules?**
  _Cohesion score 0.10634920634920635 - nodes in this community are weakly interconnected._