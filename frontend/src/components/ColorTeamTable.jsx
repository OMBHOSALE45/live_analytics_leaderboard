import React, { useEffect, useRef, useState } from 'react';
import { adminApiFetch } from '../utils/authApi';

const SLOT_ORDER = [
  { colorName: 'GRAY', hex: '#A49696' },
  { colorName: 'COBALT BLUE', hex: '#214997' },
  { colorName: 'RED', hex: '#B90101' },
  { colorName: 'PINK', hex: '#FD01AD' },
  { colorName: 'PURPLE', hex: '#7A2AC3' },
  { colorName: 'BLUE', hex: '#0056FE' },
  { colorName: 'CYAN', hex: '#109BB6' },
  { colorName: 'MINT GREEN', hex: '#01D9A0' },
  { colorName: 'GREEN', hex: '#009D00' },
  { colorName: 'YELLOW', hex: '#D6D602' },
  { colorName: 'ORANGE', hex: '#FD6000' },
  { colorName: 'BROWN', hex: '#946401' }
];

function deriveTag(name, fallback) {
  const cleaned = String(name || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return fallback;
  return cleaned.slice(0, 5);
}

export default function ColorTeamTable({ onUnauthorized, onSaved }) {
  const [rows, setRows] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const rosterFileRef = useRef(null);

  const hydrateRowsFromMap = (map = {}) => {
    const initialized = {};
    SLOT_ORDER.forEach((slot, idx) => {
      const existing = map[slot.colorName] || {};
      const players = Array.isArray(existing.players) ? existing.players : [];
      initialized[slot.colorName] = {
        name: existing.name || `TEAM ${idx + 1}`,
        tag: existing.tag || `${idx + 1}`,
        logo: existing.logo || '',
        players: [0, 1, 2, 3].map((pIdx) => players[pIdx] || `Player_${pIdx + 1}`)
      };
    });
    setRows(initialized);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await adminApiFetch('/api/color-teams', {}, onUnauthorized);
        if (!mounted) return;
        hydrateRowsFromMap(res?.teamNames || {});
      } catch (err) {
        if (mounted) setErrorMsg(err?.message || 'Failed to load color rosters');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [onUnauthorized]);

  const updateField = (colorName, field, value) => {
    setRows((prev) => ({
      ...prev,
      [colorName]: {
        ...prev[colorName],
        [field]: value
      }
    }));
  };

  const updatePlayer = (colorName, pIdx, value) => {
    setRows((prev) => {
      const nextPlayers = [...(prev[colorName]?.players || ['', '', '', ''])];
      nextPlayers[pIdx] = value;
      return {
        ...prev,
        [colorName]: {
          ...prev[colorName],
          players: nextPlayers
        }
      };
    });
  };

  const handleAutoTags = () => {
    setRows((prev) => {
      const next = {};
      SLOT_ORDER.forEach((slot, idx) => {
        const cur = prev[slot.colorName];
        if (!cur) return;
        next[slot.colorName] = {
          ...cur,
          tag: deriveTag(cur.name, `${idx + 1}`)
        };
      });
      return next;
    });
  };

  const handleImportRosterFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const content = await file.text();
      const res = await adminApiFetch(
        '/api/admin/roster/import',
        {
          method: 'POST',
          body: JSON.stringify({ filename: file.name, content })
        },
        onUnauthorized
      );
      if (res?.teamNames) {
        hydrateRowsFromMap(res.teamNames);
      }
      setStatusMsg(`Imported '${file.name}' (${res?.count || 12} teams) → auto-detected teams & players pushed live!`);
      if (typeof onSaved === 'function') onSaved();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to import roster file');
    } finally {
      setImporting(false);
      if (rosterFileRef.current) rosterFileRef.current.value = '';
    }
  };

  const handleSaveAll = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await adminApiFetch(
        '/api/color-teams',
        {
          method: 'POST',
          body: JSON.stringify({ teamNames: rows })
        },
        onUnauthorized
      );
      setStatusMsg(`Saved 12-slot rosters to config/team_names.json & pushed live (${new Date().toLocaleTimeString()})`);
      if (typeof onSaved === 'function') onSaved();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save rosters');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-purple-300 font-bold">
        Loading 12-color squad mapping...
      </div>
    );
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#140a28]/90 border border-purple-800/60 rounded-md p-4">
        <div>
          <h2 className="font-esports font-black text-2xl uppercase tracking-wide text-cyan-300">
            12-Color Squad & Player Roster Mapping
          </h2>
          <p className="text-xs text-purple-300/80">
            Changes save directly to <code className="text-amber-300">config/team_names.json</code> and update every connected OBS/web overlay immediately.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer px-3.5 py-2 rounded text-xs font-black uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1f1200] hover:brightness-110 transition shadow">
            {importing ? 'IMPORTING...' : 'Import Roster File (.txt/.csv/.json/.md)'}
            <input
              ref={rosterFileRef}
              type="file"
              accept=".txt,.csv,.tsv,.json,.md"
              onChange={handleImportRosterFile}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={handleAutoTags}
            className="px-3 py-2 rounded text-xs font-bold uppercase tracking-wider bg-purple-900/70 border border-purple-600/60 text-purple-100 hover:border-cyan-400 transition"
          >
            Auto-Derive Tags
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded font-esports font-black text-base uppercase tracking-wider bg-gradient-to-r from-[#5BE2FF] to-[#27b5e8] text-[#091829] hover:brightness-110 transition disabled:opacity-60 shadow"
          >
            {saving ? 'SAVING...' : 'SAVE ALL ROSTERS'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 text-sm font-semibold">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded bg-red-950/80 border border-red-500/60 text-red-200 text-sm font-semibold">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {SLOT_ORDER.map((slot, idx) => {
          const item = rows[slot.colorName] || { name: '', tag: '', logo: '', players: ['', '', '', ''] };
          return (
            <div
              key={slot.colorName}
              className="bg-[#120824]/95 border border-purple-800/60 rounded-md p-3.5 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="w-4 h-4 rounded-full flex-shrink-0 border border-white/30"
                  style={{ backgroundColor: slot.hex, boxShadow: `0 0 8px ${slot.hex}` }}
                />
                <span className="font-mono text-xs font-bold text-purple-300 w-28">
                  #{String(idx + 1).padStart(2, '0')} {slot.colorName}
                </span>
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => updateField(slot.colorName, 'name', e.target.value)}
                  placeholder="Team Name"
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#090414] border border-purple-700/50 text-sm font-bold text-white focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={item.tag}
                  maxLength={6}
                  onChange={(e) => updateField(slot.colorName, 'tag', e.target.value.toUpperCase())}
                  placeholder="TAG"
                  className="w-20 px-2 py-1.5 rounded bg-[#090414] border border-purple-700/50 text-xs font-mono font-bold text-amber-300 uppercase text-center focus:outline-none focus:border-cyan-400"
                />
                <input
                  type="text"
                  value={item.logo}
                  onChange={(e) => updateField(slot.colorName, 'logo', e.target.value)}
                  placeholder="logo.png"
                  title="Optional logo filename inside logos/ folder"
                  className="w-28 px-2 py-1.5 rounded bg-[#090414] border border-purple-700/50 text-xs text-purple-200 focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((pIdx) => (
                  <input
                    key={pIdx}
                    type="text"
                    value={item.players?.[pIdx] || ''}
                    onChange={(e) => updatePlayer(slot.colorName, pIdx, e.target.value)}
                    placeholder={`Player ${pIdx + 1}`}
                    className="px-2 py-1 rounded bg-black/40 border border-purple-900/70 text-xs text-gray-200 focus:outline-none focus:border-cyan-400"
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </form>
  );
}

