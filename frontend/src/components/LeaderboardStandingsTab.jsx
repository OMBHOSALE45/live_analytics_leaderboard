import React, { useEffect, useRef, useState } from 'react';
import GameStandingsPoster from './GameStandingsPoster';
import { adminApiFetch, getOverlayKeyFromLocation } from '../utils/authApi';

function toStandingsRowsFromLive(liveTeams = []) {
  return [...liveTeams]
    .sort((a, b) => {
      const aPts = a.points ?? a.elims ?? 0;
      const bPts = b.points ?? b.elims ?? 0;
      if (bPts !== aPts) return bPts - aPts;
      const aEl = a.elims ?? a.kills ?? 0;
      const bEl = b.elims ?? b.kills ?? 0;
      if (bEl !== aEl) return bEl - aEl;
      return (b.alive ?? 0) - (a.alive ?? 0);
    })
    .map((t, idx) => ({
      ...t,
      rank: idx + 1,
      elimsPts: t.elims ?? t.kills ?? 0,
      placementPts: t.placementPoints ?? 0,
      totalPts: t.points ?? ((t.killPoints ?? t.elims ?? 0) + (t.placementPoints ?? 0)),
      booyahs: idx === 0 ? 1 : 0
    }));
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function exportStandingsCsv(report) {
  const rows = Array.isArray(report?.leaderboard) ? report.leaderboard : [];
  const header = ['Rank', 'ColorSlot', 'TeamTag', 'TeamName', 'Booyahs', 'ElimsPts', 'PlacementPts', 'TotalPts'];
  const lines = [
    header.join(','),
    ...rows.map((r, i) => [
      r.rank || i + 1,
      `"${String(r.colorName || '').replace(/"/g, '""')}"`,
      `"${String(r.clanTag || '').replace(/"/g, '""')}"`,
      `"${String(r.name || '').replace(/"/g, '""')}"`,
      r.booyahs || 0,
      r.elimsPts ?? r.elims ?? 0,
      r.placementPts ?? 0,
      r.totalPts ?? 0
    ].join(','))
  ];
  const slug = String(report?.subtitle || 'final_standings').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  downloadFile(`${slug}_${Date.now()}.csv`, lines.join('\n'), 'text/csv;charset=utf-8;');
}

export default function LeaderboardStandingsTab({
  liveTeams = [],
  tournament,
  onUnauthorized,
  onTournamentUpdated,
  onRefreshLive,
  notify
}) {
  const lb = tournament?.leaderboard || {};
  const schedule = tournament?.schedule || {};
  const gamesBanked = Number(lb.gamesBanked || 0);
  const totalMatchSlots = Number(schedule.totalMatches || 6);

  const [viewMode, setViewMode] = useState('cumulative'); // 'cumulative' | 'lastMatch' | 'live'
  const [matchNum, setMatchNum] = useState(() => Math.min(totalMatchSlots, gamesBanked + 1));
  const [applyWinnerToSchedule, setApplyWinnerToSchedule] = useState(true);
  const [resetLiveAfterBank, setResetLiveAfterBank] = useState(true);
  const [busy, setBusy] = useState(false);

  // Header metadata form
  const [editMetaOpen, setEditMetaOpen] = useState(false);
  const [metaForm, setMetaForm] = useState({
    brandTitle: lb.header?.brandTitle || 'FFWS GF2026',
    title: lb.header?.title || 'GAME STANDINGS',
    subtitle: lb.header?.subtitle || 'WEEK 2 DAY 3',
    matchLabel: lb.header?.matchLabel || 'GAME 1',
    groupLabel: lb.header?.groupLabel || 'GROUP B&C'
  });

  // One-step confirmation toggle for Extract Final Standings
  const [extractDialogOpen, setExtractDialogOpen] = useState(false);
  const [extractConfirmToggle, setExtractConfirmToggle] = useState(false);
  const [copiedObs, setCopiedObs] = useState(false);
  const [metaDirty, setMetaDirty] = useState(false);
  const lastHeaderSigRef = useRef('');

  useEffect(() => {
    setMatchNum(Math.min(Math.max(1, totalMatchSlots), gamesBanked + 1));
  }, [gamesBanked, totalMatchSlots]);

  useEffect(() => {
    if (!lb.header || metaDirty) return;
    const sig = JSON.stringify(lb.header);
    if (sig === lastHeaderSigRef.current) return;
    lastHeaderSigRef.current = sig;
    setMetaForm({
      brandTitle: lb.header.brandTitle || 'FFWS GF2026',
      title: lb.header.title || 'GAME STANDINGS',
      subtitle: lb.header.subtitle || 'WEEK 2 DAY 3',
      matchLabel: lb.header.matchLabel || 'GAME 1',
      groupLabel: lb.header.groupLabel || 'GROUP B&C'
    });
  }, [lb.header, metaDirty]);

  const handleBankCurrentMatch = async () => {
    setBusy(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/leaderboard/commit-match',
        {
          method: 'POST',
          body: JSON.stringify({
            matchNumber: Number(matchNum) || 1,
            matchLabel: `GAME ${Number(matchNum) || 1}`,
            applyWinnerToSchedule,
            resetLiveMatch: resetLiveAfterBank
          })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      if (resetLiveAfterBank && typeof onRefreshLive === 'function') await onRefreshLive();
      notify('ok', `Banked ${res.matchRecord?.matchLabel || `GAME ${matchNum}`} into Cumulative Leaderboard (Winner: ${res.matchRecord?.winnerName || '-'})`);
    } catch (err) {
      notify('err', err?.message || 'Failed to add current match to leaderboard');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMeta = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/leaderboard/update',
        {
          method: 'POST',
          body: JSON.stringify({ header: metaForm })
        },
        onUnauthorized
      );
      setMetaDirty(false);
      if (res?.leaderboard?.header) {
        lastHeaderSigRef.current = JSON.stringify(res.leaderboard.header);
      }
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      setEditMetaOpen(false);
      notify('ok', 'Standings header updated');
    } catch (err) {
      notify('err', err?.message || 'Failed to update standings header');
    } finally {
      setBusy(false);
    }
  };

  const handleExtractFinal = async () => {
    if (!extractConfirmToggle) return;
    setBusy(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/leaderboard/extract-final',
        {
          method: 'POST',
          body: JSON.stringify({
            confirm: true,
            resetAfter: true,
            title: `${metaForm.title || 'FINAL STANDINGS'}`
          })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      if (res.extracted) {
        exportStandingsCsv(res.extracted);
      }
      setExtractConfirmToggle(false);
      setExtractDialogOpen(false);
      notify('ok', 'Final Standings extracted (CSV downloaded + archived) and Cumulative Leaderboard reset for next matches.');
    } catch (err) {
      notify('err', err?.message || 'Failed to extract final standings');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyObsUrl = async () => {
    const key = getOverlayKeyFromLocation();
    const url = `${window.location.origin}/?view=standings${key ? `&key=${encodeURIComponent(key)}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedObs(true);
      setTimeout(() => setCopiedObs(false), 2000);
    } catch {
      notify('ok', `OBS Standings URL: ${url}`);
    }
  };

  // Resolve displayed rows based on selected preview mode
  let displayedRows = lb.cumulativeStandings || [];
  let viewBadgeLabel = gamesBanked > 0
    ? `CUMULATIVE • ${gamesBanked} MATCH${gamesBanked > 1 ? 'ES' : ''} STORED`
    : 'CUMULATIVE (NO MATCHES BANKED YET)';

  if (viewMode === 'lastMatch') {
    displayedRows = lb.lastMatch?.teams || [];
    viewBadgeLabel = lb.lastMatch
      ? `LAST STORED MATCH: ${lb.lastMatch.matchLabel}`
      : 'NO LAST MATCH STORED YET';
  } else if (viewMode === 'live') {
    displayedRows = toStandingsRowsFromLive(liveTeams);
    viewBadgeLabel = 'LIVE UNBANKED MATCH PREVIEW';
  } else if (gamesBanked === 0 && (!displayedRows || displayedRows.every((r) => (r.totalPts ?? 0) === 0))) {
    // When cumulative ledger is fresh/empty, still keep live standings preview option handy cleanly
    displayedRows = lb.lastMatch?.teams || lb.cumulativeStandings || [];
  }

  return (
    <div className="space-y-4">
      {/* Control & Match Accumulation Toolbar */}
      <div className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-esports font-black text-2xl uppercase tracking-wide text-[#F6C33B]">
              Cumulative Leaderboard & Final Standings Extraction
            </h2>
            <p className="text-xs text-purple-300/85">
              Bank each finished match&apos;s Elims &amp; Total Points here. Points keep accumulating across matches until you extract final standings and reset.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyObsUrl}
              className="px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
            >
              {copiedObs ? 'Copied OBS Standings URL!' : 'Copy OBS Link (/?view=standings)'}
            </button>
            <button
              type="button"
              onClick={() => setEditMetaOpen((v) => !v)}
              className="px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-900/70 border border-purple-600/60 text-purple-100 hover:border-cyan-400 transition"
            >
              {editMetaOpen ? 'Close Titles' : 'Edit Banner Titles'}
            </button>
          </div>
        </div>

        {/* Add / Bank Match Controls + Extract Final Standings Trigger */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto] gap-3 pt-3 border-t border-purple-900/60 items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-black/40 border border-purple-800/70 rounded px-2.5 py-1.5">
              <span className="text-xs uppercase font-bold text-purple-200">Slot:</span>
              <select
                value={matchNum}
                onChange={(e) => setMatchNum(Number(e.target.value))}
                className="bg-[#120824] border border-purple-700/60 rounded px-2 py-0.5 text-xs font-bold text-amber-300"
              >
                {Array.from({ length: totalMatchSlots }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>GAME {n}</option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-1.5 text-xs text-purple-200 cursor-pointer">
              <input
                type="checkbox"
                checked={applyWinnerToSchedule}
                onChange={(e) => setApplyWinnerToSchedule(e.target.checked)}
                className="rounded border-purple-600 bg-black text-cyan-400"
              />
              Auto-set #1 Winner in Match Schedule
            </label>

            <label className="flex items-center gap-1.5 text-xs text-purple-200 cursor-pointer">
              <input
                type="checkbox"
                checked={resetLiveAfterBank}
                onChange={(e) => setResetLiveAfterBank(e.target.checked)}
                className="rounded border-purple-600 bg-black text-amber-400"
              />
              Reset live match after adding
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={handleBankCurrentMatch}
              className="px-4 py-2 rounded font-esports font-black text-base uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#1aa3d8] text-[#061829] hover:brightness-110 transition shadow disabled:opacity-60"
            >
              + Add Current Match to Leaderboard
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setExtractConfirmToggle(false);
                setExtractDialogOpen((v) => !v);
              }}
              className="px-4 py-2 rounded font-esports font-black text-base uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1f1200] hover:brightness-110 transition shadow"
            >
              Extract Final Standings
            </button>
          </div>
        </div>

        {/* One-Step Asking Toggle Confirmation Bar */}
        {extractDialogOpen && (
          <div className="p-4 rounded-md bg-[#220a1f]/95 border-2 border-[#ff2e79]/70 flex flex-wrap items-center justify-between gap-4 shadow-lg">
            <div className="space-y-1">
              <div className="font-esports font-black text-xl uppercase text-[#ff70a6]">
                Do you really want to extract final standings?
              </div>
              <p className="text-xs text-purple-200">
                Extracting exports &amp; archives the final cumulative standings CSV, then{' '}
                <strong className="text-amber-300">resets the cumulative leaderboard back to 0</strong>{' '}
                for your next tournament/matches.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={extractConfirmToggle}
                onClick={() => setExtractConfirmToggle((v) => !v)}
                className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border text-xs font-black uppercase transition ${
                  extractConfirmToggle
                    ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                    : 'bg-black/60 border-purple-700 text-purple-300'
                }`}
              >
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition ${
                    extractConfirmToggle ? 'bg-emerald-500 justify-end' : 'bg-purple-900 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
                <span>{extractConfirmToggle ? 'YES, EXTRACT & RESET' : 'TOGGLE YES TO CONFIRM'}</span>
              </button>

              <button
                type="button"
                disabled={!extractConfirmToggle || busy}
                onClick={handleExtractFinal}
                className="px-4 py-2 rounded font-esports font-black text-sm uppercase tracking-wider bg-[#ff2e79] text-white hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Confirm Extract &amp; Reset
              </button>

              <button
                type="button"
                onClick={() => {
                  setExtractConfirmToggle(false);
                  setExtractDialogOpen(false);
                }}
                className="px-3 py-2 rounded text-xs font-bold uppercase bg-purple-950 border border-purple-700 text-purple-200"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Editable Poster Titles */}
        {editMetaOpen && (
          <form onSubmit={handleSaveMeta} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 pt-3 border-t border-purple-900/60">
            {[
              { key: 'brandTitle', label: 'Brand Tag' },
              { key: 'title', label: 'Main Headline' },
              { key: 'subtitle', label: 'Week / Day Pill' },
              { key: 'matchLabel', label: 'Game Pill' },
              { key: 'groupLabel', label: 'Group Badge' }
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-[10px] uppercase font-bold text-purple-300 mb-1">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={metaForm[field.key]}
                  onChange={(e) => {
                    setMetaDirty(true);
                    setMetaForm((m) => ({ ...m, [field.key]: e.target.value }));
                  }}
                  className="w-full px-2.5 py-1.5 rounded bg-black/50 border border-purple-700/60 text-xs text-white"
                />
              </div>
            ))}
            <div className="sm:col-span-5 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded bg-cyan-400 text-black font-esports font-black text-sm uppercase"
              >
                Save Header Labels
              </button>
            </div>
          </form>
        )}

        {/* Switcher between Cumulative, Last Stored Match, and Live Preview */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-900/50 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'cumulative', label: `Cumulative Leaderboard (${gamesBanked} Games)` },
              { id: 'lastMatch', label: `Last Stored Match${lb.lastMatch ? ` (${lb.lastMatch.matchLabel})` : ''}` },
              { id: 'live', label: 'Live Unbanked Match' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                className={`px-3 py-1.5 rounded font-bold uppercase tracking-wider border transition ${
                  viewMode === m.id
                    ? 'bg-[#5BE2FF] text-[#092033] border-cyan-300'
                    : 'bg-black/40 text-purple-200 border-purple-800/70 hover:border-purple-500'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              exportStandingsCsv({
                subtitle: `${metaForm.subtitle}_${viewMode}`,
                leaderboard: displayedRows
              })
            }
            className="px-3 py-1.5 rounded bg-emerald-950/80 border border-emerald-600/60 text-emerald-300 font-bold uppercase hover:bg-emerald-900/70 transition"
          >
            Export Current View CSV
          </button>
        </div>
      </div>

      {/* Image-1 Styled Broadcast Poster */}
      <GameStandingsPoster
        header={metaForm}
        rows={displayedRows}
        gamesBanked={gamesBanked}
        viewLabel={viewBadgeLabel}
      />

      {/* Extracted Final Standings Archive */}
      {Array.isArray(lb.extractedFinals) && lb.extractedFinals.length > 0 && (
        <div className="bg-[#120824]/95 border border-purple-800/60 rounded-md p-4 space-y-2.5">
          <h3 className="font-esports font-black text-xl uppercase text-[#F6C33B]">
            Extracted Final Standings Archive ({lb.extractedFinals.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {lb.extractedFinals.map((snap) => (
              <div
                key={snap.id}
                className="p-3 rounded bg-black/40 border border-purple-800/60 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-esports font-black text-base text-white truncate">
                    {snap.title} • {snap.groupLabel}
                  </div>
                  <div className="text-purple-300 font-mono text-[11px]">
                    {snap.gamesBanked} Games • Winner: <strong className="text-[#F6C33B]">{snap.winnerName || '-'}</strong>
                  </div>
                  <div className="text-gray-400 text-[10px]">
                    {snap.extractedAt ? new Date(snap.extractedAt).toLocaleString() : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => exportStandingsCsv(snap)}
                  className="px-2.5 py-1.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-300 font-bold uppercase flex-shrink-0 hover:bg-cyan-500/30"
                >
                  CSV
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

