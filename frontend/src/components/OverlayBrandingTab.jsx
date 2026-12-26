import React, { useEffect, useRef, useState } from 'react';
import { adminApiFetch, adminMediaUpload, buildOverlayShareUrl, copyTextToClipboard } from '../utils/authApi';
import { buildDefaultZonePhases, computeTimerSnapshot, computeZoneSnapshot, formatMMSS } from '../utils/zoneTimer';
import StreamStartsPanel from './StreamStartsPanel';
import CastersDeskPanel from './CastersDeskPanel';
import AllTeamsPanel from './AllTeamsPanel';

function normalizeEditablePhases(phases, totalZones = 7) {
  const count = Math.max(1, Math.min(12, Number(totalZones) || 7));
  const defaults = buildDefaultZonePhases(count);
  const list = Array.isArray(phases) ? phases : [];
  return Array.from({ length: count }, (_, i) => ({
    zone: i + 1,
    delaySec: list[i]?.delaySec != null && list[i]?.delaySec !== '' ? String(list[i].delaySec) : String(defaults[i].delaySec),
    shrinkSec: list[i]?.shrinkSec != null && list[i]?.shrinkSec !== '' ? String(list[i].shrinkSec) : String(defaults[i].shrinkSec)
  }));
}

function StreamStartsControlCard({
  tournament,
  onUnauthorized,
  onTournamentUpdated,
  notify
}) {
  const ss = tournament?.streamStarts || {};
  const normalizeSource = (v) => (v === 'transparent' || v === 'local_file' ? v : 'schedule');
  const [form, setForm] = useState({
    headline: ss.headline || 'STREAM STARTS IN',
    tagline: ss.tagline || 'DROP IN SOON!',
    bgmLabel: ss.bgmLabel || 'WINTERLANDS LOBBY I',
    statusText: ss.statusText || 'STANDBY',
    squadsLabel: ss.squadsLabel || '12 SQUADS • LOBBY LIVE',
    socialsText: ss.socialsText || 'YT • IG • DISCORD',
    durationSec: String(Number(ss.durationSec) || 300),
    videoSource: normalizeSource(ss.videoSource),
    localVideoUrl: ss.localVideoUrl || '',
    localVideoName: ss.localVideoName || ''
  });
  const [busy, setBusy] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const videoInputRef = useRef(null);
  const dirtyRef = useRef(false);

  useEffect(() => {
    if (!tournament?.streamStarts || dirtyRef.current) return;
    const next = tournament.streamStarts;
    setForm({
      headline: next.headline || 'STREAM STARTS IN',
      tagline: next.tagline || 'DROP IN SOON!',
      bgmLabel: next.bgmLabel || 'WINTERLANDS LOBBY I',
      statusText: next.statusText || 'STANDBY',
      squadsLabel: next.squadsLabel || '12 SQUADS • LOBBY LIVE',
      socialsText: next.socialsText || 'YT • IG • DISCORD',
      durationSec: String(Number(next.durationSec) || 300),
      videoSource: normalizeSource(next.videoSource),
      localVideoUrl: next.localVideoUrl || '',
      localVideoName: next.localVideoName || ''
    });
  }, [tournament?.streamStarts]);

  const sendUpdate = async (action = 'save', override = {}) => {
    setBusy(action);
    try {
      const parsedDur = Math.max(10, Math.min(7200, Math.round(Number(override.durationSec ?? form.durationSec) || 300)));
      const res = await adminApiFetch(
        '/api/admin/overlays/stream-starts',
        {
          method: 'POST',
          body: JSON.stringify({
            action,
            headline: form.headline,
            tagline: form.tagline,
            bgmLabel: form.bgmLabel,
            statusText: form.statusText,
            squadsLabel: form.squadsLabel,
            socialsText: form.socialsText,
            durationSec: parsedDur,
            videoSource: override.videoSource ?? form.videoSource,
            localVideoUrl: override.localVideoUrl ?? form.localVideoUrl,
            localVideoName: override.localVideoName ?? form.localVideoName
          })
        },
        onUnauthorized
      );
      dirtyRef.current = false;
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', override.okMessage || (action === 'start' ? 'Countdown started live on OBS' : action === 'pause' ? 'Countdown paused' : action === 'reset' ? `Countdown reset to ${formatMMSS(parsedDur)}` : 'Stream Starts In panel saved'));
    } catch (err) {
      notify('err', err?.message || 'Failed to update Stream Starts In panel');
    } finally {
      setBusy('');
    }
  };

  const handleUploadLocalVideo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingVideo(true);
    try {
      const res = await adminMediaUpload(file, onUnauthorized);
      const uploadedUrl = res?.url || '';
      const uploadedName = res?.filename || res?.fileName || file.name || uploadedUrl;
      setForm((p) => ({
        ...p,
        videoSource: 'local_file',
        localVideoUrl: uploadedUrl,
        localVideoName: uploadedName
      }));
      await sendUpdate('save', {
        videoSource: 'local_file',
        localVideoUrl: uploadedUrl,
        localVideoName: uploadedName,
        okMessage: `Uploaded & pushed live: ${uploadedName}`
      });
    } catch (err) {
      notify('err', err?.message || 'Local video upload failed');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleCopy = async () => {
    const url = buildOverlayShareUrl('/?view=starting');
    const ok = await copyTextToClipboard(url);
    notify('ok', ok ? `Stream Starts In link copied: ${url}` : url);
  };

  const livePreviewState = {
    ...(tournament?.streamStarts || {}),
    ...form,
    durationSec: Math.max(10, Math.min(7200, Number(form.durationSec) || 300))
  };

  return (
    <section className="xl:col-span-2 bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-4 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-900/60 pb-2.5">
        <div>
          <h2 className="font-esports font-black text-xl uppercase tracking-wide text-amber-300">
            Stream Starts In Panel (All 10 Designs)
          </h2>
          <p className="text-[11px] text-purple-300/80">
            Full-colour painterly sketchy frame with compact centered highlights video slot (auto-switches with Design Studio).
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="px-3 py-1.5 rounded text-xs font-bold uppercase bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
        >
          Copy OBS Link (/?view=starting)
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-4 items-start">
        <div className="space-y-3 text-xs">
          {/* Timer Quick Controls */}
          <div className="bg-[#0d0521]/90 border border-purple-800/60 rounded p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-purple-200">Countdown Controls</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${ss.isRunning ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-500/50' : 'bg-purple-950 text-amber-300 border border-purple-700/60'}`}>
                {ss.isRunning ? 'Running Live' : 'Paused / Ready'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[120, 300, 600, 900].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => {
                    dirtyRef.current = true;
                    setForm((p) => ({ ...p, durationSec: String(sec) }));
                  }}
                  className={`px-2.5 py-1 rounded border text-[11px] font-mono font-bold transition ${
                    Number(form.durationSec) === sec
                      ? 'bg-amber-400 text-[#180d00] border-amber-300'
                      : 'bg-purple-950/70 text-purple-200 border-purple-800/70 hover:border-cyan-400'
                  }`}
                >
                  {sec / 60}m
                </button>
              ))}
              <input
                type="number"
                min={10}
                max={7200}
                value={form.durationSec}
                onChange={(e) => {
                  dirtyRef.current = true;
                  setForm((p) => ({ ...p, durationSec: e.target.value }));
                }}
                aria-label="Countdown Duration Seconds"
                className="w-20 px-2 py-1 rounded bg-[#090414] border border-purple-700/60 text-amber-300 font-mono text-[11px]"
              />
              <span className="self-center text-[10px] text-purple-400">sec</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => sendUpdate('start')}
                className="py-1.5 rounded font-esports font-black uppercase tracking-wider bg-emerald-500 text-[#052315] hover:brightness-110 transition disabled:opacity-60"
              >
                {busy === 'start' ? '...' : 'Start'}
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => sendUpdate('pause')}
                className="py-1.5 rounded font-esports font-black uppercase tracking-wider bg-amber-400 text-[#1e1200] hover:brightness-110 transition disabled:opacity-60"
              >
                {busy === 'pause' ? '...' : 'Pause'}
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => sendUpdate('reset')}
                className="py-1.5 rounded font-esports font-black uppercase tracking-wider bg-rose-600 text-white hover:brightness-110 transition disabled:opacity-60"
              >
                {busy === 'reset' ? '...' : 'Reset'}
              </button>
            </div>
          </div>

          {/* Highlights Video Slot Mode */}
          <div>
            <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">
              Center Highlights Video Slot
            </label>
            <select
              value={form.videoSource}
              onChange={(e) => {
                dirtyRef.current = true;
                setForm((p) => ({ ...p, videoSource: e.target.value }));
              }}
              className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white font-bold text-xs"
            >
              <option value="schedule">Use Schedule Highlights Clip (URL / YT / Upload)</option>
              <option value="local_file">Local Video Upload (PC MP4 / WebM / MOV / Image)</option>
              <option value="transparent">Transparent Cutout (Video behind OBS Source)</option>
            </select>
          </div>

          {form.videoSource === 'local_file' && (
            <div className="space-y-2 p-2.5 rounded bg-black/40 border border-dashed border-cyan-500/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-purple-200 truncate" title={form.localVideoName || form.localVideoUrl}>
                  {form.localVideoName || form.localVideoUrl || 'No local video uploaded yet'}
                </span>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {form.localVideoUrl && (
                    <button
                      type="button"
                      disabled={uploadingVideo || Boolean(busy)}
                      onClick={() => {
                        setForm((p) => ({ ...p, localVideoUrl: '', localVideoName: '' }));
                        sendUpdate('save', {
                          videoSource: 'local_file',
                          localVideoUrl: '',
                          localVideoName: '',
                          okMessage: 'Cleared uploaded video'
                        });
                      }}
                      className="px-2 py-1 rounded bg-rose-950/80 border border-rose-700/60 text-rose-200 text-[10px] font-bold uppercase hover:bg-rose-900/70"
                    >
                      Clear
                    </button>
                  )}
                  <label className="cursor-pointer px-2.5 py-1 rounded bg-cyan-500 text-black font-esports font-black text-[11px] uppercase tracking-wider hover:brightness-110">
                    {uploadingVideo ? 'UPLOADING...' : 'Choose Video'}
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/*,image/*"
                      disabled={uploadingVideo}
                      onChange={handleUploadLocalVideo}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <p className="text-[10px] text-purple-400">
                Supports MP4, WebM, MOV, PNG, JPG, WEBP, GIF (up to 150 MB). Stored on server so OBS Browser Sources play it directly, muted &amp; looped.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">Headline</label>
              <input
                type="text"
                value={form.headline}
                onChange={(e) => { dirtyRef.current = true; setForm((p) => ({ ...p, headline: e.target.value })); }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">Callout Tagline</label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => { dirtyRef.current = true; setForm((p) => ({ ...p, tagline: e.target.value })); }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">Status Badge</label>
              <input
                type="text"
                value={form.statusText}
                onChange={(e) => { dirtyRef.current = true; setForm((p) => ({ ...p, statusText: e.target.value })); }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">BGM Label</label>
              <input
                type="text"
                value={form.bgmLabel}
                onChange={(e) => { dirtyRef.current = true; setForm((p) => ({ ...p, bgmLabel: e.target.value })); }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">Squads Strip</label>
              <input
                type="text"
                value={form.squadsLabel}
                onChange={(e) => { dirtyRef.current = true; setForm((p) => ({ ...p, squadsLabel: e.target.value })); }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-purple-300 mb-1">Socials Text</label>
              <input
                type="text"
                value={form.socialsText}
                onChange={(e) => { dirtyRef.current = true; setForm((p) => ({ ...p, socialsText: e.target.value })); }}
                className="w-full px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-white"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => sendUpdate('save')}
            className="w-full py-2 rounded font-esports font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#34bce0] text-[#091c2e] hover:brightness-110 transition disabled:opacity-60"
          >
            {busy === 'save' ? 'Saving...' : 'Save Stream Starts In Settings'}
          </button>
        </div>

        {/* Live 16:9 Scaled Broadcast Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-purple-300 uppercase">
            <span>Live Broadcast Preview (1085×610)</span>
            <span>Theme: {tournament?.designTheme?.presetId || 'jolly-roger'}</span>
          </div>
          <StreamStartsPanel
            streamStarts={livePreviewState}
            schedule={tournament?.schedule || {}}
            leaderboardHeader={tournament?.leaderboard?.header || {}}
            tournamentDetails={tournament?.tournamentDetails || null}
            designPresetId={tournament?.designTheme?.presetId || ''}
          />
        </div>
      </div>

      {/* Casters Desk & All Teams Live Previews + Quick Copy Links */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pt-3 border-t border-purple-900/60">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-esports font-black text-base uppercase text-cyan-300">
                Casters Desk (Talent Desk — All 10 Designs)
              </div>
              <div className="text-[10.5px] text-purple-300/80">
                Two side-by-side 16:9 transparent OBS camera cutouts.
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const url = buildOverlayShareUrl('/?view=casters');
                const ok = await copyTextToClipboard(url);
                notify('ok', ok ? `Casters Desk link copied: ${url}` : url);
              }}
              className="px-2.5 py-1 rounded text-[11px] font-bold uppercase bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition flex-shrink-0"
            >
              Copy /?view=casters
            </button>
          </div>
          <CastersDeskPanel
            tournament={tournament}
            designPresetId={tournament?.designTheme?.presetId || ''}
            onUnauthorized={onUnauthorized}
            onTournamentUpdated={onTournamentUpdated}
            notify={notify}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-esports font-black text-base uppercase text-amber-300">
                All Teams (Teams Playing — All 10 Designs)
              </div>
              <div className="text-[10.5px] text-purple-300/80">
                4×3 slanted parallelogram showcase of all 12 teams &amp; logos.
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const url = buildOverlayShareUrl('/?view=teams');
                const ok = await copyTextToClipboard(url);
                notify('ok', ok ? `All Teams link copied: ${url}` : url);
              }}
              className="px-2.5 py-1 rounded text-[11px] font-bold uppercase bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition flex-shrink-0"
            >
              Copy /?view=teams
            </button>
          </div>
          <AllTeamsPanel
            tournament={tournament}
            designPresetId={tournament?.designTheme?.presetId || ''}
          />
        </div>
      </div>
    </section>
  );
}

export default function OverlayBrandingTab({
  tournament,
  zoneSession,
  timerSession,
  onUnauthorized,
  onTournamentUpdated,
  onZoneAction,
  onTimerAction,
  onHudAction,
  notify
}) {
  const adData = tournament?.underMapAd || {};
  const zCfg = tournament?.zoneConfig || {};

  const [adForm, setAdForm] = useState({
    companyName: adData.companyName || 'F COMMUNITY',
    companyLogo: adData.companyLogo || '',
    tournamentName: adData.tournamentName || tournament?.tournamentDetails?.name || tournament?.leaderboard?.header?.brandTitle || '',
    tournamentLogo: adData.tournamentLogo || tournament?.tournamentDetails?.logo || '',
    switchIntervalSec: String((Number(adData.switchIntervalMs) || 1500) / 1000),
    widthPx: String(Number(adData.widthPx) || 405),
    heightPx: String(Number(adData.heightPx) || 112),
    bgColor: adData.bgColor || '#8b1811',
    accentColor: adData.accentColor || '#ffc680',
    textColor: adData.textColor || '#ffffff',
    displayMode: adData.displayMode || 'rotate',
    customBannerUrl: adData.customBannerUrl || ''
  });

  const initialZoneTotal = Math.max(1, Math.min(12, Number(zCfg.totalZones || 7)));
  const [zoneTotal, setZoneTotal] = useState(String(initialZoneTotal));
  const [firstZoneAppearSec, setFirstZoneAppearSec] = useState(String(Math.max(0, Number(zCfg.firstZoneAppearSec) || 0)));
  const [zonePhases, setZonePhases] = useState(() => normalizeEditablePhases(zCfg.phases, initialZoneTotal));
  const [savingAd, setSavingAd] = useState(false);
  const [savingZone, setSavingZone] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState('');
  const [previewSlide, setPreviewSlide] = useState(0);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const companyFileRef = useRef(null);
  const tournamentFileRef = useRef(null);
  const customBannerFileRef = useRef(null);
  const adDirtyRef = useRef(false);
  const zoneDirtyRef = useRef(false);
  const lastValidTotalRef = useRef(initialZoneTotal);

  useEffect(() => {
    if (!tournament?.underMapAd || adDirtyRef.current) return;
    setAdForm({
      companyName: tournament.underMapAd.companyName || 'F COMMUNITY',
      companyLogo: tournament.underMapAd.companyLogo || '',
      tournamentName: tournament.underMapAd.tournamentName || tournament?.tournamentDetails?.name || tournament?.leaderboard?.header?.brandTitle || '',
      tournamentLogo: tournament.underMapAd.tournamentLogo || tournament?.tournamentDetails?.logo || '',
      switchIntervalSec: String((Number(tournament.underMapAd.switchIntervalMs) || 1500) / 1000),
      widthPx: String(Number(tournament.underMapAd.widthPx) || 405),
      heightPx: String(Number(tournament.underMapAd.heightPx) || 112),
      bgColor: tournament.underMapAd.bgColor || '#8b1811',
      accentColor: tournament.underMapAd.accentColor || '#ffc680',
      textColor: tournament.underMapAd.textColor || '#ffffff',
      displayMode: tournament.underMapAd.displayMode || 'rotate',
      customBannerUrl: tournament.underMapAd.customBannerUrl || ''
    });
  }, [tournament?.underMapAd, tournament?.leaderboard?.header?.brandTitle]);

  useEffect(() => {
    if (!tournament?.zoneConfig || zoneDirtyRef.current) return;
    const nextTotal = Math.max(1, Math.min(12, Number(tournament.zoneConfig.totalZones || 7)));
    lastValidTotalRef.current = nextTotal;
    setZoneTotal(String(nextTotal));
    setFirstZoneAppearSec(String(Math.max(0, Number(tournament.zoneConfig.firstZoneAppearSec) || 0)));
    setZonePhases(normalizeEditablePhases(tournament.zoneConfig.phases, nextTotal));
  }, [tournament?.zoneConfig]);

  useEffect(() => {
    const ms = Math.max(500, Math.min(15000, Math.round((Number(adForm.switchIntervalSec) || 1.5) * 1000)));
    const id = setInterval(() => setPreviewSlide((s) => (s === 0 ? 1 : 0)), ms);
    return () => clearInterval(id);
  }, [adForm.switchIntervalSec]);

  useEffect(() => {
    const id = setInterval(() => setTickNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  const buildOverlayUrl = (path) => buildOverlayShareUrl(path);

  const handleCopyLink = async (label, path) => {
    const url = buildOverlayUrl(path);
    const ok = await copyTextToClipboard(url);
    notify('ok', ok ? `${label} link copied: ${url}` : `${label}: ${url}`);
  };

  const handleLogoUpload = async (field, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingSlot(field);
    try {
      const res = await adminMediaUpload(file, onUnauthorized);
      adDirtyRef.current = true;
      setAdForm((prev) => ({ ...prev, [field]: res.url }));
      notify('ok', `Uploaded ${field === 'companyLogo' ? 'Company' : 'Tournament'} logo`);
    } catch (err) {
      notify('err', err?.message || 'Logo upload failed');
    } finally {
      setUploadingSlot('');
    }
  };

  const handleSaveAd = async (e) => {
    e.preventDefault();
    setSavingAd(true);
    try {
      const intervalMs = Math.max(500, Math.min(15000, Math.round((Number(adForm.switchIntervalSec) || 1.5) * 1000)));
      const res = await adminApiFetch(
        '/api/admin/overlays/under-map-ad',
        {
          method: 'POST',
          body: JSON.stringify({
            companyName: adForm.companyName,
            companyLogo: adForm.companyLogo,
            tournamentName: adForm.tournamentName,
            tournamentLogo: adForm.tournamentLogo,
            switchIntervalMs: intervalMs,
            widthPx: Number(adForm.widthPx) || 405,
            heightPx: Number(adForm.heightPx) || 112,
            bgColor: adForm.bgColor,
            accentColor: adForm.accentColor,
            textColor: adForm.textColor,
            displayMode: adForm.displayMode,
            customBannerUrl: adForm.customBannerUrl
          })
        },
        onUnauthorized
      );
      adDirtyRef.current = false;
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', 'Under-Map Ad banner updated & pushed live to OBS');
    } catch (err) {
      notify('err', err?.message || 'Failed to save Under-Map Ad settings');
    } finally {
      setSavingAd(false);
    }
  };

  const handleZoneTotalChange = (nextCountRaw) => {
    const cleaned = String(nextCountRaw ?? '').replace(/[^\d]/g, '');
    zoneDirtyRef.current = true;
    setZoneTotal(cleaned);
    if (cleaned === '') return;
    const parsed = Number.parseInt(cleaned, 10);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const clampedCount = Math.min(12, parsed);
    lastValidTotalRef.current = clampedCount;
    const defaults = buildDefaultZonePhases(clampedCount);
    setZonePhases((prev) =>
      Array.from({ length: Math.max(prev.length, clampedCount) }, (_, i) => ({
        zone: i + 1,
        delaySec: prev[i]?.delaySec !== undefined ? prev[i].delaySec : String(defaults[i]?.delaySec ?? 90),
        shrinkSec: prev[i]?.shrinkSec !== undefined ? prev[i].shrinkSec : String(defaults[i]?.shrinkSec ?? 30)
      }))
    );
  };

  const handlePhaseFieldChange = (idx, field, value) => {
    const cleaned = String(value ?? '').replace(/[^\d]/g, '');
    zoneDirtyRef.current = true;
    setZonePhases((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: cleaned } : row))
    );
  };

  const handleSaveZoneConfig = async () => {
    const parsedTotal = Number.parseInt(zoneTotal, 10);
    if (zoneTotal === '' || !Number.isFinite(parsedTotal) || parsedTotal < 1 || parsedTotal > 12) {
      notify('err', 'Enter Total Zones between 1 and 12 before saving');
      return;
    }
    const appearStr = String(firstZoneAppearSec ?? '').trim();
    const appearVal = appearStr === '' ? 0 : Number.parseInt(appearStr, 10);
    if (!Number.isFinite(appearVal) || appearVal < 0 || appearVal > 3600) {
      notify('err', 'Enter valid 1st Zone Appear time (0-3600 sec) before saving');
      return;
    }
    const activeRows = zonePhases.slice(0, parsedTotal);
    const validatedPhases = [];
    for (const row of activeRows) {
      const delayStr = String(row.delaySec ?? '').trim();
      const shrinkStr = String(row.shrinkSec ?? '').trim();
      const delayVal = Number.parseInt(delayStr, 10);
      const shrinkVal = Number.parseInt(shrinkStr, 10);
      if (
        delayStr === '' || shrinkStr === ''
        || !Number.isFinite(delayVal) || !Number.isFinite(shrinkVal)
        || delayVal < 1 || delayVal > 3600
        || shrinkVal < 1 || shrinkVal > 3600
      ) {
        notify('err', `Enter valid Delay & Shrink timing (1-3600 sec) for Zone ${row.zone} before saving`);
        return;
      }
      validatedPhases.push({
        zone: row.zone,
        delaySec: delayVal,
        shrinkSec: shrinkVal
      });
    }

    setSavingZone(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/zone/config',
        {
          method: 'POST',
          body: JSON.stringify({ totalZones: parsedTotal, firstZoneAppearSec: appearVal, phases: validatedPhases })
        },
        onUnauthorized
      );
      zoneDirtyRef.current = false;
      const savedTotal = Math.max(1, Math.min(12, Number(res?.zoneConfig?.totalZones || parsedTotal)));
      lastValidTotalRef.current = savedTotal;
      setZoneTotal(String(savedTotal));
      setFirstZoneAppearSec(String(Math.max(0, Number(res?.zoneConfig?.firstZoneAppearSec ?? appearVal) || 0)));
      setZonePhases(normalizeEditablePhases(res?.zoneConfig?.phases || validatedPhases, savedTotal));
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', `Safe Zone schedule saved (${savedTotal} zones)`);
    } catch (err) {
      notify('err', err?.message || 'Failed to save zone configuration');
    } finally {
      setSavingZone(false);
    }
  };

  const parsedZoneTotal = Number.parseInt(zoneTotal, 10);
  const activeZoneCount = zoneTotal !== '' && Number.isFinite(parsedZoneTotal) && parsedZoneTotal >= 1
    ? Math.min(12, parsedZoneTotal)
    : lastValidTotalRef.current;
  const visibleZonePhases = zonePhases.slice(0, activeZoneCount);
  const snap = computeZoneSnapshot(zoneSession, tournament?.zoneConfig, tickNow);
  const timerSnap = computeTimerSnapshot(timerSession, tickNow);
  const bothHudIdle = !timerSnap.active && (!zoneSession?.active || snap.phase === 'complete');

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
      {/* LEFT CARD: UNDER-MAP COMPANY <-> TOURNAMENT ADVERTISEMENT BANNER */}
      <form
        onSubmit={handleSaveAd}
        className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-4 shadow-xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-900/60 pb-3">
          <div>
            <h2 className="font-esports font-black text-xl uppercase tracking-wide text-[#F6C33B]">
              Under-Map Advertisement Loop
            </h2>
            <p className="text-xs text-purple-300/80">
              Displays below the minimap at <code className="text-cyan-300">/overlays/under_map_ad.html</code> ({adForm.widthPx || 405}×{adForm.heightPx || 112}px). Loops between Company &amp; Tournament every {adForm.switchIntervalSec || '1.5'}s.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopyLink('Under-Map Ad', '/overlays/under_map_ad.html')}
            className="px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
          >
            Copy OBS Link
          </button>
        </div>

        {/* Live Animated Mini-Preview */}
        <div className="flex flex-col items-center gap-1.5 bg-black/45 border border-purple-900/60 rounded p-3">
          <span className="text-[10px] font-mono uppercase tracking-widest text-purple-300/75">
            Live Preview ({adForm.widthPx || 405}×{adForm.heightPx || 112}px • {adForm.displayMode})
          </span>
          <div
            className="rounded-[3px] flex items-center justify-center shadow-lg overflow-hidden relative"
            style={{
              width: `${Math.min(405, Math.max(180, Number(adForm.widthPx) || 405))}px`,
              height: `${Math.min(112, Math.max(40, Number(adForm.heightPx) || 112))}px`,
              border: `1.5px solid ${adForm.accentColor || '#ffc680'}`,
              background: `linear-gradient(180deg, ${adForm.bgColor || '#8b1811'} 0%, #1a0404 100%)`
            }}
          >
            {adForm.displayMode === 'banner' && adForm.customBannerUrl ? (
              <img src={adForm.customBannerUrl} alt="Custom Ad" className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-[88%] h-[78%] rounded-[2px] flex items-center justify-center gap-2.5 px-3.5 border border-white/15"
                style={{ background: 'rgba(14, 4, 4, 0.78)' }}
              >
                {(adForm.displayMode === 'company' || (adForm.displayMode === 'rotate' && previewSlide === 0)) ? (
                  <>
                    {adForm.companyLogo ? (
                      <img src={adForm.companyLogo} alt={adForm.companyName} className="w-8 h-8 object-contain shrink-0" />
                    ) : (
                      <span className="w-7 h-7 rounded bg-amber-500/20 border border-amber-400/70 flex items-center justify-center text-[10px] font-black text-amber-300 shrink-0">
                        CO
                      </span>
                    )}
                    <span
                      className="font-esports font-black italic text-base uppercase tracking-wider text-center leading-snug px-1 break-words"
                      style={{ color: adForm.textColor || '#ffffff' }}
                    >
                      {adForm.companyName || 'F COMMUNITY'}
                    </span>
                  </>
                ) : (
                  <>
                    {adForm.tournamentLogo ? (
                      <img src={adForm.tournamentLogo} alt={adForm.tournamentName} className="w-8 h-8 object-contain shrink-0" />
                    ) : (
                      <span className="w-7 h-7 rounded bg-purple-950/90 border border-amber-400/80 flex items-center justify-center text-[10px] font-black text-[#F6C33B] shrink-0">
                        TRN
                      </span>
                    )}
                    <span
                      className="font-esports font-black italic text-base uppercase tracking-wider text-center leading-snug px-1 break-words"
                      style={{ color: adForm.textColor || '#ffffff' }}
                    >
                      {adForm.tournamentName || 'TOURNAMENT'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Slide 1: Company Brand */}
          <div className="space-y-2 bg-black/35 border border-purple-900/60 rounded p-3">
            <div className="font-bold uppercase text-amber-300 tracking-wider">Slide 1: Company / Org</div>
            <div>
              <label className="block text-[11px] text-purple-200 mb-1">Company Name</label>
              <input
                type="text"
                value={adForm.companyName}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, companyName: e.target.value }));
                }}
                placeholder="e.g. F COMMUNITY"
                className="w-full px-2.5 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-purple-200 mb-1">Company Logo URL / Upload</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={adForm.companyLogo}
                  onChange={(e) => {
                    adDirtyRef.current = true;
                    setAdForm((p) => ({ ...p, companyLogo: e.target.value }));
                  }}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-gray-200 focus:outline-none focus:border-cyan-400"
                />
                <input
                  ref={companyFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleLogoUpload('companyLogo', e)}
                />
                <button
                  type="button"
                  disabled={uploadingSlot === 'companyLogo'}
                  onClick={() => companyFileRef.current?.click()}
                  className="px-2.5 py-1.5 rounded bg-purple-900 border border-purple-600/70 text-purple-100 hover:border-cyan-400 font-bold"
                >
                  {uploadingSlot === 'companyLogo' ? '...' : 'Upload'}
                </button>
              </div>
            </div>
          </div>

          {/* Slide 2: Tournament Brand */}
          <div className="space-y-2 bg-black/35 border border-purple-900/60 rounded p-3">
            <div className="font-bold uppercase text-cyan-300 tracking-wider">Slide 2: Tournament</div>
            <div>
              <label className="block text-[11px] text-purple-200 mb-1">Tournament Name</label>
              <input
                type="text"
                value={adForm.tournamentName}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, tournamentName: e.target.value }));
                }}
                placeholder="Enter tournament name"
                className="w-full px-2.5 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="block text-[11px] text-purple-200 mb-1">Tournament Logo URL / Upload</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={adForm.tournamentLogo}
                  onChange={(e) => {
                    adDirtyRef.current = true;
                    setAdForm((p) => ({ ...p, tournamentLogo: e.target.value }));
                  }}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-gray-200 focus:outline-none focus:border-cyan-400"
                />
                <input
                  ref={tournamentFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleLogoUpload('tournamentLogo', e)}
                />
                <button
                  type="button"
                  disabled={uploadingSlot === 'tournamentLogo'}
                  onClick={() => tournamentFileRef.current?.click()}
                  className="px-2.5 py-1.5 rounded bg-purple-900 border border-purple-600/70 text-purple-100 hover:border-cyan-400 font-bold"
                >
                  {uploadingSlot === 'tournamentLogo' ? '...' : 'Upload'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Customizable Size, Colors & Display Mode */}
        <div className="bg-black/35 border border-purple-900/60 rounded p-3 space-y-2.5 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>
              <label className="block text-[10px] text-purple-200 mb-1">Display Mode</label>
              <select
                value={adForm.displayMode}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, displayMode: e.target.value }));
                }}
                className="w-full px-2 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-white"
              >
                <option value="rotate">Auto Rotate</option>
                <option value="company">Company Only</option>
                <option value="tournament">Tournament Only</option>
                <option value="banner">Custom Ad Image</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-purple-200 mb-1">Width (px)</label>
              <input
                type="number"
                min="180"
                max="900"
                value={adForm.widthPx}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, widthPx: e.target.value }));
                }}
                className="w-full px-2 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-cyan-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] text-purple-200 mb-1">Height (px)</label>
              <input
                type="number"
                min="40"
                max="300"
                value={adForm.heightPx}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, heightPx: e.target.value }));
                }}
                className="w-full px-2 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-cyan-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] text-purple-200 mb-1">BG / Accent</label>
              <div className="flex gap-1.5">
                <input
                  type="color"
                  value={adForm.bgColor}
                  onChange={(e) => {
                    adDirtyRef.current = true;
                    setAdForm((p) => ({ ...p, bgColor: e.target.value }));
                  }}
                  title="Banner Background Color"
                  className="w-full h-7 rounded bg-transparent border border-purple-700/60 cursor-pointer"
                />
                <input
                  type="color"
                  value={adForm.accentColor}
                  onChange={(e) => {
                    adDirtyRef.current = true;
                    setAdForm((p) => ({ ...p, accentColor: e.target.value }));
                  }}
                  title="Border / Accent Color"
                  className="w-full h-7 rounded bg-transparent border border-purple-700/60 cursor-pointer"
                />
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-purple-200 mb-1">Text Color</label>
              <input
                type="color"
                value={adForm.textColor}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, textColor: e.target.value }));
                }}
                title="Text Color"
                className="w-full h-7 rounded bg-transparent border border-purple-700/60 cursor-pointer"
              />
            </div>
          </div>

          {adForm.displayMode === 'banner' && (
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={adForm.customBannerUrl}
                onChange={(e) => {
                  adDirtyRef.current = true;
                  setAdForm((p) => ({ ...p, customBannerUrl: e.target.value }));
                }}
                placeholder="Full-bleed Custom Ad Image URL (/uploads/...)"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#0c051a] border border-purple-700/60 text-gray-200"
              />
              <input
                ref={customBannerFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLogoUpload('customBannerUrl', e)}
              />
              <button
                type="button"
                disabled={uploadingSlot === 'customBannerUrl'}
                onClick={() => customBannerFileRef.current?.click()}
                className="px-3 py-1.5 rounded bg-purple-900 border border-purple-600/70 text-purple-100 hover:border-cyan-400 font-bold"
              >
                {uploadingSlot === 'customBannerUrl' ? '...' : 'Upload Ad Banner'}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="flex items-center gap-2 text-xs text-purple-200">
            <span className="font-bold">Switch Interval (sec):</span>
            <input
              type="number"
              step="0.1"
              min="0.5"
              max="15"
              value={adForm.switchIntervalSec}
              onChange={(e) => {
                adDirtyRef.current = true;
                setAdForm((p) => ({ ...p, switchIntervalSec: e.target.value }));
              }}
              className="w-20 px-2 py-1 rounded bg-[#0c051a] border border-purple-700/70 text-amber-300 font-mono font-bold"
            />
          </label>

          <button
            type="submit"
            disabled={savingAd}
            className="px-4 py-2 rounded font-esports font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1a1000] hover:brightness-110 transition disabled:opacity-60"
          >
            {savingAd ? 'Saving...' : 'Save Under-Map Ad'}
          </button>
        </div>
      </form>

      {/* RIGHT CARD: TOP-BAR TIMER & SAFE ZONE COUNTER HUD */}
      <div className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-900/60 pb-3">
          <div>
            <h2 className="font-esports font-black text-xl uppercase tracking-wide text-cyan-300">
              Top-Bar Timer &amp; Safe Zone HUD
            </h2>
            <p className="text-xs text-purple-300/80">
              Top-Bar <code className="text-cyan-300">/overlays/topbar.html</code> &amp; Safe Zone <code className="text-cyan-300">/overlays/zone_status.html</code> (360×60). Control both below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleCopyLink('Spectator Top-Bar', '/overlays/topbar.html')}
              className="px-2.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
            >
              Copy Top-Bar Link
            </button>
            <button
              type="button"
              onClick={() => handleCopyLink('Safe Zone HUD', '/overlays/zone_status.html')}
              className="px-2.5 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
            >
              Copy Zone Link
            </button>
          </div>
        </div>

        {/* Live Status Banner + Unified & Individual Controls */}
        <div className="bg-black/45 border border-purple-800/70 rounded p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="px-3 py-1.5 rounded bg-[#1e0a3c] border border-purple-500/70 font-mono font-black text-xl tabular-nums text-emerald-300">
                {timerSnap.formatted}
              </div>
              <div className="px-3 py-1.5 rounded bg-[#1e0a3c] border border-purple-500/70 font-esports font-black text-xl text-white">
                {snap.currentZone} / {snap.totalZones}
              </div>
              <div className="text-xs leading-tight">
                <div className="font-bold uppercase tracking-wider text-purple-200">
                  {snap.phase === 'shrinking'
                    ? 'Safe Zone is now shrinking'
                    : snap.phase === 'appear'
                      ? `1st Safe Zone appears in ${formatMMSS(snap.phaseRemainingSec)}`
                      : snap.phase === 'delay'
                        ? `Safe Zone will shrink in ${formatMMSS(snap.phaseRemainingSec)}`
                        : snap.phase === 'complete'
                          ? 'Final Safe Zone Closed'
                          : 'Standby (Ready for Timer & Zone 1)'}
                </div>
                <div className="text-purple-300/80 font-mono">
                  Timer: <strong className={timerSnap.active ? 'text-emerald-300' : 'text-slate-300'}>{timerSnap.active ? 'RUNNING' : 'STOPPED'}</strong> • Remaining Zones: <strong className="text-amber-300">{snap.remainingZones}</strong>
                </div>
              </div>
            </div>

            {typeof onHudAction === 'function' && (
              <button
                type="button"
                onClick={() => onHudAction(bothHudIdle ? 'start' : 'reset')}
                className={`px-3.5 py-1.5 rounded text-xs font-black uppercase tracking-wider transition ${
                  bothHudIdle
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-black'
                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                }`}
              >
                {bothHudIdle ? 'Start Timer & Safe Zone' : 'Stop & Reset Both'}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-900/60 text-xs">
            {typeof onTimerAction === 'function' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase text-purple-300/80">Timer:</span>
                <button
                  type="button"
                  onClick={() => onTimerAction('start')}
                  className="px-2.5 py-1 rounded font-bold uppercase bg-emerald-900/70 hover:bg-emerald-800 border border-emerald-500/60 text-emerald-100"
                >
                  Start Timer
                </button>
                <button
                  type="button"
                  onClick={() => onTimerAction('reset')}
                  className="px-2.5 py-1 rounded font-bold uppercase bg-red-950 hover:bg-red-900 border border-red-600/60 text-red-200"
                >
                  Reset Timer
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase text-purple-300/80">Zone:</span>
              <button
                type="button"
                onClick={() => onZoneAction('start')}
                className="px-2.5 py-1 rounded font-bold uppercase bg-emerald-900/70 hover:bg-emerald-800 border border-emerald-500/60 text-emerald-100"
              >
                Start Zone
              </button>
              <button
                type="button"
                onClick={() => onZoneAction('next')}
                className="px-2.5 py-1 rounded font-bold uppercase bg-indigo-900 hover:bg-indigo-800 border border-indigo-500/60 text-indigo-100"
              >
                Next Phase
              </button>
              <button
                type="button"
                onClick={() => onZoneAction('reset')}
                className="px-2.5 py-1 rounded font-bold uppercase bg-red-950 hover:bg-red-900 border border-red-600/60 text-red-200"
              >
                Reset Zone
              </button>
            </div>
          </div>
        </div>

        {/* Zone Count & Phase Durations Table */}
        <div className="space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-purple-200 font-bold">
              <span>Total Zones in Match:</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="1-12"
                value={zoneTotal}
                onChange={(e) => handleZoneTotalChange(e.target.value)}
                className="w-16 px-2 py-1 rounded bg-[#0c051a] border border-purple-700/70 text-amber-300 font-mono font-bold placeholder:text-purple-500/60"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                zoneDirtyRef.current = true;
                lastValidTotalRef.current = activeZoneCount;
                setZoneTotal(String(activeZoneCount));
                setFirstZoneAppearSec('0');
                setZonePhases(normalizeEditablePhases(buildDefaultZonePhases(activeZoneCount), activeZoneCount));
              }}
              className="px-2.5 py-1 rounded bg-purple-900/70 border border-purple-700/60 text-purple-200 hover:border-cyan-400 font-bold"
            >
              Restore Default Timings
            </button>
          </div>

          <div className="max-h-56 overflow-y-auto border border-purple-900/60 rounded bg-black/30">
            <table className="w-full text-left font-mono">
              <thead className="bg-[#1b0c36] text-purple-200 uppercase text-[11px] sticky top-0">
                <tr>
                  <th className="px-3 py-2">Zone Phase</th>
                  <th className="px-3 py-2">Delay Time (sec)</th>
                  <th className="px-3 py-2">Shrink Duration (sec)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-950/70">
                <tr className="bg-emerald-950/20 hover:bg-emerald-950/35">
                  <td className="px-3 py-1.5 font-bold text-emerald-300">1st Zone Appear</td>
                  <td className="px-3 py-1.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="sec"
                      value={firstZoneAppearSec}
                      onChange={(e) => {
                        const cleaned = String(e.target.value ?? '').replace(/[^\d]/g, '');
                        zoneDirtyRef.current = true;
                        setFirstZoneAppearSec(cleaned);
                      }}
                      className="w-20 px-2 py-0.5 rounded bg-[#0c051a] border border-emerald-700/70 text-emerald-300 placeholder:text-purple-500/60"
                    />
                    <span className="ml-2 text-purple-300/75">
                      ({firstZoneAppearSec === '' ? '--:--' : formatMMSS(firstZoneAppearSec)})
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-purple-300/60 text-[11px]">
                    Until 1st circle appears
                  </td>
                </tr>
                {visibleZonePhases.map((row, idx) => (
                  <tr key={row.zone} className="hover:bg-purple-950/35">
                    <td className="px-3 py-1.5 font-bold text-cyan-300">Zone {row.zone}</td>
                    <td className="px-3 py-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="sec"
                        value={row.delaySec}
                        onChange={(e) => handlePhaseFieldChange(idx, 'delaySec', e.target.value)}
                        className="w-20 px-2 py-0.5 rounded bg-[#0c051a] border border-purple-800/70 text-amber-300 placeholder:text-purple-500/60"
                      />
                      <span className="ml-2 text-purple-300/75">
                        ({row.delaySec === '' ? '--:--' : formatMMSS(row.delaySec)})
                      </span>
                    </td>
                    <td className="px-3 py-1.5">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="sec"
                        value={row.shrinkSec}
                        onChange={(e) => handlePhaseFieldChange(idx, 'shrinkSec', e.target.value)}
                        className="w-20 px-2 py-0.5 rounded bg-[#0c051a] border border-purple-800/70 text-rose-300 placeholder:text-purple-500/60"
                      />
                      <span className="ml-2 text-purple-300/75">
                        ({row.shrinkSec === '' ? '--:--' : formatMMSS(row.shrinkSec)})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={savingZone}
              onClick={handleSaveZoneConfig}
              className="px-4 py-2 rounded font-esports font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#34bce0] text-[#091c2e] hover:brightness-110 transition disabled:opacity-60"
            >
              {savingZone ? 'Saving...' : 'Save Zone Timings'}
            </button>
          </div>
        </div>
      </div>

      <StreamStartsControlCard
        tournament={tournament}
        onUnauthorized={onUnauthorized}
        onTournamentUpdated={onTournamentUpdated}
        notify={notify}
      />
    </div>
  );
}

