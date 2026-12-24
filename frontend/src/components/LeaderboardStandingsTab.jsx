import React, { useEffect, useRef, useState } from 'react';
import GameStandingsPoster from './GameStandingsPoster';
import { adminApiFetch, buildOverlayShareUrl, copyTextToClipboard } from '../utils/authApi';

function toStandingsRowsFromLive(liveTeams = []) {
  const sorted = [...liveTeams].sort((a, b) => {
    const aPts = a.points ?? a.elims ?? 0;
    const bPts = b.points ?? b.elims ?? 0;
    if (bPts !== aPts) return bPts - aPts;
    const aEl = a.elims ?? a.kills ?? 0;
    const bEl = b.elims ?? b.kills ?? 0;
    if (bEl !== aEl) return bEl - aEl;
    return (b.alive ?? 0) - (a.alive ?? 0);
  });
  const booyahTeam =
    sorted.find((t) => Number(t?.placementPoints ?? t?.placementPts ?? 0) === 12)
    || sorted.find((t) => Number(t?.placement) === 1 || Number(t?.booyahs || 0) > 0)
    || sorted[0]
    || null;
  return sorted.map((t, idx) => ({
    ...t,
    rank: idx + 1,
    elimsPts: t.elims ?? t.kills ?? 0,
    placementPts: t.placementPoints ?? 0,
    totalPts: t.points ?? ((t.killPoints ?? t.elims ?? 0) + (t.placementPoints ?? 0)),
    booyahs: booyahTeam && t.colorName === booyahTeam.colorName ? 1 : 0
  }));
}

function toEmptyRosterRows(templateRows = []) {
  return templateRows.map((t, idx) => ({
    ...t,
    rank: idx + 1,
    elimsPts: 0,
    placementPts: 0,
    totalPts: 0,
    booyahs: 0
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
  const slug = String(report?.subtitle || 'standings').toLowerCase().replace(/[^a-z0-9]+/g, '_');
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
  const gamesMap = lb.games || {};
  const gamesBanked = Number(lb.gamesBanked || Object.keys(gamesMap).length || 0);
  const totalMatchSlots = Math.max(1, Number(schedule.totalMatches || 6));

  // View mode: 'game-1'..'game-12' (isolated single match), 'final' (combined sum), or 'live'
  const [viewMode, setViewMode] = useState('game-1');
  const [matchNum, setMatchNum] = useState(() => Math.min(totalMatchSlots, gamesBanked + 1));
  const [applyWinnerToSchedule, setApplyWinnerToSchedule] = useState(true);
  const [resetLiveAfterBank, setResetLiveAfterBank] = useState(true);
  const [busy, setBusy] = useState(false);

  // Header metadata form
  const [editMetaOpen, setEditMetaOpen] = useState(false);
  const [metaForm, setMetaForm] = useState({
    brandTitle: lb.header?.brandTitle || tournament?.tournamentDetails?.name || '',
    title: lb.header?.title || 'GAME STANDINGS',
    subtitle: lb.header?.subtitle || '',
    matchLabel: lb.header?.matchLabel || 'GAME 1',
    groupLabel: lb.header?.groupLabel || tournament?.tournamentDetails?.groupLabel || ''
  });

  // One-step confirmation toggle for Extract Final Standings
  const [extractDialogOpen, setExtractDialogOpen] = useState(false);
  const [extractConfirmToggle, setExtractConfirmToggle] = useState(false);
  const [copiedObs, setCopiedObs] = useState(false);
  const [metaDirty, setMetaDirty] = useState(false);
  const [importingGameNum, setImportingGameNum] = useState(null);
  const gameCsvInputRef = useRef(null);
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
      brandTitle: lb.header.brandTitle || tournament?.tournamentDetails?.name || '',
      title: lb.header.title || 'GAME STANDINGS',
      subtitle: lb.header.subtitle || '',
      matchLabel: lb.header.matchLabel || 'GAME 1',
      groupLabel: lb.header.groupLabel || tournament?.tournamentDetails?.groupLabel || ''
    });
  }, [lb.header, metaDirty, tournament?.tournamentDetails?.name, tournament?.tournamentDetails?.groupLabel]);

  const handleSelectView = (nextView) => {
    setViewMode(nextView);
    if (nextView.startsWith('game-')) {
      const n = Number(nextView.slice('game-'.length));
      if (n >= 1 && n <= totalMatchSlots) {
        setMatchNum(n);
      }
    }
  };

  const handleBankCurrentMatch = async () => {
    const targetNum = Math.max(1, Number(matchNum) || 1);
    setBusy(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/leaderboard/commit-match',
        {
          method: 'POST',
          body: JSON.stringify({
            matchNumber: targetNum,
            matchLabel: `GAME ${targetNum}`,
            applyWinnerToSchedule,
            resetLiveMatch: resetLiveAfterBank
          })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      if (resetLiveAfterBank && typeof onRefreshLive === 'function') await onRefreshLive();
      setViewMode(`game-${targetNum}`);
      notify(
        'ok',
        `Saved GAME ${targetNum} standalone leaderboard (Winner: ${res.matchRecord?.winnerName || '-'}) & updated Final Standings sum.`
      );
    } catch (err) {
      notify('err', err?.message || 'Failed to save match leaderboard');
    } finally {
      setBusy(false);
    }
  };

  const handleClearSingleGame = async (gameNum) => {
    setBusy(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/leaderboard/update',
        {
          method: 'POST',
          body: JSON.stringify({ clearGameNumber: gameNum })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', `Cleared GAME ${gameNum} & recalculated Final Standings.`);
    } catch (err) {
      notify('err', err?.message || `Failed to clear GAME ${gameNum}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImportGameCsv = async (targetGameNum, file) => {
    if (!file) return;
    setImportingGameNum(targetGameNum);
    try {
      const content = await file.text();
      const res = await adminApiFetch(
        '/api/admin/leaderboard/import-game',
        {
          method: 'POST',
          body: JSON.stringify({
            matchNumber: targetGameNum,
            filename: file.name,
            content,
            applyWinnerToSchedule
          })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      setViewMode(`game-${targetGameNum}`);
      notify(
        'ok',
        `Imported '${file.name}' (${res?.importedRows || 12} teams) into GAME ${targetGameNum} & updated Final Standings (saved for restarts).`
      );
    } catch (err) {
      notify('err', err?.message || `Failed to import GAME ${targetGameNum} CSV`);
    } finally {
      setImportingGameNum(null);
      if (gameCsvInputRef.current) gameCsvInputRef.current.value = '';
    }
  };

  const handlePinViewToObs = async () => {
    const targetPin = viewMode === 'live' ? 'final' : viewMode;
    setBusy(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/leaderboard/update',
        {
          method: 'POST',
          body: JSON.stringify({ activeView: targetPin })
        },
        onUnauthorized
      );
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', `OBS /?view=standings now showing ${targetPin === 'final' ? 'Final Standings' : targetPin.toUpperCase()}`);
    } catch (err) {
      notify('err', err?.message || 'Failed to update OBS active view');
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
            title: 'FINAL STANDINGS'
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
      setViewMode('game-1');
      notify('ok', 'Final Standings extracted (CSV downloaded + archived) and all game leaderboards reset to 0.');
    } catch (err) {
      notify('err', err?.message || 'Failed to extract final standings');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyStandingUrl = async (kind, gameNumber = null) => {
    const viewQuery = kind === 'final' ? 'view=final' : 'view=game';
    const gameParam = kind === 'game' && gameNumber ? `&game=${encodeURIComponent(String(gameNumber))}` : '';
    const url = buildOverlayShareUrl(`/?${viewQuery}${gameParam}`);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedObs(kind);
      setTimeout(() => setCopiedObs(false), 2000);
      notify('ok', `Copied ${kind === 'final' ? 'Final' : `Game ${gameNumber || ''}`} Standing: ${url}`);
    } else {
      notify('ok', `${kind === 'final' ? 'Final' : `Game ${gameNumber || ''}`} Standing URL: ${url}`);
    }
  };

  // Resolve displayed rows & header cleanly based on selected view
  let displayedRows = [];
  let viewBadgeLabel = '';
  let posterHeader = { ...metaForm };
  let activeGameRecord = null;
  let activeGameNumber = null;

  if (viewMode === 'final') {
    displayedRows = lb.cumulativeStandings || [];
    posterHeader = {
      ...metaForm,
      title: 'FINAL STANDINGS',
      matchLabel: `ALL GAMES (${gamesBanked})`
    };
    viewBadgeLabel = gamesBanked > 0
      ? `FINAL STANDINGS • SUM OF ${gamesBanked} SAVED GAME${gamesBanked > 1 ? 'S' : ''}`
      : 'FINAL STANDINGS (NO GAMES SAVED YET)';
  } else if (viewMode === 'live') {
    displayedRows = toStandingsRowsFromLive(liveTeams);
    posterHeader = {
      ...metaForm,
      title: metaForm.title || 'GAME STANDINGS',
      matchLabel: `LIVE GAME ${matchNum}`
    };
    viewBadgeLabel = 'LIVE UNBANKED MATCH PREVIEW';
  } else if (viewMode.startsWith('game-')) {
    activeGameNumber = Number(viewMode.slice('game-'.length)) || 1;
    activeGameRecord = gamesMap[String(activeGameNumber)] || null;
    displayedRows = activeGameRecord?.teams || toEmptyRosterRows(lb.cumulativeStandings || []);
    posterHeader = {
      ...metaForm,
      title: metaForm.title || 'GAME STANDINGS',
      matchLabel: `GAME ${activeGameNumber}`
    };
    viewBadgeLabel = activeGameRecord
      ? `GAME ${activeGameNumber} ONLY • STANDALONE MATCH POINTS`
      : `GAME ${activeGameNumber} • NOT SAVED YET`;
  }

  return (
    <div className="space-y-4">
      {/* Control & Match Isolation Toolbar */}
      <div className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-esports font-black text-2xl uppercase tracking-wide text-[#F6C33B]">
              Per-Game Leaderboards &amp; Final Standings
            </h2>
            <p className="text-xs text-purple-300/85">
              Each game (<strong className="text-cyan-300">GAME 1..{totalMatchSlots}</strong>) stores <strong>only its own match points</strong>. Points from all games are combined <strong>only inside Final Standings</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || viewMode === 'live'}
              onClick={handlePinViewToObs}
              className="px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-indigo-950 border border-indigo-500/60 text-indigo-200 hover:border-cyan-400 transition disabled:opacity-40"
              title="Set which board opens by default at /?view=standings"
            >
              OBS Active: {lb.activeView === 'final' ? 'FINAL' : (lb.activeView || 'FINAL').toUpperCase()} → Set Current
            </button>
            <button
              type="button"
              onClick={() => handleCopyStandingUrl('final')}
              className="px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-950 border border-purple-600/60 text-amber-300 hover:border-amber-400 transition"
              title="Copy OBS link for Final Standing (sum of all games)"
            >
              {copiedObs === 'final' ? 'Copied Final Link!' : 'Copy Final Standing'}
            </button>
            <button
              type="button"
              onClick={() => handleCopyStandingUrl('game', activeGameNumber || matchNum || 1)}
              className="px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider bg-purple-950 border border-purple-600/60 text-cyan-300 hover:border-cyan-400 transition"
              title={`Copy OBS link for Game ${activeGameNumber || matchNum || 1} Standing`}
            >
              {copiedObs === 'game' ? `Copied Game ${activeGameNumber || matchNum || 1}!` : `Copy Game ${activeGameNumber || matchNum || 1} Standing`}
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

        {/* Save Current Match into Specific GAME X + Extract Final Standings */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto] gap-3 pt-3 border-t border-purple-900/60 items-center">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-black/40 border border-purple-800/70 rounded px-2.5 py-1.5">
              <span className="text-xs uppercase font-bold text-purple-200">Save To:</span>
              <select
                value={matchNum}
                onChange={(e) => setMatchNum(Number(e.target.value))}
                className="bg-[#120824] border border-purple-700/60 rounded px-2 py-0.5 text-xs font-bold text-amber-300"
              >
                {Array.from({ length: totalMatchSlots }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    GAME {n} {gamesMap[String(n)] ? '(Saved)' : ''}
                  </option>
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
              Auto-set Booyah / 12-Pt Winner (or #1) in Match Schedule
            </label>

            <label className="flex items-center gap-1.5 text-xs text-purple-200 cursor-pointer">
              <input
                type="checkbox"
                checked={resetLiveAfterBank}
                onChange={(e) => setResetLiveAfterBank(e.target.checked)}
                className="rounded border-purple-600 bg-black text-amber-400"
              />
              Reset live match after saving
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={handleBankCurrentMatch}
              className="px-4 py-2 rounded font-esports font-black text-base uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#1aa3d8] text-[#061829] hover:brightness-110 transition shadow disabled:opacity-60"
            >
              Save Live Match → GAME {matchNum}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeGameNumber && activeGameRecord && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleClearSingleGame(activeGameNumber)}
                className="px-3 py-2 rounded text-xs font-bold uppercase bg-red-950/80 border border-red-600/60 text-red-200 hover:bg-red-900/70 transition"
              >
                Clear GAME {activeGameNumber}
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setViewMode('final');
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
                Extracting exports &amp; archives the combined <strong className="text-[#F6C33B]">Final Standings</strong> CSV from all {gamesBanked} saved game(s), then{' '}
                <strong className="text-amber-300">resets every game leaderboard &amp; Final Standings back to 0</strong>{' '}
                for new matches.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={extractConfirmToggle}
                onClick={() => setExtractConfirmToggle((v) => !v)}
                className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border text-xs font-black uppercase transition ${extractConfirmToggle
                  ? 'bg-emerald-950 border-emerald-400 text-emerald-300'
                  : 'bg-black/60 border-purple-700 text-purple-300'
                  }`}
              >
                <span
                  className={`w-9 h-5 rounded-full p-0.5 flex items-center transition ${extractConfirmToggle ? 'bg-emerald-500 justify-end' : 'bg-purple-900 justify-start'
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

        {/* Game 1..N Standalone Views + Final Standings + Live Preview */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-900/50 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: totalMatchSlots }, (_, i) => i + 1).map((n) => {
              const id = `game-${n}`;
              const isSelected = viewMode === id;
              const hasSaved = Boolean(gamesMap[String(n)]);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectView(id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded font-bold uppercase tracking-wider border transition ${isSelected
                    ? 'bg-[#5BE2FF] text-[#092033] border-cyan-300 shadow'
                    : 'bg-black/40 text-purple-200 border-purple-800/70 hover:border-purple-500'
                    }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${hasSaved ? 'bg-emerald-400' : 'bg-purple-700/60'
                      }`}
                  />
                  <span>GAME {n}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleSelectView('final')}
              className={`px-3.5 py-1.5 rounded font-esports font-black text-sm uppercase tracking-wider border transition ${viewMode === 'final'
                ? 'bg-gradient-to-r from-[#ffd84d] to-[#F6C33B] text-[#1b1202] border-amber-300 shadow'
                : 'bg-[#2a1504]/80 text-[#F6C33B] border-[#F6C33B]/50 hover:border-amber-300'
                }`}
            >
              FINAL STANDINGS ({gamesBanked}G SUM)
            </button>

            <button
              type="button"
              onClick={() => handleSelectView('live')}
              className={`px-3 py-1.5 rounded font-bold uppercase tracking-wider border transition ${viewMode === 'live'
                ? 'bg-emerald-400 text-[#042312] border-emerald-300'
                : 'bg-black/40 text-emerald-300 border-emerald-800/70 hover:border-emerald-500'
                }`}
            >
              LIVE UNBANKED
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeGameNumber && (
              <label className="cursor-pointer px-3 py-1.5 rounded bg-cyan-950/90 border border-cyan-500/70 text-cyan-200 font-bold uppercase hover:bg-cyan-900/70 transition flex items-center gap-1.5">
                <span>
                  {importingGameNum === activeGameNumber
                    ? `IMPORTING GAME ${activeGameNumber}...`
                    : `Import GAME ${activeGameNumber} CSV`}
                </span>
                <input
                  ref={gameCsvInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt"
                  disabled={busy || importingGameNum !== null}
                  onChange={(e) => handleImportGameCsv(activeGameNumber, e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            )}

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
              Export View CSV
            </button>
          </div>
        </div>

        {/* Dedicated File Import Slot Inside Each Individual Game Standing */}
        {activeGameNumber && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded bg-[#0c1428]/90 border border-cyan-500/40">
            <div className="text-xs">
              <div className="font-esports font-black text-base uppercase tracking-wide text-cyan-300">
                GAME {activeGameNumber} Standings CSV Import Slot
              </div>
              <div className="text-[11px] text-purple-200/85">
                Upload an extracted CSV (<code className="text-amber-300">Rank, ColorSlot, TeamTag, TeamName, Booyahs, ElimsPts, PlacementPts, TotalPts</code>) to restore all GAME {activeGameNumber} standings, recalculate Final Standings, and persist across server restarts.
                {activeGameRecord?.importedFile && (
                  <span className="ml-2 text-emerald-300 font-mono">
                    Last imported: {activeGameRecord.importedFile}
                  </span>
                )}
              </div>
            </div>
            <label className="cursor-pointer px-4 py-2 rounded font-esports font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#1aa3d8] text-[#061829] hover:brightness-110 transition shadow shrink-0">
              {importingGameNum === activeGameNumber
                ? `Uploading GAME ${activeGameNumber}...`
                : `Upload CSV → GAME ${activeGameNumber}`}
              <input
                type="file"
                accept=".csv,.tsv,.txt"
                disabled={busy || importingGameNum !== null}
                onChange={(e) => handleImportGameCsv(activeGameNumber, e.target.files?.[0])}
                className="hidden"
              />
            </label>
          </div>
        )}
      </div>

      {/* Image-1 Styled Broadcast Poster */}
      <GameStandingsPoster
        header={posterHeader}
        rows={displayedRows}
        gamesBanked={viewMode === 'final' ? gamesBanked : (activeGameRecord ? 1 : 0)}
        viewLabel={viewBadgeLabel}
        showBooyahs={viewMode === 'final'}
        designPresetId={tournament?.designTheme?.presetId || ''}
        tournamentDetails={tournament?.tournamentDetails || null}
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
