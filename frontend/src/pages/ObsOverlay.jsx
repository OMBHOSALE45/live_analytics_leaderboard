import React, { useEffect, useMemo, useRef, useState } from 'react';
import SvgDefs from '../components/SvgDefs';
import LeaderboardCard from '../components/LeaderboardCard';
import {
  resolveTournamentBrand,
  resolveTournamentLogoUrl,
  resolveTournamentSubtitle
} from '../utils/tournamentMeta';

const STAIRCASE_THEMES = new Set([
  'electric-volt',
  'valkyrie-aero',
  'theme-8-celestial-amethyst',
  'arctic-titanium',
  'jolly-roger',
  'theme-4-frost'
]);

const STAGGER_MS = 65;
const START_DELAY_MS = 100;
const SLIDE_MS = 520;
const SETTLE_BUFFER_MS = 260;

function sortByElimsAndRecency(teams) {
  return [...(teams || [])]
    .sort((a, b) => {
      const aElims = a.elims ?? a.kills ?? 0;
      const bElims = b.elims ?? b.kills ?? 0;
      if (bElims !== aElims) return bElims - aElims;
      const aSeq = a.killSeq ?? 0;
      const bSeq = b.killSeq ?? 0;
      if (bSeq !== aSeq) return bSeq - aSeq;
      return (a.defaultRank ?? 99) - (b.defaultRank ?? 99);
    })
    .map((team, idx) => ({ ...team, rank: idx + 1 }));
}

export default function ObsOverlay({ teams, flashTeamId, tournament = null, liveReady = true }) {
  const panelRef = useRef(null);
  const settleTimerRef = useRef(null);
  const rafRef = useRef(null);
  const readyFallbackRef = useRef(null);
  const isVisibleRef = useRef(false);
  const phaseRef = useRef('idle'); // 'idle' | 'entering' | 'settled'
  const pendingTeamsRef = useRef(null);
  const hasPlayedInitialRef = useRef(false);
  const [renderedTeams, setRenderedTeams] = useState(() => (liveReady ? sortByElimsAndRecency(teams) : []));
  const [designId, setDesignId] = useState(() => (
    typeof document !== 'undefined' ? (document.documentElement.getAttribute('data-design') || '') : ''
  ));

  const details = tournament?.tournamentDetails || {};
  const tourneyName = resolveTournamentBrand(tournament?.leaderboard?.header || {}, details);
  const tourneySub = resolveTournamentSubtitle(tournament?.leaderboard?.header || {}, details);
  const tourneyLogo = resolveTournamentLogoUrl({}, details);
  const bannerLabel = [tourneyName, tourneySub, details.groupLabel].filter(Boolean).join(' • ') || 'LIVE STANDINGS';

  const sched = tournament?.schedule || {};
  const badgeCfg = sched.gameBadge || {};
  const fixtures = Array.isArray(sched.fixtures) ? sched.fixtures : [];
  const activeFixture = fixtures.find((f) => f?.status === 'Live') || fixtures.find((f) => f?.status === 'Next Up') || fixtures[0] || null;
  const activeGameLabel = String(badgeCfg.mode === 'manual' ? badgeCfg.gameLabel : (activeFixture?.label || badgeCfg.gameLabel || 'GAME 1')).toUpperCase();
  const activeMapName = String(badgeCfg.mode === 'manual' ? badgeCfg.mapName : (activeFixture?.mapName || badgeCfg.mapName || 'BERMUDA')).toUpperCase();
  const gameNum = (activeGameLabel.match(/\d+/)?.[0] || '1').padStart(2, '0');
  const mapSubLabel = `MAP ${gameNum} • ${activeMapName}`;

  const sortedTeams = useMemo(() => sortByElimsAndRecency(teams), [teams]);
  const latestSortedTeamsRef = useRef(sortedTeams);
  latestSortedTeamsRef.current = sortedTeams;
  const rowCountRef = useRef(sortedTeams.length || 12);
  rowCountRef.current = sortedTeams.length || 12;

  const isStaircaseTheme = STAIRCASE_THEMES.has(designId);

  // Track live data-design attribute changes (switched via design_sync / WS)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const sync = () => setDesignId(document.documentElement.getAttribute('data-design') || '');
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-design'] });
    return () => mo.disconnect();
  }, []);

  // Freeze displayed rank order mid-entrance so live kills never re-trigger staircase;
  // avoid showing placeholder TEAM 1..12 before the first live snapshot arrives.
  useEffect(() => {
    if (!liveReady && !hasPlayedInitialRef.current) return;
    if (phaseRef.current === 'entering') {
      pendingTeamsRef.current = sortedTeams;
      return;
    }
    setRenderedTeams(sortedTeams);
  }, [sortedTeams, liveReady]);

  // Entrance / visibility replay controller (pure OBS overlay — zero controls)
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return undefined;

    function syncRowIndices() {
      const list = panel.querySelector('.leaderboard-list') || panel;
      const rows = list.querySelectorAll('.team-row');
      rows.forEach((row, index) => {
        row.style.setProperty('--row-index', String(index));
      });
      const rankRows = list.querySelectorAll('.rank-slot-row');
      rankRows.forEach((row, index) => {
        row.style.setProperty('--row-index', String(index));
      });
      const leaderFrame = list.querySelector('.leader-row-frame');
      if (leaderFrame) leaderFrame.style.setProperty('--row-index', '0');
      return rows.length || rowCountRef.current;
    }

    function playLeaderboardIn() {
      clearTimeout(settleTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);

      // Flush latest live standings immediately so unhide NEVER replays stale placeholder data
      const fresh = latestSortedTeamsRef.current;
      pendingTeamsRef.current = null;
      if (fresh.length > 0) {
        setRenderedTeams(fresh);
      }
      hasPlayedInitialRef.current = true;

      if (!STAIRCASE_THEMES.has(document.documentElement.getAttribute('data-design') || '')) {
        phaseRef.current = 'settled';
        panel.classList.remove('is-entering');
        panel.classList.add('is-settled');
        isVisibleRef.current = true;
        return;
      }

      phaseRef.current = 'entering';
      panel.classList.remove('is-settled', 'is-entering');
      isVisibleRef.current = true;

      // Double-rAF ensures React has committed the live rows (including Row 01) before animation starts
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = requestAnimationFrame(() => {
          const count = syncRowIndices();
          void panel.offsetWidth;
          panel.classList.add('is-entering');

          const totalMs = START_DELAY_MS + Math.max(0, count - 1) * STAGGER_MS + SLIDE_MS + SETTLE_BUFFER_MS;
          settleTimerRef.current = setTimeout(() => {
            panel.classList.remove('is-entering');
            panel.classList.add('is-settled');
            phaseRef.current = 'settled';
            if (pendingTeamsRef.current) {
              const flush = pendingTeamsRef.current;
              pendingTeamsRef.current = null;
              setRenderedTeams(flush);
            }
          }, totalMs);
        });
      });
    }

    function resetLeaderboard() {
      clearTimeout(settleTimerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      panel.classList.remove('is-entering', 'is-settled');
      phaseRef.current = 'idle';
      isVisibleRef.current = false;
    }

    // Spec-compatible FLIP helper exposed for direct testing / external integrations
    window.applyLeaderboardSortAndFLIP = function applyLeaderboardSortAndFLIP(listTeams, getRowEl, updateRowContent) {
      const sorted = sortByElimsAndRecency(listTeams);
      const isSettled = panel.classList.contains('is-settled');
      const list = panel.querySelector('.leaderboard-list') || panel;
      const firstTops = new Map();

      if (isSettled) {
        sorted.forEach((team) => {
          const el = getRowEl(team);
          if (el) firstTops.set(team.id, el.getBoundingClientRect().top);
        });
      }

      sorted.forEach((team, index) => {
        const el = getRowEl(team);
        if (!el) return;
        if (updateRowContent) updateRowContent(el, team, index + 1);
        el.classList.toggle('is-leader', index === 0 && (team.elims ?? team.kills ?? 0) >= 4);
        if (isSettled) list.appendChild(el);
      });

      if (!isSettled) return sorted;
      syncRowIndices();

      sorted.forEach((team) => {
        const el = getRowEl(team);
        if (!el || !firstTops.has(team.id)) return;
        const dy = firstTops.get(team.id) - el.getBoundingClientRect().top;
        if (Math.abs(dy) < 0.5) return;

        el.style.transition = 'none';
        el.style.transform = `translate3d(0, ${dy}px, 0)`;
        void el.offsetHeight;
        el.style.transition = 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'translate3d(0, 0, 0)';

        clearTimeout(el._flipCleanup);
        el._flipCleanup = setTimeout(() => {
          el.style.transition = '';
          el.style.transform = '';
        }, 440);
      });

      return sorted;
    };

    window.playLeaderboardIn = playLeaderboardIn;
    window.resetLeaderboard = resetLeaderboard;

    // Wait for live data before playing the first entrance (prevents flashing TEAM 1..12 then jumping)
    if (!document.hidden) {
      if (liveReady) {
        playLeaderboardIn();
      } else {
        readyFallbackRef.current = setTimeout(() => {
          if (!hasPlayedInitialRef.current && !document.hidden) {
            playLeaderboardIn();
          }
        }, 700);
      }
    }

    const onVisibility = () => {
      if (!document.hidden) playLeaderboardIn();
      else resetLeaderboard();
    };
    const onObsVisible = (e) => {
      if (e.detail && e.detail.visible) playLeaderboardIn();
      else resetLeaderboard();
    };
    const onObsActive = (e) => {
      if (e.detail && e.detail.active) playLeaderboardIn();
      else resetLeaderboard();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('obsSourceVisibleChanged', onObsVisible);
    window.addEventListener('obsSourceActiveChanged', onObsActive);

    let observer = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !isVisibleRef.current && (liveReady || hasPlayedInitialRef.current)) {
            playLeaderboardIn();
          } else if (!entry.isIntersecting && isVisibleRef.current) {
            resetLeaderboard();
          }
        });
      }, { threshold: 0.05 });
      observer.observe(panel);
    }

    return () => {
      clearTimeout(settleTimerRef.current);
      clearTimeout(readyFallbackRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('obsSourceVisibleChanged', onObsVisible);
      window.removeEventListener('obsSourceActiveChanged', onObsActive);
      if (observer) observer.disconnect();
      try {
        delete window.playLeaderboardIn;
        delete window.resetLeaderboard;
        delete window.applyLeaderboardSortAndFLIP;
      } catch { /* noop */ }
    };
  }, [designId, liveReady]);

  return (
    <div
      className="w-[420px] h-[750px] bg-transparent flex items-start justify-start p-0 m-0 overflow-hidden select-none"
      data-purpose="obs-transparent-overlay"
    >
      <SvgDefs />

      {/* Main Tournament Stage Card (420x750 fitting all 12 teams cleanly across all themes) */}
      <div
        ref={panelRef}
        className="obs-stage-frame leaderboard-panel w-[420px] h-[750px] box-border overflow-hidden bg-transparent border-0 rounded-xl p-2 shadow-none flex flex-col items-center"
      >
        {/* Single-Line Tournament Name Header */}
        <div className="obs-banner-header leaderboard-header w-full bg-[#14082e] border border-purple-500/50 rounded-lg px-2.5 py-1.5 flex items-center gap-2 shadow-2xl mb-1.5 flex-shrink-0">
          {/* Tournament Crest Emblem */}
          <div className="w-6 h-6 flex-shrink-0 relative flex items-center justify-center bg-gradient-to-br from-amber-400 via-amber-500 to-purple-900 rounded p-[1.5px] shadow-[0_0_12px_rgba(246,195,59,0.5)]">
            <div className="w-full h-full bg-[#120726] flex items-center justify-center rounded-[2px] overflow-hidden">
              {tourneyLogo ? (
                <img src={tourneyLogo} alt={tourneyName || 'Logo'} className="w-full h-full object-contain" />
              ) : (
                <svg className="w-3 h-3 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2L15 8L21 9L16.5 13.5L18 19.5L12 16L6 19.5L7.5 13.5L3 9L9 8L12 2Z" />
                </svg>
              )}
            </div>
          </div>
          <div className="flex-1 min-w-0 flex flex-col leading-none">
            <span className="obs-banner-title font-esports font-black text-amber-400 text-[13.5px] tracking-wide uppercase leading-none whitespace-nowrap truncate">
              {bannerLabel}
            </span>
            <span className="obs-map-sub hidden text-[9px] font-mono font-bold tracking-widest uppercase text-[#FFE500] mt-0.5 text-right truncate">
              {mapSubLabel}
            </span>
          </div>
        </div>

        {/* Live Game Standings Leaderboard Card */}
        <LeaderboardCard
          teams={renderedTeams}
          flashTeamId={isStaircaseTheme ? null : flashTeamId}
          enableLeaderHighlight={isStaircaseTheme}
          hideEmptyPlaceholder
        />
      </div>
    </div>
  );
}
