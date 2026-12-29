import React, { useEffect, useState } from 'react';
import { adminApiFetch, appendAuthParams, buildOverlayShareUrl, copyTextToClipboard, getApiBaseUrls, getOverlayKeyFromLocation } from '../utils/authApi';

const BASIC_DESIGN_IDS = new Set([
  'samurai',
  'theme-ff-old-winterlands',
  'vice-city',
  'hyper-street',
  'arctic-titanium'
]);

const FALLBACK_DESIGN_PRESETS = [
  {
    id: 'jolly-roger',
    name: 'Jolly Roger',
    division: 'premium',
    tagline: 'Weathered Ship Planks, Riveted Steel, Crimson Flags & Pirate Crests',
    palette: ['#181412', '#9E1B1B', '#7C756D', '#F5F2EC'],
    fonts: 'Cinzel / Barlow Condensed',
    folder: 'Built-in Jolly Roger'
  },
  {
    id: 'samurai',
    name: 'Samurai Shogunate',
    division: 'basic',
    tagline: 'Torii Crimson, Washi Parchment, Sumi-e Ink & Antique Brass',
    palette: ['#F5EBD5', '#9E1B1B', '#1B1412', '#D4AB4E'],
    fonts: 'Permanent Marker / Barlow Condensed',
    folder: 'Built-in Samurai Shogunate'
  },
  {
    id: 'theme-4-frost',
    name: 'Frost Ice Crystal',
    division: 'premium',
    tagline: 'Translucent Ice Glass, Crystalline Cyan & Sharp Facets',
    palette: ['#EBF8FF', '#023E8A', '#0096C7', '#48CAE4'],
    fonts: 'Exo 2',
    folder: 'Selected ui/theme-4-frost'
  },
  {
    id: 'theme-8-celestial-amethyst',
    name: 'Celestial Amethyst 3D',
    division: 'premium',
    tagline: 'Sculpted Astral Monolith, Peach-Gold & Glowing Amethyst',
    palette: ['#180E2E', '#7E22CE', '#B366FF', '#F7B267'],
    fonts: 'Cinzel Decorative / Plus Jakarta Sans',
    folder: 'Selected ui/theme-8-celestial-amethyst'
  },
  {
    id: 'theme-ff-old-winterlands',
    name: 'Winterlands Classic',
    division: 'basic',
    tagline: 'Snow-Capped Navy, Festive Crimson Ribbons & Fairy Gold',
    palette: ['#0C1C30', '#D92638', '#6CE5FF', '#FFB703'],
    fonts: 'Oswald / Montserrat',
    folder: 'Selected ui/theme-ff-old-winterlands'
  },
  {
    id: 'vice-city',
    name: 'Vice City Sunset 3D',
    division: 'basic',
    tagline: 'Leonida Sunset Neon, Flamingo Pink, Ocean Aqua & Miami Skyline',
    palette: ['#1F0A3E', '#FF2E97', '#FF9A44', '#00F5D4'],
    fonts: 'Teko / Bebas Neue / Pacifico',
    folder: 'Selected ui/vice-city'
  },
  {
    id: 'arctic-titanium',
    name: 'Arctic Titanium & Cryo Glass',
    division: 'basic',
    tagline: 'Brushed Chrome Bevels, Cryo Cyan Energy & Frosted Navy Glass',
    palette: ['#0B1628', '#0284C7', '#38BDF8', '#E0F2FE'],
    fonts: 'Exo 2 / Rajdhani',
    folder: 'Selected ui/arctic titanium'
  },
  {
    id: 'hyper-street',
    name: 'Hyper Street Neo-Tokyo',
    division: 'basic',
    tagline: 'High-Voltage Magenta, Arcade Yellow Cuts & Brutalist Halftone Ink',
    palette: ['#140C29', '#FF2E63', '#FFE600', '#00F5D4'],
    fonts: 'Bungee / Chakra Petch / Teko',
    folder: 'Selected ui/hyper street'
  },
  {
    id: 'electric-volt',
    name: 'Electric Volt',
    division: 'premium',
    tagline: 'Matte Charcoal (#141418), Electric Yellow (#FFE500) & Royal Cobalt (#1D52FF)',
    palette: ['#141418', '#FFE500', '#1D52FF', '#FFFFFF'],
    fonts: 'Barlow Condensed / Inter',
    folder: 'Electric Volt Spec Pack'
  },
  {
    id: 'valkyrie-aero',
    name: 'Valkyrie Aero',
    division: 'premium',
    tagline: 'Carbon Micro-Weave, Razor Crimson Aero Slash & Precision Telemetry',
    palette: ['#0A0C12', '#E11D48', '#FF2A4B', '#F8FAFC'],
    fonts: 'Barlow Condensed / Chakra Petch',
    folder: 'Selected ui/valkyrie aero'
  }
];

const TARGET_OVERLAYS = [
  { label: 'In-Game Kill Leaderboard', path: '/?obs=1' },
  { label: 'Final Standing', path: '/?view=final' },
  { label: 'Game Standing', path: '/?view=game' },
  { label: 'Match Schedule', path: '/?view=schedule' },
  { label: 'Stream Starts In', path: '/?view=starting' },
  { label: 'Casters Desk', path: '/?view=casters' },
  { label: 'All Teams', path: '/?view=teams' },
  { label: 'Map & Game Feed', path: '/?view=split', previewPath: '/split' },
  { label: 'Top-4 Roster', path: '/top4/' },
  { label: 'Spectator HP', path: '/healthbar/' },
  { label: 'Spectator Top-Bar', path: '/overlays/topbar.html' },
  { label: 'Active Player HUD', path: '/overlays/active_player.html' },
  { label: 'Under-Map Ad', path: '/overlays/under_map_ad.html' },
  { label: 'Safe Zone HUD', path: '/overlays/zone_status.html' },
  { label: 'Game & Map Badge', path: '/overlays/game_badge.html' },
  { label: 'Team Eliminated', path: '/overlays/team_eliminated.html', previewPath: '/overlays/team_eliminated.html?preview=1' },
  { label: 'Kill Leader', path: '/overlays/kill_leader.html', previewPath: '/overlays/kill_leader.html?preview=1' }
];

export default function DesignSelectorTab({
  tournament,
  onUnauthorized,
  onTournamentUpdated,
  notify
}) {
  const [presets, setPresets] = useState(FALLBACK_DESIGN_PRESETS);
  const [savingId, setSavingId] = useState('');
  const [copiedPath, setCopiedPath] = useState('');
  const activePresetId = tournament?.designTheme?.presetId || 'jolly-roger';

  useEffect(() => {
    let mounted = true;
    const overlayKey = getOverlayKeyFromLocation();
    const reqPath = appendAuthParams('/api/design', { overlayKey });
    (async () => {
      for (const url of getApiBaseUrls(reqPath)) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (!res.ok) continue;
          const json = await res.json();
          if (mounted && Array.isArray(json?.presets) && json.presets.length > 0) {
            const folderById = new Map(FALLBACK_DESIGN_PRESETS.map((p) => [p.id, p.folder]));
            setPresets(
              json.presets.map((p) => ({
                ...p,
                division: p.division || (BASIC_DESIGN_IDS.has(p.id) ? 'basic' : 'premium'),
                folder: folderById.get(p.id) || `Selected ui/${p.id}`
              }))
            );
          }
          return;
        } catch {
          // try next base URL
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleSelectDesign = async (preset) => {
    if (savingId) return;
    setSavingId(preset.id);
    try {
      const res = await adminApiFetch(
        '/api/admin/design',
        {
          method: 'POST',
          body: JSON.stringify({ presetId: preset.id })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') {
        onTournamentUpdated(res);
      }
      try { window.localStorage.setItem('ff_active_design_theme', preset.id); } catch { }
      try {
        if (typeof BroadcastChannel === 'function') {
          const bc = new BroadcastChannel('ff_design_theme');
          bc.postMessage({ presetId: preset.id });
          bc.close();
        }
      } catch { }
      notify('ok', `Applied "${preset.name}" instantly across all live overlays`);
    } catch (err) {
      notify('err', err?.message || 'Failed to switch overlay design');
    } finally {
      setSavingId('');
    }
  };

  const buildOverlayUrl = (path) => buildOverlayShareUrl(path);

  const activePreset = presets.find((p) => p.id === activePresetId) || presets[0];
  const getDivision = (p) => (p?.division ? p.division : (BASIC_DESIGN_IDS.has(p?.id) ? 'basic' : 'premium'));
  const premiumPresets = presets.filter((p) => getDivision(p) === 'premium');
  const basicPresets = presets.filter((p) => getDivision(p) === 'basic');
  const activeDivision = getDivision(activePreset);

  const renderPresetCard = (preset) => {
    const isActive = activePresetId === preset.id;
    const isBusy = savingId === preset.id;
    const isPremium = getDivision(preset) === 'premium';
    return (
      <div
        key={preset.id}
        onClick={() => handleSelectDesign(preset)}
        className={`rounded-lg border p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all shadow-xl ${isActive
            ? 'bg-[#1a0d36] border-emerald-400 ring-2 ring-emerald-400/40'
            : isPremium
              ? 'bg-[#150a2c]/95 border-amber-500/45 hover:border-amber-300/90 hover:bg-[#1e0f3d]'
              : 'bg-[#120824]/95 border-purple-800/60 hover:border-cyan-400/80 hover:bg-[#190c33]'
          }`}
      >
        {/* Title + Palette */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-esports font-black text-xl uppercase tracking-wide text-white">
                {preset.name}
              </h3>
              <span
                className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold uppercase tracking-wider ${isPremium
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                    : 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                  }`}
              >
                {isPremium ? 'Premium' : 'Basic'}
              </span>
              {isActive && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400 text-[10px] font-mono font-bold uppercase text-emerald-300">
                  Active Live
                </span>
              )}
            </div>
            <p className="text-xs text-purple-300/85 mt-0.5">{preset.tagline}</p>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0 pt-1">
            {(preset.palette || []).map((hex, i) => (
              <span
                key={i}
                title={hex}
                className="w-3.5 h-3.5 rounded-xs border border-white/30"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Scoped Live Theme Preview rendered directly via /api/design/themes.css */}
        <div
          data-design={preset.id}
          className="design-preview-scope rounded-md p-2.5 bg-black/50 border border-purple-900/50 space-y-2 overflow-hidden"
        >
          {/* Mini Leaderboard Header + 2 Rows */}
          <div className="obs-stage-frame w-full bg-[#0a0517] border border-purple-900/60 rounded-lg p-2 space-y-1.5">
            <div className="obs-banner-header w-full bg-[#14082e] border border-purple-500/50 rounded px-2 py-1 flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 flex-shrink-0" />
              <span className="obs-banner-title font-esports font-black text-amber-400 text-[11px] uppercase truncate">
                {tournament?.tournamentDetails?.name || 'TOURNAMENT FINALS'}
              </span>
            </div>

            <div className="flex items-center justify-between px-0.5">
              <div className="bg-gradient-to-r from-[#59c9ed] to-[#7ee7ff] text-[#0d2238] px-2 py-0.5 header-poly transform -skew-x-[12deg]">
                <span className="inline-block transform skew-x-[12deg] text-[9px] font-esports font-black uppercase">
                  STANDINGS
                </span>
              </div>
              <div className="bg-gradient-to-r from-[#6ce8ff] to-[#54c7ec] text-[#0c2438] px-2 py-0.5 elims-poly transform -skew-x-[14deg]">
                <span className="inline-block transform skew-x-[14deg] text-[9px] font-esports font-black uppercase">
                  ELIMS
                </span>
              </div>
            </div>

            <div className="flex items-stretch h-7">
              <div className="rank-badge is-first w-7 flex items-center justify-center skew-badge bg-gradient-to-br from-[#ffd84d] to-[#F6C33B] text-[#1b1202]">
                <span className="unskew font-esports font-black text-[11px]">1ST</span>
              </div>
              <div
                className="obs-row-body flex-1 ml-1 px-2 bg-gradient-to-r from-[#211438] to-[#120824] flex items-center justify-between border-y border-purple-900/60"
                style={{ borderLeft: '3px solid #F6C33B' }}
              >
                <span className="team-name text-white font-esports font-black text-xs uppercase">RESURRECTION</span>
                <div className="flex items-center gap-2">
                  <span className="elims-count text-amber-300 font-esports font-black text-xs tabular-nums">14</span>
                  <div className="flex gap-1">
                    <span className="elim-bar active !h-3 !w-1" />
                    <span className="elim-bar active !h-3 !w-1" />
                    <span className="elim-bar active !h-3 !w-1" />
                    <span className="elim-bar inactive !h-3 !w-1" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-stretch h-7">
              <div className="rank-badge w-7 flex items-center justify-center skew-badge bg-gradient-to-br from-[#8d5fed] to-[#7B4BE5] text-white">
                <span className="unskew font-esports font-black text-[11px]">2ND</span>
              </div>
              <div
                className="obs-row-body flex-1 ml-1 px-2 bg-gradient-to-r from-[#211438] to-[#120824] flex items-center justify-between border-y border-purple-900/60"
                style={{ borderLeft: '3px solid #0056FE' }}
              >
                <span className="team-name text-white font-esports font-black text-xs uppercase">TEAM ELITE</span>
                <div className="flex items-center gap-2">
                  <span className="elims-count text-amber-300 font-esports font-black text-xs tabular-nums">11</span>
                  <div className="flex gap-1">
                    <span className="elim-bar active !h-3 !w-1" />
                    <span className="elim-bar active !h-3 !w-1" />
                    <span className="elim-bar inactive !h-3 !w-1" />
                    <span className="elim-bar inactive !h-3 !w-1" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mini HUD Strip: Zone Pill + Corner Game Badge */}
          <div className="grid grid-cols-2 gap-2">
            <div className="zone-card h-8 px-2.5 rounded border border-purple-500/60 bg-[#1a0a36] flex items-center justify-between">
              <span className="zone-count-value text-sm font-black text-white">5 / 7</span>
              <span className="status-top text-[10px] font-bold uppercase text-purple-200">ZONE</span>
            </div>
            <div className="sched-badge-game h-8 px-2.5 rounded bg-gradient-to-r from-[#ffd84d] to-[#F6C33B] text-[#1f1200] flex items-center justify-center font-esports font-black italic text-xs uppercase">
              GAME 1 • BERMUDA
            </div>
          </div>
        </div>

        {/* Meta & Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-purple-900/50">
          <div className="text-[11px] font-mono text-purple-300/80">
            <div>Fonts: <span className="text-purple-100">{preset.fonts}</span></div>
            <div className="text-[10px] text-purple-400">{preset.folder}</div>
          </div>

          <button
            type="button"
            disabled={Boolean(savingId)}
            onClick={(e) => {
              e.stopPropagation();
              handleSelectDesign(preset);
            }}
            className={`px-3.5 py-1.5 rounded font-esports font-black text-sm uppercase tracking-wider transition ${isActive
                ? 'bg-emerald-500 text-black'
                : isPremium
                  ? 'bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1a1000] hover:brightness-110'
                  : 'bg-gradient-to-r from-[#5BE2FF] to-[#34bce0] text-[#091c2e] hover:brightness-110'
              } disabled:opacity-60`}
          >
            {isBusy ? 'Applying...' : isActive ? 'Applied' : 'Apply Design'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header Status Strip */}
      <div className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div>
          <h2 className="font-esports font-black text-2xl uppercase tracking-wide text-[#F6C33B]">
            Global Overlay Design Studio
          </h2>
          <p className="text-xs text-purple-300/85 mt-0.5">
            Select any design below to restyle <strong className="text-cyan-300">all live broadcast overlays</strong> immediately over WebSocket &amp; SSE without refreshing OBS scenes.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-black/45 border border-purple-700/60 rounded-md px-3.5 py-2">
          <div className="flex items-center gap-1">
            {(activePreset?.palette || []).map((hex, i) => (
              <span
                key={i}
                className="w-4 h-4 rounded-sm border border-white/25"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <div className="text-xs leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-mono text-purple-300">Active Global Design</span>
              <span
                className={`px-1.5 py-[1px] rounded border text-[9px] font-mono font-bold uppercase ${activeDivision === 'premium'
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                    : 'bg-cyan-500/15 border-cyan-400/60 text-cyan-200'
                  }`}
              >
                {activeDivision}
              </span>
            </div>
            <div className="font-esports font-black text-base text-emerald-300 uppercase tracking-wide">
              {activePreset?.name}
            </div>
          </div>
        </div>
      </div>

      {/* Division 1: Premium UIs */}
      <section className="space-y-3 bg-[#140a24]/80 border border-amber-500/40 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/25 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1a1000] font-esports font-black text-sm uppercase tracking-wider">
              Premium UIs
            </span>
            <h3 className="font-esports font-black text-lg uppercase tracking-wide text-amber-200">
              Signature Broadcast Themes ({premiumPresets.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-amber-300/80">
            Custom flagship broadcast layouts &amp; effects
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {premiumPresets.map(renderPresetCard)}
        </div>
      </section>

      {/* Division 2: Basic UIs */}
      <section className="space-y-3 bg-[#100820]/80 border border-cyan-500/35 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 pb-2.5">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-0.5 rounded bg-gradient-to-r from-[#5BE2FF] to-[#34bce0] text-[#091c2e] font-esports font-black text-sm uppercase tracking-wider">
              Basic UIs
            </span>
            <h3 className="font-esports font-black text-lg uppercase tracking-wide text-cyan-200">
              Standard Broadcast Themes ({basicPresets.length})
            </h3>
          </div>
          <span className="text-[11px] font-mono text-cyan-300/80">
            Ready-to-use classic tournament themes
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {basicPresets.map(renderPresetCard)}
        </div>
      </section>

      {/* Quick Copy Links for Every Overlay With the Active Theme */}
      <div className="bg-[#140a28]/95 border border-purple-800/60 rounded-md p-3.5 space-y-2">
        <div className="text-xs font-bold uppercase tracking-wider text-purple-200">
          Copy Overlay Links (Active Design: {activePreset?.name}):
        </div>
        <div className="flex flex-wrap gap-2">
          {TARGET_OVERLAYS.map((ov) => {
            const url = buildOverlayUrl(ov.path);
            const openUrl = buildOverlayUrl(ov.previewPath || ov.path);
            return (
              <div key={ov.path} className="inline-flex items-center rounded bg-purple-950/80 border border-purple-700/50 hover:border-cyan-400 transition overflow-hidden">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextToClipboard(url);
                    if (ok) {
                      setCopiedPath(ov.path);
                      setTimeout(() => setCopiedPath(''), 2000);
                      notify('ok', `Copied ${ov.label}: ${url}`);
                    } else {
                      notify('ok', `${ov.label}: ${url}`);
                    }
                  }}
                  title={`Click to copy: ${url}`}
                  className="px-2.5 py-1 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer transition"
                >
                  {copiedPath === ov.path ? `Copied ${ov.label}!` : `Copy ${ov.label}`}
                </button>
                <a
                  href={openUrl}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open ${ov.label} in new tab`}
                  className="px-1.5 py-1 border-l border-purple-700/50 text-xs text-purple-300 hover:text-cyan-300 transition"
                >
                  ↗
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

