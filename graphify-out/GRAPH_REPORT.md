# Graph Report - live_analytics_leaderboard  (2026-12-18)

## Corpus Check
- 114 files · ~170,211 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 38 file(s) not represented in the graph (top: .css 28, (none) 4, .bat 4)

## Summary
- 1303 nodes · 2703 edges · 74 communities (51 shown, 23 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 157 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9b6f7ce3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- ScoreboardStore
- frontend_team_table/package.json
- server
- ndarray
- Frontend Package & Build Config
- Stage 4: OCR & Roster-Constrained Fuzzy Matching
- server.js
- ref_react
- DarkMasker
- SQLite Kill Event Ledger
- HPTrackerPipeline
- server
- .process_frame
- TournamentStore
- LiveKillDetectionPipeline
- launch_triple.py
- HPTrackerPipeline
- React SVG Brand Asset
- Vite SVG Brand Asset
- parse_roster_text
- Free Fire World Series Live Standings HTML Entrypoint
- HP Tracker Python Dependencies (opencv-python, numpy)
- React + Vite
- frontend_4player_roster/package.json
- server/package.json
- frontend_4player_roster/src/App.jsx
- resolveStandingsLogo
- .detect_weapon_slots
- run_live_scoreboard
- frontend/src/App.jsx
- DirectWindowCapture
- BadgeColorEngine
- Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture
- cv2
- db/index.js
- 48 Difficult Free Fire (FF) Player Names — 12 Teams
- SupabaseDataStore
- theme-ff-old-winterlands/02-scoreboard/script.js
- ._ai_worker_loop
- Free Fire World Series (FFWS) Official Points System
- __init__.py
- theme-ff-old-winterlands/04-killfeed-highlight/script.js
- BroadcastHub
- SamuraiSchedulePoster.jsx
- React + Vite
- scoreboard_detector.py
- CelestialAmethystFinalPoster.jsx
- AdminDashboard.jsx
- FrostFinalPoster.jsx
- ValkyrieAeroFinalPoster.jsx
- theme-4-frost/02-scoreboard/script.js
- theme-4-frost/03-player-card/script.js
- theme-4-frost/04-killfeed-highlight/script.js
- theme-8-celestial-amethyst/02-scoreboard/script.js
- theme-8-celestial-amethyst/03-player-card/script.js
- theme-8-celestial-amethyst/04-killfeed-highlight/script.js
- theme-ff-old-winterlands/01-match-intro/script.js
- theme-ff-old-winterlands/03-player-card/script.js
- theme-ff-old-winterlands/05-results-mvp/script.js
- theme-4-frost/01-match-intro/script.js
- theme-4-frost/05-results-mvp/script.js
- theme-8-celestial-amethyst/01-match-intro/script.js
- theme-8-celestial-amethyst/05-results-mvp/script.js
- design_sync.js
- BarAnalyzer
- authApi.js
- MatchScheduleTab.jsx
- LeaderboardStandingsTab.jsx

## God Nodes (most connected - your core abstractions)
1. `ThreadedScoreboardDetector` - 74 edges
2. `HPTrackerPipeline` - 44 edges
3. `server` - 42 edges
4. `ScoreboardStore` - 29 edges
5. `run_live_scoreboard()` - 26 edges
6. `resolveStandingsLogo()` - 25 edges
7. `DarkMasker` - 22 edges
8. `adminApiFetch()` - 21 edges
9. `TournamentStore` - 20 edges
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
- `_draw_calibration_preview()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Six-Stage Live Esports Kill-Tracking Architecture** — plan_stage1_roster_manifest_normalization, plan_stage2_video_ingestion_roi_blueprint, plan_stage3_change_gated_row_parsing_icon_classification, plan_stage4_ocr_roster_fuzzy_matching, plan_stage5_temporal_consensus_revival_dedup, plan_stage6_event_sourced_ranking_overlay_referee [EXTRACTED 1.00]

## Communities (74 total, 23 thin omitted)

### Community 1 - "frontend_team_table/package.json"
Cohesion: 0.08
Nodes (34): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+26 more)

### Community 2 - "server"
Cohesion: 0.23
Nodes (14): authenticateAdminRequest(), checkLoginRateLimit(), checkReadAccess(), checkVisionKeyRequest(), clearLoginRateLimit(), getClientIp(), getJwtSecret(), getOverlayKey() (+6 more)

### Community 4 - "Frontend Package & Build Config"
Cohesion: 0.07
Nodes (36): dependencies, cloudflared@^0.7.3, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0 (+28 more)

### Community 6 - "Stage 4: OCR & Roster-Constrained Fuzzy Matching"
Cohesion: 0.32
Nodes (7): PandaScore Esports CV Pipeline, End-to-End 6-Stage System Architecture, Stage 1: Pre-Match Roster Manifest & Normalization, Stage 2: High-Signal Video Ingestion & ROI Blueprint, Stage 3: Change-Gated Row Parsing & Icon Classification, Stage 4: OCR & Roster-Constrained Fuzzy Matching, Stage 6: Event-Sourced Ranking Engine, OBS Overlay & Referee Fail-Safe

### Community 7 - "server.js"
Cohesion: 0.06
Nodes (43): findLatestPointsFormatFile(), isPointsFormatFilename(), ALLOWED_LOGO_EXTS, ALLOWED_MEDIA_EXTS, broadcastState(), detectNetworkInfo(), __dirname, DIST_PATH (+35 more)

### Community 8 - "ref_react"
Cohesion: 0.14
Nodes (8): getSlotBarState(), isTeamAliveOnBoard(), LeaderboardCard(), resolveTeamLogoUrl(), SvgDefs(), getRankSuffix(), ObsOverlay(), RefereePanel()

### Community 12 - "server"
Cohesion: 0.13
Nodes (23): broadcastSseEvent(), broadcastTimerState(), broadcastTournament(), broadcastWsMessage(), broadcastZoneState(), computeTimerState(), computeZoneState(), getActiveZonePhases() (+15 more)

### Community 13 - ".process_frame"
Cohesion: 0.12
Nodes (4): ChangeGatedDetector, emit_kill_to_server(), load_sample_roster(), run_simulation_pipeline()

### Community 14 - "TournamentStore"
Cohesion: 0.13
Nodes (19): buildDefaultCumulativeMap(), buildDefaultState(), buildDefaultUnderMapAd(), buildDefaultZonePhases(), CANONICAL_SLOTS, createFixtureSlot(), DEFAULT_MAPS, DESIGN_PRESETS (+11 more)

### Community 15 - "LiveKillDetectionPipeline"
Cohesion: 0.06
Nodes (8): ROICaptureManager, TemporalConsensusEngine, run_live_detector(), RosterMatcher, LiveKillDetectionPipeline, generate_benchmark_video(), SimulatedSpectatorFeed, VideoSourceManager

### Community 16 - "launch_triple.py"
Cohesion: 0.18
Nodes (10): default_roster_input_dir(), main(), sync_roster_folder_if_changed(), _build_worker_cmd(), _is_server_healthy(), main(), _no_proxy_opener(), _reset_barrier() (+2 more)

### Community 21 - "parse_roster_text"
Cohesion: 0.10
Nodes (18): _clean_player_token(), _closest_palette_color(), _extract_logo_and_clean(), _extract_rgb_tuple(), import_roster_file(), _match_rgb_or_hex_color(), match_slot_color(), _normalize_logo_ref() (+10 more)

### Community 22 - "Free Fire World Series Live Standings HTML Entrypoint"
Cohesion: 0.67
Nodes (3): Free Fire World Series Live Standings HTML Entrypoint, Tailwind CDN Esports Broadcast Theme Config, Frontend React + Vite Template Guide

### Community 27 - "frontend_4player_roster/package.json"
Cohesion: 0.08
Nodes (33): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+25 more)

### Community 28 - "server/package.json"
Cohesion: 0.14
Nodes (17): bcryptjs, dotenv, jsonwebtoken, pg, ws, dependencies, bcryptjs@^3.0.3, dotenv@^18.0.10 (+9 more)

### Community 29 - "frontend_4player_roster/src/App.jsx"
Cohesion: 0.13
Nodes (19): App(), buildLogoCandidates(), DEMO_LAST_4_TEAMS, deriveShortTag(), getTriangleClass(), getTriangleLabel(), resolveLogoUrl(), TeamCrestFallback() (+11 more)

### Community 30 - "resolveStandingsLogo"
Cohesion: 0.23
Nodes (20): GameStandingsPoster(), getOrdinal(), ComicRow(), CrownIcon(), HyperStreetFinalPoster(), JollyRogerHexShield(), PIRATE_CRIMSON_WOOD_BG, PIRATE_STEEL_PLANK_BG (+12 more)

### Community 32 - "run_live_scoreboard"
Cohesion: 0.22
Nodes (3): _clamp_pt(), _current_box(), _on_mouse()

### Community 33 - "frontend/src/App.jsx"
Cohesion: 0.21
Nodes (12): AdminSessionView(), App(), ObsRoute(), PublicRoute(), resolveRouteMode(), ScheduleBroadcastRoute(), StandingsBroadcastRoute(), CANONICAL_SLOTS (+4 more)

### Community 34 - "DirectWindowCapture"
Cohesion: 0.11
Nodes (14): _calibrate_gear(), _calibrate_hp(), main(), _open_window_capture(), _prompt_window_choice(), run_calibrator(), _sync_roi_keys(), _visible_windows() (+6 more)

### Community 36 - "Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture"
Cohesion: 0.12
Nodes (15): 1. Objective, 2. System & Network Architecture (Tailscale Funnel), 3. Database Schema (MySql), 4. Backend Implementation (`server/`), 5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`), 6. Frontend UI & Admin Architecture (`frontend/`), 7. Tailscale Funnel Setup & Deployment Steps, 8. Verification Checklist (+7 more)

### Community 37 - "cv2"
Cohesion: 0.19
Nodes (7): interactive_calibrate(), interactive_plot_border(), select_roi_fitted(), _box(), _on_mouse(), nothing(), run_hsv_tuner()

### Community 38 - "db/index.js"
Cohesion: 0.09
Nodes (20): db, __dirname, __filename, LOCAL_FALLBACK_PATH, SCHEMA_PATH, __dirname, __filename, __dirname (+12 more)

### Community 39 - "48 Difficult Free Fire (FF) Player Names — 12 Teams"
Cohesion: 0.14
Nodes (13): 48 Difficult Free Fire (FF) Player Names — 12 Teams, Team 10: <img src="./logos/FX.png" alt="FX Logo" width="24" height="24" align="absmiddle" /> FX, Team 11: <img src="./logos/FL.png" alt="FL Logo" width="24" height="24" align="absmiddle" /> FL, Team 12: <img src="./logos/BRU.png" alt="BRU Logo" width="24" height="24" align="absmiddle" /> BRU, Team 1: <img src="./logos/TAG.png" alt="TAG Logo" width="24" height="24" align="absmiddle" /> TAG, Team 2: <img src="./logos/RES.png" alt="RES Logo" width="24" height="24" align="absmiddle" /> RES, Team 3: <img src="./logos/TSG.png" alt="TSG Logo" width="24" height="24" align="absmiddle" /> TSG, Team 4: <img src="./logos/TG.png" alt="TG Logo" width="24" height="24" align="absmiddle" /> TG (+5 more)

### Community 41 - "theme-ff-old-winterlands/02-scoreboard/script.js"
Cohesion: 0.18
Nodes (5): CONFIG, formatTime(), renderHUD(), SNOW_GUST_IN, SNOW_GUST_OUT

### Community 42 - "._ai_worker_loop"
Cohesion: 0.08
Nodes (3): resolve_team_identity(), resolve_team_logo(), resolve_team_players()

### Community 43 - "Free Fire World Series (FFWS) Official Points System"
Cohesion: 0.25
Nodes (7): 1. Match Scoring Overview, 2. Placement Points Distribution, 3. Elimination Points, 4. Scoring Example, 5. Tiebreaker Rules, 6. Grand Finals: Champion Rush Format, Free Fire World Series (FFWS) Official Points System

### Community 45 - "theme-ff-old-winterlands/04-killfeed-highlight/script.js"
Cohesion: 0.17
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 48 - "SamuraiSchedulePoster.jsx"
Cohesion: 0.28
Nodes (14): SAMURAI_SEIGAIHA_CRIMSON_BG, SAMURAI_SEIGAIHA_DARK_BG, SAMURAI_WASHI_GRAIN_BG, SamuraiBrushEdgeSvg(), SamuraiCornerFiligree(), SamuraiCrownIcon(), SamuraiHexShield(), getOrdinal() (+6 more)

### Community 50 - "scoreboard_detector.py"
Cohesion: 0.07
Nodes (11): _AsyncVideoFileReader, _find_obs_camera_index(), _get_windows_camera_names(), _is_virtual_cam_alias(), list_available_cameras(), _open_camera_capture(), _parse_camera_index(), _probe_camera_index() (+3 more)

### Community 51 - "CelestialAmethystFinalPoster.jsx"
Cohesion: 0.57
Nodes (6): CelestialAmethystFinalPoster(), CrestDiamondBadge(), CrownIcon(), DiamondMark(), padTwo(), PodiumCard()

### Community 52 - "AdminDashboard.jsx"
Cohesion: 0.27
Nodes (14): ColorTeamTable(), deriveTag(), SLOT_ORDER, OverlayBrandingTab(), AdminDashboard(), CANONICAL_COLOR_ORDER, FFWS_PLACEMENT_OPTIONS, resolveTeamLogoUrl() (+6 more)

### Community 53 - "FrostFinalPoster.jsx"
Cohesion: 0.70
Nodes (4): CrestDiamondBadge(), CrownIcon(), FrostFinalPoster(), padTwo()

### Community 55 - "ValkyrieAeroFinalPoster.jsx"
Cohesion: 0.70
Nodes (4): CrownIcon(), padTwo(), SplitHalfTable(), ValkyrieAeroFinalPoster()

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
Cohesion: 0.44
Nodes (10): applyDesignId(), closeTransport(), connectSseFallback(), connectStream(), fetchCurrentDesign(), handleGesture(), handleStreamPayload(), isAdminLocation() (+2 more)

### Community 76 - "authApi.js"
Cohesion: 0.23
Nodes (20): AdminRoute(), AdminLogin(), DesignSelectorTab(), FALLBACK_DESIGN_PRESETS, TARGET_OVERLAYS, MAP_OPTIONS, MatchScheduleTab(), STATUS_OPTIONS (+12 more)

### Community 77 - "MatchScheduleTab.jsx"
Cohesion: 0.36
Nodes (8): GameSchedulePoster(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed(), HyperStreetSchedulePoster(), isImagePath(), resolveMediaUrl(), resolveYoutubeEmbed()

### Community 80 - "LeaderboardStandingsTab.jsx"
Cohesion: 0.60
Nodes (5): downloadFile(), exportStandingsCsv(), LeaderboardStandingsTab(), toEmptyRosterRows(), toStandingsRowsFromLive()

## Knowledge Gaps
- **11 isolated node(s):** `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set`, `React Logo SVG (react.svg)`, `Vite Logo SVG (Iconify iconify--logos)` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 498 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`)` connect `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture` to `._ai_worker_loop`?**
  _High betweenness centrality (0.172) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `ThreadedScoreboardDetector` (e.g. with `_calibrate_gear()` and `_calibrate_hp()`) actually correct?**
  _`ThreadedScoreboardDetector` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend_team_table/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07563025210084033 - nodes in this community are weakly interconnected._
- **Are the 8 inferred relationships involving `HPTrackerPipeline` (e.g. with `BarAnalyzer` and `DarkMasker`) actually correct?**
  _`HPTrackerPipeline` has 8 INFERRED edges - model-reasoned connections that need verification._
- **Should `ndarray` be split into smaller, more focused modules?**
  _Cohesion score 0.14245014245014245 - nodes in this community are weakly interconnected._
- **Are the 11 inferred relationships involving `server` (e.g. with `.applyKillDelta()` and `.applyPointsDelta()`) actually correct?**
  _`server` has 11 INFERRED edges - model-reasoned connections that need verification._