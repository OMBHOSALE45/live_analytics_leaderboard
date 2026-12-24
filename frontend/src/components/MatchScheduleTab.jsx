import React, { useEffect, useRef, useState } from 'react';
import GameSchedulePoster from './GameSchedulePoster';
import { adminApiFetch, adminMediaUpload, buildOverlayShareUrl, copyTextToClipboard } from '../utils/authApi';

const MAP_OPTIONS = ['NEXTERRA', 'KALAHARI', 'PURGATORY', 'SOLARA', 'BERMUDA', 'ALPINE'];
const STATUS_OPTIONS = ['Upcoming', 'Next Up', 'Live', 'Completed (Winner)'];

export default function MatchScheduleTab({
  liveTeams = [],
  tournament,
  availableLogos = [],
  onUnauthorized,
  onTournamentUpdated,
  notify
}) {
  const sched = tournament?.schedule || {};

  const [header, setHeader] = useState({
    brand: sched.header?.brand || tournament?.tournamentDetails?.name || '',
    title: sched.header?.title || 'GAME SCHEDULE',
    subtitle: sched.header?.subtitle || ''
  });

  const [highlightConfig, setHighlightConfig] = useState({
    mode: sched.highlightConfig?.mode || 'url',
    url: sched.highlightConfig?.url || '',
    youtubeUrl: sched.highlightConfig?.youtubeUrl || '',
    localFileUrl: sched.highlightConfig?.localFileUrl || '',
    localFileName: sched.highlightConfig?.localFileName || '',
    imageUrl: sched.highlightConfig?.imageUrl || '',
    muted: true,
    loop: true
  });

  const [totalMatches, setTotalMatches] = useState(Number(sched.totalMatches || 6));
  const [matchCountInput, setMatchCountInput] = useState(String(sched.totalMatches || 6));
  const [fixtures, setFixtures] = useState(Array.isArray(sched.fixtures) ? sched.fixtures : []);
  const [gameBadge, setGameBadge] = useState({
    mode: sched.gameBadge?.mode === 'manual' ? 'manual' : 'auto',
    gameLabel: sched.gameBadge?.gameLabel || 'GAME 1',
    mapName: sched.gameBadge?.mapName || 'BERMUDA'
  });
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [uploadingTag, setUploadingTag] = useState('');
  const [copiedObs, setCopiedObs] = useState(false);
  const [copiedBadgeObs, setCopiedBadgeObs] = useState(false);
  const clipFileInputRef = useRef(null);
  const isDirtyRef = useRef(false);
  const lastSyncedSigRef = useRef('');
  const autoSaveTimerRef = useRef(null);
  const latestDraftRef = useRef({ header, highlightConfig, totalMatches, fixtures, gameBadge });

  useEffect(() => {
    latestDraftRef.current = { header, highlightConfig, totalMatches, fixtures, gameBadge };
  }, [header, highlightConfig, totalMatches, fixtures, gameBadge]);

  // Hydrate from server ONLY on initial load or when server state genuinely changed while local draft is clean
  useEffect(() => {
    if (!tournament?.schedule) return;
    const incomingSig = JSON.stringify({
      header: sched.header || {},
      highlightConfig: sched.highlightConfig || {},
      totalMatches: sched.totalMatches || 6,
      fixtures: sched.fixtures || [],
      gameBadge: sched.gameBadge || {}
    });
    if (incomingSig === lastSyncedSigRef.current) return;
    if (isDirtyRef.current) return;

    lastSyncedSigRef.current = incomingSig;
    if (sched.header) {
      setHeader({
        brand: sched.header.brand || tournament?.tournamentDetails?.name || '',
        title: sched.header.title || 'GAME SCHEDULE',
        subtitle: sched.header.subtitle || ''
      });
    }
    if (sched.highlightConfig) {
      setHighlightConfig((prev) => ({ ...prev, ...sched.highlightConfig }));
    }
    if (sched.totalMatches) {
      const nextCount = Number(sched.totalMatches);
      setTotalMatches(nextCount);
      setMatchCountInput(String(nextCount));
    }
    if (Array.isArray(sched.fixtures)) {
      setFixtures(sched.fixtures);
    }
    if (sched.gameBadge) {
      setGameBadge({
        mode: sched.gameBadge.mode === 'manual' ? 'manual' : 'auto',
        gameLabel: sched.gameBadge.gameLabel || 'GAME 1',
        mapName: sched.gameBadge.mapName || 'BERMUDA'
      });
    }
  }, [tournament?.schedule, sched.header, sched.highlightConfig, sched.totalMatches, sched.fixtures, sched.gameBadge]);

  const persistSchedule = async (nextPayload, okText = 'Schedule & Highlights saved') => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setSaving(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/schedule',
        {
          method: 'POST',
          body: JSON.stringify(nextPayload)
        },
        onUnauthorized
      );
      const savedSched = res?.schedule || nextPayload;
      lastSyncedSigRef.current = JSON.stringify({
        header: savedSched.header || nextPayload.header,
        highlightConfig: savedSched.highlightConfig || nextPayload.highlightConfig,
        totalMatches: savedSched.totalMatches || nextPayload.totalMatches,
        fixtures: savedSched.fixtures || nextPayload.fixtures,
        gameBadge: savedSched.gameBadge || nextPayload.gameBadge || {}
      });
      isDirtyRef.current = false;
      setHasUnsavedChanges(false);
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      if (okText) notify('ok', okText);
    } catch (err) {
      notify('err', err?.message || 'Failed to save schedule');
    } finally {
      setSaving(false);
    }
  };

  const markDraftDirty = () => {
    isDirtyRef.current = true;
    setHasUnsavedChanges(true);
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      autoSaveTimerRef.current = null;
      if (isDirtyRef.current) {
        persistSchedule(latestDraftRef.current, '');
      }
    }, 650);
  };

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const handleMatchCountChange = (rawCount, fromInput = false) => {
    if (fromInput) {
      setMatchCountInput(String(rawCount));
      if (String(rawCount).trim() === '') return;
    }
    const parsed = parseInt(String(rawCount), 10);
    if (!Number.isFinite(parsed)) return;
    const count = Math.max(1, Math.min(12, parsed));
    setTotalMatches(count);
    setMatchCountInput(String(count));
    setFixtures((prev) => {
      const next = [];
      for (let i = 1; i <= count; i += 1) {
        const existing = prev[i - 1];
        if (existing) {
          next.push(existing);
        } else {
          const hour = 13 + Math.floor(((i - 1) * 45) / 60);
          const min = ((i - 1) * 45) % 60;
          next.push({
            id: `game-${i}`,
            matchNumber: i,
            label: `GAME ${i}`,
            mapName: MAP_OPTIONS[(i - 1) % MAP_OPTIONS.length],
            startTime: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')} GMT +5:30`,
            mapPhoto: '',
            status: 'Upcoming',
            winnerTeamKey: '',
            winnerName: '',
            winnerTag: '',
            winnerRegion: '',
            winnerLogo: ''
          });
        }
      }
      return next;
    });
    markDraftDirty();
  };

  const updateFixture = (idx, patch) => {
    setFixtures((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
    markDraftDirty();
  };

  const handlePickTeamWinner = (idx, colorKey) => {
    const found = liveTeams.find((t) => t.colorName === colorKey);
    if (!found) {
      updateFixture(idx, { winnerTeamKey: colorKey });
      return;
    }
    updateFixture(idx, {
      status: 'Completed (Winner)',
      winnerTeamKey: found.colorName,
      winnerName: found.name,
      winnerTag: found.clanTag || '',
      winnerLogo: found.logo || found.logoFile || ''
    });
  };

  const handleApplyLiveLeader = async (matchNumber) => {
    const topTeam =
      liveTeams.find((t) => Number(t?.placementPoints ?? t?.placementPts ?? 0) === 12)
      || liveTeams.find((t) => Number(t?.placement) === 1 || Number(t?.booyahs || 0) > 0)
      || liveTeams[0];
    if (!topTeam) {
      notify('err', 'No live leaderboard team available yet');
      return;
    }
    setSaving(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/schedule/apply-winner',
        {
          method: 'POST',
          body: JSON.stringify({
            matchNumber,
            winnerTeamKey: topTeam.colorName,
            winnerName: topTeam.name,
            winnerTag: topTeam.clanTag,
            winnerLogo: topTeam.logo || topTeam.logoFile || ''
          })
        },
        onUnauthorized
      );
      isDirtyRef.current = false;
      setHasUnsavedChanges(false);
      if (res?.schedule) {
        lastSyncedSigRef.current = JSON.stringify({
          header: res.schedule.header || {},
          highlightConfig: res.schedule.highlightConfig || {},
          totalMatches: res.schedule.totalMatches || 6,
          fixtures: res.schedule.fixtures || []
        });
      }
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', `Applied ${topTeam.name} as GAME ${matchNumber} Winner!`);
    } catch (err) {
      notify('err', err?.message || 'Failed to apply match winner');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadClipFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingTag('clip');
    try {
      const uploaded = await adminMediaUpload(file, onUnauthorized);
      const nextCfg = {
        ...highlightConfig,
        mode: 'local_file',
        localFileUrl: uploaded.url,
        localFileName: file.name
      };
      setHighlightConfig(nextCfg);
      await persistSchedule(
        { header, highlightConfig: nextCfg, totalMatches, fixtures },
        `Uploaded & saved highlight clip '${file.name}'`
      );
    } catch (err) {
      notify('err', err?.message || 'Clip upload failed');
    } finally {
      setUploadingTag('');
      if (clipFileInputRef.current) clipFileInputRef.current.value = '';
    }
  };

  const handleUploadFixtureAsset = async (idx, field, file) => {
    if (!file) return;
    setUploadingTag(`${field}-${idx}`);
    try {
      const uploaded = await adminMediaUpload(file, onUnauthorized);
      const nextFixtures = fixtures.map((f, i) =>
        i === idx ? { ...f, [field]: uploaded.url } : f
      );
      setFixtures(nextFixtures);
      await persistSchedule(
        { header, highlightConfig, totalMatches, fixtures: nextFixtures },
        `Uploaded ${field === 'mapPhoto' ? 'Map Photo' : 'Team Logo'} for GAME ${idx + 1}`
      );
    } catch (err) {
      notify('err', err?.message || 'Image upload failed');
    } finally {
      setUploadingTag('');
    }
  };

  const handleCopyObsUrl = async () => {
    const url = buildOverlayShareUrl('/?view=schedule');
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedObs(true);
      setTimeout(() => setCopiedObs(false), 2000);
      notify('ok', `Copied OBS Schedule: ${url}`);
    } else {
      notify('ok', `OBS Schedule URL: ${url}`);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[440px_minmax(0,1fr)] gap-5 items-start">
      {/* LEFT COLUMN: Block 1 (Highlights) + Block 2 (Match Fixtures & Count) */}
      <div className="space-y-4">
        {/* BLOCK 1: After-Match Display / Highlights Clips */}
        <section className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-purple-900/60 pb-2">
            <div>
              <h2 className="font-esports font-black text-xl uppercase tracking-wide text-cyan-300">
                1. After-Match Highlights Display Config
              </h2>
              <p className="text-[11px] text-purple-300/80">
                Plays muted &amp; looped in the center stage of the schedule view.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase font-bold text-purple-300 mb-1">
              Clip Source / Upload Method
            </label>
            <select
              value={highlightConfig.mode}
              onChange={(e) => {
                setHighlightConfig((c) => ({ ...c, mode: e.target.value }));
                markDraftDirty();
              }}
              className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-xs font-bold text-white focus:outline-none focus:border-cyan-400"
            >
              <option value="url">Custom Video (MP4 / WebM URL)</option>
              <option value="youtube">YouTube / Shorts / Embed URL</option>
              <option value="local_file">Local File Upload (PC Video / Image)</option>
              <option value="image">Banner / Poster Image URL</option>
              <option value="transparent">Transparent Window (OBS Scene Cutout)</option>
            </select>
          </div>

          {highlightConfig.mode === 'url' && (
            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-300 mb-1">
                Direct MP4 / WebM URL
              </label>
              <input
                type="url"
                value={highlightConfig.url || ''}
                onChange={(e) => {
                  setHighlightConfig((c) => ({ ...c, url: e.target.value }));
                  markDraftDirty();
                }}
                placeholder="https://example.com/highlights.mp4"
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          {highlightConfig.mode === 'youtube' && (
            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-300 mb-1">
                YouTube Watch / Shorts URL
              </label>
              <input
                type="url"
                value={highlightConfig.youtubeUrl || ''}
                onChange={(e) => {
                  setHighlightConfig((c) => ({ ...c, youtubeUrl: e.target.value }));
                  markDraftDirty();
                }}
                placeholder="https://youtube.com/shorts/..."
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          {highlightConfig.mode === 'local_file' && (
            <div className="space-y-2 p-3 rounded bg-black/40 border border-dashed border-cyan-500/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-purple-200 truncate">
                  {highlightConfig.localFileName || highlightConfig.localFileUrl || 'No clip uploaded yet'}
                </span>
                <label className="cursor-pointer px-3 py-1.5 rounded bg-cyan-500 text-black font-esports font-black text-xs uppercase tracking-wider hover:brightness-110 flex-shrink-0">
                  {uploadingTag === 'clip' ? 'UPLOADING...' : 'Choose Local File'}
                  <input
                    ref={clipFileInputRef}
                    type="file"
                    accept="video/*,image/*"
                    onChange={handleUploadClipFile}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-[10px] text-purple-400">
                Supports MP4, WebM, MOV, PNG, JPG, WEBP, GIF (up to 150 MB). Stored on server so OBS Browser Sources also play it smoothly.
              </p>
            </div>
          )}

          {highlightConfig.mode === 'image' && (
            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-300 mb-1">
                Poster / Highlight Image URL
              </label>
              <input
                type="url"
                value={highlightConfig.imageUrl || ''}
                onChange={(e) => {
                  setHighlightConfig((c) => ({ ...c, imageUrl: e.target.value }));
                  markDraftDirty();
                }}
                placeholder="https://example.com/after-match-banner.jpg"
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          )}

          {highlightConfig.mode === 'transparent' && (
            <div className="p-2.5 rounded bg-cyan-950/40 border border-cyan-500/40 text-[11px] text-cyan-200">
              Plays muted &amp; looped in the middle of the schedule. For local PC videos in OBS, select{' '}
              <strong>Transparent Window</strong> and layer your OBS Media Source below the Browser Source.
            </div>
          )}
        </section>

        {/* BLOCK 2: Match Count + Fixtures List */}
        <section className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-3 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-900/60 pb-2.5">
            <div>
              <h2 className="font-esports font-black text-xl uppercase tracking-wide text-[#F6C33B]">
                2. Match Fixtures ({totalMatches} Slots)
              </h2>
              <p className="text-[11px] text-purple-300/80">
                Completed matches showcase the winning team&apos;s logo &amp; name cleanly.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-purple-200 font-bold">
                <span>Matches:</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={matchCountInput}
                  onChange={(e) => handleMatchCountChange(e.target.value, true)}
                  onBlur={() => {
                    if (String(matchCountInput).trim() === '') setMatchCountInput(String(totalMatches));
                  }}
                  className="w-14 px-2 py-1 rounded bg-[#090414] border border-purple-600 text-xs font-mono font-bold text-[#F6C33B] text-center"
                />
              </label>
              <button
                type="button"
                disabled={totalMatches >= 12}
                onClick={() => handleMatchCountChange(totalMatches + 1)}
                className="px-3 py-1.5 rounded bg-[#F6C33B] text-[#1a1000] font-esports font-black text-xs uppercase tracking-wider hover:brightness-110 disabled:opacity-40"
              >
                + Add Match
              </button>
            </div>
          </div>

          {/* Schedule Header Inputs */}
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              value={header.brand}
              onChange={(e) => {
                setHeader((h) => ({ ...h, brand: e.target.value }));
                markDraftDirty();
              }}
              placeholder="Tournament Name"
              className="px-2 py-1.5 rounded bg-[#090414] border border-purple-800/70 text-[11px] text-white"
            />
            <input
              type="text"
              value={header.title}
              onChange={(e) => {
                setHeader((h) => ({ ...h, title: e.target.value }));
                markDraftDirty();
              }}
              placeholder="GAME SCHEDULE"
              className="px-2 py-1.5 rounded bg-[#090414] border border-purple-800/70 text-[11px] text-white"
            />
            <input
              type="text"
              value={header.subtitle}
              onChange={(e) => {
                setHeader((h) => ({ ...h, subtitle: e.target.value }));
                markDraftDirty();
              }}
              placeholder="Day / Week Title"
              className="px-2 py-1.5 rounded bg-[#090414] border border-purple-800/70 text-[11px] text-white"
            />
          </div>

          {/* Fixtures Accordion Cards */}
          <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
            {fixtures.map((slot, idx) => (
              <div
                key={slot.id || slot.matchNumber}
                className="rounded border border-purple-800/70 bg-[#0d061b]/95 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-esports font-black text-base uppercase text-[#F6C33B]">
                    {slot.label || `GAME ${idx + 1}`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={slot.status}
                      onChange={(e) => updateFixture(idx, { status: e.target.value })}
                      className="px-2 py-1 rounded bg-[#160a2f] border border-purple-700/70 text-[11px] font-bold text-cyan-200"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleApplyLiveLeader(slot.matchNumber)}
                      title="Fill with current Booyah / 12-Pt Winner team (or #1 Live)"
                      className="px-2 py-1 rounded bg-purple-900/80 border border-purple-600/60 text-[10px] font-bold uppercase text-amber-300 hover:border-amber-400"
                    >
                      Use Winner
                    </button>
                  </div>
                </div>

                {/* Map Name & Time */}
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    list="ff-maps-list"
                    value={slot.mapName}
                    onChange={(e) => updateFixture(idx, { mapName: e.target.value.toUpperCase() })}
                    placeholder="MAP (e.g. NEXTERRA)"
                    className="px-2.5 py-1.5 rounded bg-black/50 border border-purple-800/60 text-xs font-bold text-white"
                  />
                  <input
                    type="text"
                    value={slot.startTime}
                    onChange={(e) => updateFixture(idx, { startTime: e.target.value })}
                    placeholder="13:00 GMT +5:30"
                    className="px-2.5 py-1.5 rounded bg-black/50 border border-purple-800/60 text-xs text-purple-200"
                  />
                </div>

                {/* Map Photo URL + Upload */}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={slot.mapPhoto || ''}
                    onChange={(e) => updateFixture(idx, { mapPhoto: e.target.value })}
                    placeholder="Map Photo URL (optional)"
                    className="flex-1 px-2.5 py-1.5 rounded bg-black/50 border border-purple-800/60 text-[11px] text-gray-300"
                  />
                  <label className="cursor-pointer px-2.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] flex-shrink-0">
                    {uploadingTag === `mapPhoto-${idx}` ? '...' : 'Map Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadFixtureAsset(idx, 'mapPhoto', e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Winner Config (shown always cleanly so Completed / preset is instant) */}
                <div className="pt-1.5 border-t border-purple-900/50 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold text-purple-300">
                      Winner Details (Applied when Completed)
                    </span>
                    <select
                      value={slot.winnerTeamKey || ''}
                      onChange={(e) => handlePickTeamWinner(idx, e.target.value)}
                      className="px-2 py-0.5 rounded bg-[#160a2f] border border-purple-700/60 text-[11px] text-amber-200"
                    >
                      <option value="">-- Pick Registered Squad --</option>
                      {liveTeams.map((t) => (
                        <option key={t.colorName} value={t.colorName}>
                          {t.name} ({t.colorName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-[minmax(0,1fr)_82px_68px] gap-1.5">
                    <input
                      type="text"
                      value={slot.winnerName || ''}
                      onChange={(e) => updateFixture(idx, { winnerName: e.target.value })}
                      placeholder="Winner Team Name"
                      className="px-2 py-1 rounded bg-black/50 border border-purple-800/60 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={slot.winnerTag || ''}
                      onChange={(e) => updateFixture(idx, { winnerTag: e.target.value.toUpperCase() })}
                      placeholder="TAG"
                      className="px-2 py-1 rounded bg-black/50 border border-purple-800/60 text-xs text-amber-300 font-mono"
                    />
                    <input
                      type="text"
                      value={slot.winnerRegion || ''}
                      onChange={(e) => updateFixture(idx, { winnerRegion: e.target.value.toUpperCase() })}
                      placeholder="REG"
                      title="Optional region tag (e.g. BR, IN, ID)"
                      className="px-2 py-1 rounded bg-black/50 border border-purple-800/60 text-xs text-cyan-300 font-mono"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      list="available-logos-list"
                      value={slot.winnerLogo || ''}
                      onChange={(e) => updateFixture(idx, { winnerLogo: e.target.value })}
                      placeholder="Team Logo URL or filename (e.g. LOGOS/RES.png)"
                      className="flex-1 px-2.5 py-1.5 rounded bg-black/50 border border-purple-800/60 text-[11px] text-gray-300"
                    />
                    <label className="cursor-pointer px-2.5 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white font-bold text-[11px] flex-shrink-0">
                      {uploadingTag === `winnerLogo-${idx}` ? '...' : 'Team Logo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadFixtureAsset(idx, 'winnerLogo', e.target.files?.[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <datalist id="ff-maps-list">
            {MAP_OPTIONS.map((m) => <option key={m} value={m} />)}
          </datalist>
          <datalist id="available-logos-list">
            {availableLogos.map((l) => <option key={l.filename} value={l.url}>{l.label}</option>)}
          </datalist>

          <button
            type="button"
            disabled={saving}
            onClick={() => persistSchedule({ header, highlightConfig, totalMatches, fixtures, gameBadge })}
            className="w-full py-2.5 rounded font-esports font-black text-lg uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#27b5e8] text-[#071829] hover:brightness-110 transition shadow-lg disabled:opacity-60"
          >
            {saving
              ? 'SAVING SCHEDULE...'
              : hasUnsavedChanges
                ? 'SAVE SCHEDULE & HIGHLIGHTS (SYNCING...)'
                : 'SAVED • SCHEDULE & HIGHLIGHTS'}
          </button>
        </section>
      </div>

      {/* RIGHT COLUMN: Game & Map Badge + Live Image-2 Styled Broadcast Preview */}
      <div className="space-y-3 xl:sticky xl:top-4">
        {/* Game & Map Corner Badge Control Card */}
        {(() => {
          const activeFix = fixtures.find((f) => f.status === 'Live')
            || fixtures.find((f) => f.status === 'Next Up')
            || fixtures[0];
          const dispGame = gameBadge.mode === 'manual'
            ? (gameBadge.gameLabel || 'GAME 1')
            : (activeFix?.label || 'GAME 1');
          const dispMap = gameBadge.mode === 'manual'
            ? (gameBadge.mapName || 'BERMUDA')
            : (activeFix?.mapName || 'BERMUDA');
          const badgeObsUrl = buildOverlayShareUrl('/overlays/game_badge.html');
          return (
            <div className="bg-[#140a28]/95 border border-amber-500/40 rounded-md p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Game No. &amp; Map Corner Badge
                  </div>
                  <div className="text-[11px] text-purple-300/75">
                    Overlay: <code className="text-cyan-300">/overlays/game_badge.html</code> (500×135)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyTextToClipboard(badgeObsUrl);
                    if (ok) {
                      setCopiedBadgeObs(true);
                      setTimeout(() => setCopiedBadgeObs(false), 1800);
                      notify('ok', `Copied Game & Map Badge: ${badgeObsUrl}`);
                    } else {
                      notify('ok', badgeObsUrl);
                    }
                  }}
                  className="px-3 py-1 rounded text-xs font-bold uppercase bg-purple-950 border border-amber-400/50 text-amber-300 hover:border-amber-300 transition"
                >
                  {copiedBadgeObs ? 'Copied Badge Link!' : 'Copy Badge OBS Link'}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="px-4 py-1.5 rounded bg-gradient-to-r from-[#facc15] to-[#eab308] text-[#3a1f05] font-esports font-black italic text-lg uppercase shadow">
                  {dispGame} <span className="mx-1 text-purple-950/60">|</span> <span className="text-purple-950">{dispMap}</span>
                </div>
                <select
                  value={gameBadge.mode}
                  onChange={(e) => {
                    setGameBadge((p) => ({ ...p, mode: e.target.value }));
                    markDraftDirty();
                  }}
                  className="px-2.5 py-1.5 rounded bg-[#0c051a] border border-purple-700/70 text-xs text-white"
                >
                  <option value="auto">Auto-Follow Live / Next Up</option>
                  <option value="manual">Manual Override</option>
                </select>
                {gameBadge.mode === 'manual' && (
                  <>
                    <input
                      type="text"
                      value={gameBadge.gameLabel}
                      onChange={(e) => {
                        setGameBadge((p) => ({ ...p, gameLabel: e.target.value.toUpperCase() }));
                        markDraftDirty();
                      }}
                      placeholder="GAME 7"
                      className="w-28 px-2.5 py-1.5 rounded bg-[#0c051a] border border-purple-700/70 text-xs text-amber-300 font-bold uppercase"
                    />
                    <input
                      type="text"
                      list="ff-maps-list"
                      value={gameBadge.mapName}
                      onChange={(e) => {
                        setGameBadge((p) => ({ ...p, mapName: e.target.value.toUpperCase() }));
                        markDraftDirty();
                      }}
                      placeholder="BERMUDA"
                      className="w-32 px-2.5 py-1.5 rounded bg-[#0c051a] border border-purple-700/70 text-xs text-cyan-300 font-bold uppercase"
                    />
                  </>
                )}
              </div>
            </div>
          );
        })()}

        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#140a28]/95 border border-purple-800/60 rounded-md px-4 py-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-purple-200">
            Live Broadcast Preview ({fixtures.length} Match{fixtures.length === 1 ? '' : 'es'})
          </div>
          <button
            type="button"
            onClick={handleCopyObsUrl}
            className="px-3 py-1 rounded text-xs font-bold uppercase bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
          >
            {copiedObs ? 'Copied OBS Schedule URL!' : 'Copy OBS Link (/?view=schedule)'}
          </button>
        </div>

        <GameSchedulePoster
          header={header}
          highlightConfig={highlightConfig}
          fixtures={fixtures}
          designPresetId={tournament?.designTheme?.presetId || ''}
          tournamentDetails={tournament?.tournamentDetails || null}
        />
      </div>
    </div>
  );
}

