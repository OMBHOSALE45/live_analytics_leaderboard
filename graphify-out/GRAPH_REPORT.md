# Graph Report - live_analytics_leaderboard  (2026-12-29)

## Corpus Check
- 149 files · ~301,771 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 38 file(s) not represented in the graph (top: .css 28, (none) 4, .bat 4)

## Summary
- 1566 nodes · 3493 edges · 82 communities (52 shown, 30 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 126 edges (avg confidence: 0.86)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `85f4634b`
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
- SupabaseDataStore
- DarkMasker
- SQLite Kill Event Ledger
- ThreadedScoreboardDetector
- server
- SpectatorHudMixin
- TournamentStore
- JollyRogerFinalPoster.jsx
- ref_react
- tournamentMeta.js
- React SVG Brand Asset
- Vite SVG Brand Asset
- StreamStartsPanel.jsx
- Free Fire World Series Live Standings HTML Entrypoint
- HP Tracker Python Dependencies (opencv-python, numpy)
- React + Vite
- frontend_4player_roster/package.json
- main.py
- frontend_4player_roster/src/App.jsx
- resolveStandingsLogo
- SimulatedSpectatorFeed
- frontend_team_table/src/App.jsx
- scoreboard_detector.py
- ArmorTrackerMixin
- Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture
- cv2
- launch_triple.py
- 48 Difficult Free Fire (FF) Player Names — 12 Teams
- ._select_roi_fitted
- theme-ff-old-winterlands/02-scoreboard/script.js
- ObsOverlay.jsx
- Free Fire World Series (FFWS) Official Points System
- _draw_calibration_preview
- theme-ff-old-winterlands/04-killfeed-highlight/script.js
- handleWsUpgrade
- calibrate_window.py
- .reload_config
- React + Vite
- BroadcastHub
- _AsyncVideoFileReader
- GameSchedulePoster.jsx
- import_roster.py
- ._crop_badge_interior
- HPTrackerPipeline
- theme-4-frost/02-scoreboard/script.js
- theme-4-frost/03-player-card/script.js
- theme-4-frost/04-killfeed-highlight/script.js
- theme-8-celestial-amethyst/02-scoreboard/script.js
- theme-8-celestial-amethyst/03-player-card/script.js
- theme-8-celestial-amethyst/04-killfeed-highlight/script.js
- theme-ff-old-winterlands/01-match-intro/script.js
- theme-ff-old-winterlands/03-player-card/script.js
- theme-ff-old-winterlands/05-results-mvp/script.js
- frontend/src/App.jsx
- DirectWindowCapture
- theme-4-frost/01-match-intro/script.js
- theme-4-frost/05-results-mvp/script.js
- theme-8-celestial-amethyst/01-match-intro/script.js
- theme-8-celestial-amethyst/05-results-mvp/script.js
- design_sync.js
- broadcastEliminationQueue
- .recalibrate_left_hud
- JollyRogerSchedulePoster.jsx
- ref_react
- SamuraiFinalPoster.jsx
- spectator_hud.py

## God Nodes (most connected - your core abstractions)
1. `server` - 60 edges
2. `HPTrackerPipeline` - 43 edges
3. `resolveStandingsLogo()` - 43 edges
4. `ScoreboardStore` - 31 edges
5. `resolveTournamentBrand()` - 31 edges
6. `ThreadedScoreboardDetector` - 29 edges
7. `adminApiFetch()` - 26 edges
8. `resolveTournamentSubtitle()` - 24 edges
9. `TournamentStore` - 22 edges
10. `WeaponTrackerMixin` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Phase 2: Two-Layer State Merge & Instant SSE Broadcast` --references--> `broadcastState()`  [INFERRED]
  implementation_plan_auth_admin_panel_tailscale_funnel_architecture.md → server/server.js
- `_draw_calibration_preview()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_calibrate_gear()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `_calibrate_hp()` --uses--> `HPTrackerPipeline`  [INFERRED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py
- `run_calibrator()` --calls--> `HPTrackerPipeline`  [EXTRACTED]
  vision-engine/calibrate_window.py → hp_tracker/core/hp_pipeline.py

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Six-Stage Live Esports Kill-Tracking Architecture** — plan_stage1_roster_manifest_normalization, plan_stage2_video_ingestion_roi_blueprint, plan_stage3_change_gated_row_parsing_icon_classification, plan_stage4_ocr_roster_fuzzy_matching, plan_stage5_temporal_consensus_revival_dedup, plan_stage6_event_sourced_ranking_overlay_referee [EXTRACTED 1.00]

## Communities (82 total, 30 thin omitted)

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
Nodes (51): RFC-6455, findLatestPointsFormatFile(), isPointsFormatFilename(), parsePointsFormatText(), ALLOWED_LOGO_EXTS, ALLOWED_MEDIA_EXTS, computeZoneState(), detectNetworkInfo() (+43 more)

### Community 8 - "SupabaseDataStore"
Cohesion: 0.06
Nodes (36): bcryptjs, dotenv, jsonwebtoken, pg, ws, db, __dirname, __filename (+28 more)

### Community 11 - "ThreadedScoreboardDetector"
Cohesion: 0.10
Nodes (4): _resolve_video_source_path(), run_live_scoreboard(), ThreadedScoreboardDetector, wait_for_stream_barrier()

### Community 12 - "server"
Cohesion: 0.11
Nodes (34): broadcastEliminationQueue(), broadcastSseEvent(), broadcastTimerState(), broadcastWsMessage(), broadcastZoneState(), clearManualEliminationQueue(), computeLiveKillLeader(), dispatchNextManualElimination() (+26 more)

### Community 14 - "TournamentStore"
Cohesion: 0.11
Nodes (26): buildDayWeekTitle(), buildDefaultCumulativeMap(), buildDefaultState(), buildDefaultStreamStarts(), buildDefaultTournamentDetails(), buildDefaultUnderMapAd(), CANONICAL_SLOTS, createFixtureSlot() (+18 more)

### Community 15 - "JollyRogerFinalPoster.jsx"
Cohesion: 0.27
Nodes (11): getOrdinal(), JollyRogerFinalPoster(), JR_CHAIN_YS, JR_PLANK_YS, JrSkullEmblem(), buildBadgePath(), buildBannerPath(), isImagePath() (+3 more)

### Community 16 - "ref_react"
Cohesion: 0.12
Nodes (15): AmbientSnowDust(), BAND_CONFIGS, CastersDeskPanel(), GLOW_OPTIONS, SPEED_OPTIONS, ElectricVoltCasterDesk(), OctagonalCamFrame(), FrostCamSlot() (+7 more)

### Community 17 - "tournamentMeta.js"
Cohesion: 0.26
Nodes (17): AllTeamsPanel(), DEFAULT_SLOT_COLORS, DEFAULT_SLOT_TAGS, ElectricVoltTeamsPlaying(), StudioEyeEmblem(), COL_X, FrostIceTeamsPlaying(), ROW_Y (+9 more)

### Community 21 - "StreamStartsPanel.jsx"
Cohesion: 0.08
Nodes (48): BoundaryCometBox(), BroadcastBackdropCanvas(), BroadcastHudRules(), CornerReticles(), STAGE_BANDS, formatClock(), formatStatus(), FrostIceStartingScreen() (+40 more)

### Community 22 - "Free Fire World Series Live Standings HTML Entrypoint"
Cohesion: 0.67
Nodes (3): Free Fire World Series Live Standings HTML Entrypoint, Tailwind CDN Esports Broadcast Theme Config, Frontend React + Vite Template Guide

### Community 27 - "frontend_4player_roster/package.json"
Cohesion: 0.08
Nodes (33): dependencies, react@^19.1.1, react-dom@^19.1.1, devDependencies, eslint@^9.36.0, @eslint/js@^9.36.0, eslint-plugin-react-hooks@^5.2.0, eslint-plugin-react-refresh@^0.4.20 (+25 more)

### Community 28 - "main.py"
Cohesion: 0.05
Nodes (8): ROICaptureManager, TemporalConsensusEngine, ChangeGatedDetector, emit_kill_to_server(), load_sample_roster(), run_simulation_pipeline(), RosterMatcher, LiveKillDetectionPipeline

### Community 29 - "frontend_4player_roster/src/App.jsx"
Cohesion: 0.17
Nodes (19): App(), buildLogoCandidates(), DEMO_LAST_4_TEAMS, deriveShortTag(), getTeamKey(), getTriangleClass(), getTriangleLabel(), JollyRogerSkull() (+11 more)

### Community 30 - "resolveStandingsLogo"
Cohesion: 0.17
Nodes (25): CelestialAmethystFinalPoster(), CrestDiamondBadge(), CrownIcon(), DiamondMark(), padTwo(), PodiumCard(), CrownIcon(), ElectricVoltFinalPoster() (+17 more)

### Community 33 - "frontend_team_table/src/App.jsx"
Cohesion: 0.19
Nodes (17): App(), syncLeaderLOutline(), syncSpectatorHighlightOnly(), buildSquadState(), DEFAULT_SQUAD, getCurrentKillLeader(), getHpBarClass(), getTeamById() (+9 more)

### Community 34 - "scoreboard_detector.py"
Cohesion: 0.08
Nodes (16): CalibrationMixin, _find_obs_camera_index(), _get_windows_camera_names(), _is_virtual_cam_alias(), list_available_cameras(), list_capturable_windows(), _cb(), _proc_basename() (+8 more)

### Community 36 - "Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture"
Cohesion: 0.17
Nodes (11): 1. Objective, 2. System & Network Architecture (Tailscale Funnel), 3. Database Schema (MySql), 5. Vision Engine Updates (`vision-engine/scoreboard_detector.py`), 6. Frontend UI & Admin Architecture (`frontend/`), 7. Tailscale Funnel Setup & Deployment Steps, 8. Verification Checklist, Environment Variables (`server/.env`) (+3 more)

### Community 37 - "cv2"
Cohesion: 0.16
Nodes (8): BarAnalyzer, run_full_harness(), interactive_calibrate(), select_roi_fitted(), _box(), _on_mouse(), nothing(), run_hsv_tuner()

### Community 38 - "launch_triple.py"
Cohesion: 0.18
Nodes (12): _build_worker_cmd(), _is_server_healthy(), main(), _no_proxy_opener(), _reset_barrier(), default_team_names_path(), load_team_names(), load_vision_api_key() (+4 more)

### Community 39 - "48 Difficult Free Fire (FF) Player Names — 12 Teams"
Cohesion: 0.14
Nodes (13): 48 Difficult Free Fire (FF) Player Names — 12 Teams, Team 10: <img src="./logos/FX.png" alt="FX Logo" width="24" height="24" align="absmiddle" /> FX, Team 11: <img src="./logos/FL.png" alt="FL Logo" width="24" height="24" align="absmiddle" /> FL, Team 12: <img src="./logos/BRU.png" alt="BRU Logo" width="24" height="24" align="absmiddle" /> BRU, Team 1: <img src="./logos/TAG.png" alt="TAG Logo" width="24" height="24" align="absmiddle" /> TAG, Team 2: <img src="./logos/RES.png" alt="RES Logo" width="24" height="24" align="absmiddle" /> RES, Team 3: <img src="./logos/TSG.png" alt="TSG Logo" width="24" height="24" align="absmiddle" /> TSG, Team 4: <img src="./logos/TG.png" alt="TG Logo" width="24" height="24" align="absmiddle" /> TG (+5 more)

### Community 40 - "._select_roi_fitted"
Cohesion: 0.23
Nodes (3): _clamp_pt(), _current_box(), _on_mouse()

### Community 41 - "theme-ff-old-winterlands/02-scoreboard/script.js"
Cohesion: 0.18
Nodes (5): CONFIG, formatTime(), renderHUD(), SNOW_GUST_IN, SNOW_GUST_OUT

### Community 42 - "ObsOverlay.jsx"
Cohesion: 0.17
Nodes (14): getSlotBarState(), isTeamAliveOnBoard(), LeaderboardCard(), resolveTeamLogoUrl(), SvgDefs(), CANONICAL_SLOTS, getRankSuffix(), initialTeams (+6 more)

### Community 43 - "Free Fire World Series (FFWS) Official Points System"
Cohesion: 0.25
Nodes (7): 1. Match Scoring Overview, 2. Placement Points Distribution, 3. Elimination Points, 4. Scoring Example, 5. Tiebreaker Rules, 6. Grand Finals: Champion Rush Format, Free Fire World Series (FFWS) Official Points System

### Community 45 - "theme-ff-old-winterlands/04-killfeed-highlight/script.js"
Cohesion: 0.17
Nodes (3): CONFIG, SNOW_GUST_IN, SNOW_GUST_OUT

### Community 46 - "handleWsUpgrade"
Cohesion: 0.17
Nodes (17): 4. Backend Implementation (`server/`), Phase 1: Database & Auth Setup, Phase 2: Two-Layer State Merge & Instant SSE Broadcast, Phase 3: REST Endpoints, attachWsDrain(), broadcastState(), broadcastTournament(), computeTimerState() (+9 more)

### Community 47 - "calibrate_window.py"
Cohesion: 0.21
Nodes (8): main(), _open_window_capture(), _prompt_window_choice(), run_calibrator(), _visible_windows(), _wait_first_frame(), run_live_detector(), VideoSourceManager

### Community 52 - "GameSchedulePoster.jsx"
Cohesion: 0.17
Nodes (18): ElectricVoltScheduleAndStartPoster(), formatClock(), isImagePath(), resolveYoutubeEmbed(), cardPath(), FrostIceGameSchedule(), isImagePath(), resolveMediaUrl() (+10 more)

### Community 53 - "import_roster.py"
Cohesion: 0.11
Nodes (16): _clean_player_token(), _closest_palette_color(), default_roster_input_dir(), _extract_logo_and_clean(), _extract_rgb_tuple(), import_roster_file(), main(), _match_rgb_or_hex_color() (+8 more)

### Community 55 - "HPTrackerPipeline"
Cohesion: 0.14
Nodes (5): HPTrackerPipeline, run_visualizer(), _calibrate_gear(), _calibrate_hp(), _sync_roi_keys()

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

### Community 65 - "frontend/src/App.jsx"
Cohesion: 0.24
Nodes (16): AdminRoute(), AdminSessionView(), AllTeamsBroadcastRoute(), App(), CastersDeskBroadcastRoute(), ObsRoute(), PublicRoute(), resolveRouteMode() (+8 more)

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

### Community 72 - "broadcastEliminationQueue"
Cohesion: 0.31
Nodes (9): emitEliminationNotification(), emitForceDeadElimination(), enqueueManualElimination(), getAssignedPlacementRank(), getNextAvailablePlacementRank(), getTeamLiveElimSnapshot(), isTeamLockedDead(), removeManualElimination() (+1 more)

### Community 76 - "ref_react"
Cohesion: 0.11
Nodes (45): ColorTeamTable(), deriveTag(), SLOT_ORDER, BASIC_DESIGN_IDS, DesignSelectorTab(), FALLBACK_DESIGN_PRESETS, TARGET_OVERLAYS, downloadFile() (+37 more)

### Community 77 - "SamuraiFinalPoster.jsx"
Cohesion: 0.28
Nodes (14): SAMURAI_SEIGAIHA_CRIMSON_BG, SAMURAI_SEIGAIHA_DARK_BG, SAMURAI_WASHI_GRAIN_BG, SamuraiBrushEdgeSvg(), SamuraiCornerFiligree(), SamuraiCrownIcon(), SamuraiHexShield(), getOrdinal() (+6 more)

## Knowledge Gaps
- **11 isolated node(s):** `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set`, `React Logo SVG (react.svg)`, `Vite Logo SVG (Iconify iconify--logos)` (+6 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 563 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **30 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture` connect `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture` to `handleWsUpgrade`?**
  _High betweenness centrality (0.138) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `server` (e.g. with `.applyKillDelta()` and `.applyPointsDelta()`) actually correct?**
  _`server` has 13 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-6455`, `RFC-6455`, `Iconify Logos Icon Set` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `frontend_team_table/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07563025210084033 - nodes in this community are weakly interconnected._
- **Why does `4. Backend Implementation (`server/`)` connect `handleWsUpgrade` to `Implementation Plan: Multi-Admin Auth (MySQL), Live Admin Panel & Tailscale Funnel Architecture`?**
  _High betweenness centrality (0.138) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `HPTrackerPipeline` (e.g. with `BarAnalyzer` and `DarkMasker`) actually correct?**
  _`HPTrackerPipeline` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `Frontend Package & Build Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07207207207207207 - nodes in this community are weakly interconnected._