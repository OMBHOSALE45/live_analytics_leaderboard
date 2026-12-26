import React, { useEffect, useRef, useState } from 'react';
import { adminApiFetch, adminMediaUpload, resolveStandingsLogo } from '../utils/authApi';
import { formatDayWeekTitle } from '../utils/tournamentMeta';

const DAY_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

export default function TournamentDetailsTab({
  tournament,
  availableLogos = [],
  onUnauthorized,
  onTournamentUpdated,
  notify
}) {
  const details = tournament?.tournamentDetails || {};
  const [form, setForm] = useState({
    name: details.name || '',
    logo: details.logo || '',
    totalDays: Number(details.totalDays || 1),
    currentDay: Number(details.currentDay || 1),
    stageTitle: details.stageTitle || '',
    groupLabel: details.groupLabel || '',
    caster1Name: details.caster1Name || '',
    caster1Handle: details.caster1Handle || '',
    caster2Name: details.caster2Name || '',
    caster2Handle: details.caster2Handle || ''
  });
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const dirtyRef = useRef(false);
  const logoInputRef = useRef(null);

  useEffect(() => {
    if (!tournament?.tournamentDetails || dirtyRef.current) return;
    const d = tournament.tournamentDetails;
    setForm({
      name: d.name || '',
      logo: d.logo || '',
      totalDays: Number(d.totalDays || 1),
      currentDay: Number(d.currentDay || 1),
      stageTitle: d.stageTitle || '',
      groupLabel: d.groupLabel || '',
      caster1Name: d.caster1Name || '',
      caster1Handle: d.caster1Handle || '',
      caster2Name: d.caster2Name || '',
      caster2Handle: d.caster2Handle || ''
    });
  }, [tournament?.tournamentDetails]);

  const updateField = (patch) => {
    dirtyRef.current = true;
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleTotalDaysChange = (val) => {
    const nextTotal = Math.max(1, Math.min(30, Number(val) || 1));
    updateField({
      totalDays: nextTotal,
      currentDay: Math.min(form.currentDay, nextTotal)
    });
  };

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    try {
      const res = await adminMediaUpload(file, onUnauthorized);
      updateField({ logo: res.url });
      notify('ok', 'Uploaded tournament logo');
    } catch (err) {
      notify('err', err?.message || 'Logo upload failed');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminApiFetch(
        '/api/admin/tournament/details',
        {
          method: 'POST',
          body: JSON.stringify(form)
        },
        onUnauthorized
      );
      dirtyRef.current = false;
      if (typeof onTournamentUpdated === 'function') onTournamentUpdated(res);
      notify('ok', 'Tournament details saved & pushed live to all overlays');
    } catch (err) {
      notify('err', err?.message || 'Failed to save tournament details');
    } finally {
      setSaving(false);
    }
  };

  const dayWeekTitle = formatDayWeekTitle(form.totalDays, form.currentDay);
  const fullSubtitlePreview = form.stageTitle.trim()
    ? `${form.stageTitle.trim().toUpperCase()} • ${dayWeekTitle}`
    : dayWeekTitle;
  const resolvedLogo = resolveStandingsLogo(form.logo);
  const isWeekWise = Number(form.totalDays) > 7;
  const logoOptions = (Array.isArray(availableLogos) ? availableLogos : [])
    .map((item) => (typeof item === 'string'
      ? { key: item, url: item, label: item }
      : { key: item?.url || item?.filename || item?.label, url: item?.url || '', label: item?.label || item?.filename || '' }))
    .filter((item) => item.url);

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <div className="bg-[#140a28]/95 border border-purple-700/60 rounded-md p-4 space-y-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-900/60 pb-3">
          <div>
            <h2 className="font-esports font-black text-2xl uppercase tracking-wide text-[#F6C33B]">
              Tournament Details
            </h2>
            <p className="text-xs text-purple-300/85">
              Manual tournament branding, schedule duration (day / week-wise title), group label, and caster names reflected across all overlays.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded font-esports font-black text-base uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#f59e0b] text-[#1a1000] hover:brightness-110 transition disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Tournament Details'}
          </button>
        </div>

        {/* 1. Tournament Name & Logo */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3 bg-black/35 border border-purple-900/60 rounded p-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              1. Tournament Identity
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                Tournament Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => updateField({ name: e.target.value })}
                placeholder="Enter tournament name..."
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                Tournament Logo
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="w-14 h-14 rounded border border-purple-700/70 bg-[#090414] flex items-center justify-center overflow-hidden flex-shrink-0">
                  {resolvedLogo ? (
                    <img src={resolvedLogo} alt="Tournament Logo" className="w-full h-full object-contain p-1" />
                  ) : (
                    <span className="text-[10px] font-mono text-purple-400 uppercase">No Logo</span>
                  )}
                </div>

                <div className="flex-1 min-w-[200px] space-y-1.5">
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadLogo}
                    />
                    <button
                      type="button"
                      disabled={uploadingLogo}
                      onClick={() => logoInputRef.current?.click()}
                      className="px-3 py-1.5 rounded bg-cyan-500 text-[#071826] font-esports font-black text-xs uppercase tracking-wider hover:brightness-110 disabled:opacity-50"
                    >
                      {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                    </button>
                    {form.logo && (
                      <button
                        type="button"
                        onClick={() => updateField({ logo: '' })}
                        className="px-2.5 py-1.5 rounded bg-red-950/80 border border-red-600/50 text-xs font-bold text-red-200 hover:bg-red-900/70"
                      >
                        Clear
                      </button>
                    )}
                    {logoOptions.length > 0 && (
                      <select
                        value={logoOptions.some((item) => item.url === form.logo) ? form.logo : ''}
                        onChange={(e) => {
                          if (e.target.value) updateField({ logo: e.target.value });
                        }}
                        className="px-2 py-1.5 rounded bg-[#090414] border border-purple-700/60 text-xs text-purple-200 max-w-[180px]"
                      >
                        <option value="">Pick saved logo...</option>
                        {logoOptions.map((item) => (
                          <option key={item.key} value={item.url}>{item.label}</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <input
                    type="text"
                    value={form.logo}
                    onChange={(e) => updateField({ logo: e.target.value })}
                    placeholder="Or paste logo URL / filename"
                    className="w-full px-2.5 py-1 rounded bg-[#090414] border border-purple-800/70 text-xs text-purple-200 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 2. Tournament Days & Titles */}
          <div className="space-y-3 bg-black/35 border border-purple-900/60 rounded p-3.5">
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              2. Tournament Duration, Stage &amp; Group Titles
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                  No. of Days Tournament Is
                </label>
                <select
                  value={form.totalDays}
                  onChange={(e) => handleTotalDaysChange(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm font-bold text-amber-300 focus:outline-none focus:border-cyan-400"
                >
                  {DAY_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} {d === 1 ? 'Day' : 'Days'} {d > 7 ? `(${Math.ceil(d / 7)} Weeks — Week-wise)` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                  {isWeekWise ? 'Active Week & Day' : 'Active Day'}
                </label>
                <select
                  value={form.currentDay}
                  onChange={(e) => updateField({ currentDay: Number(e.target.value) || 1 })}
                  className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm font-bold text-cyan-300 focus:outline-none focus:border-cyan-400"
                >
                  {Array.from({ length: Math.max(1, Number(form.totalDays) || 1) }, (_, i) => i + 1).map((d) => {
                    const label = isWeekWise
                      ? `${formatDayWeekTitle(form.totalDays, d)} (Day ${d})`
                      : `DAY ${d}`;
                    return (
                      <option key={d} value={d}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="px-3 py-2 rounded bg-[#1b0c36]/80 border border-purple-700/50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-purple-300">
                {isWeekWise ? 'Exceeds 7 days → Week-wise title:' : 'Day title:'}
              </span>
              <span className="font-esports font-black text-base uppercase tracking-wider text-emerald-300">
                {fullSubtitlePreview}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                  Stage / Event Title (Optional)
                </label>
                <input
                  type="text"
                  value={form.stageTitle}
                  onChange={(e) => updateField({ stageTitle: e.target.value })}
                  placeholder="e.g. GRAND FINALS"
                  className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                  Group Name (Optional)
                </label>
                <input
                  type="text"
                  value={form.groupLabel}
                  onChange={(e) => updateField({ groupLabel: e.target.value })}
                  placeholder="e.g. GROUP A"
                  className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 3. Caster Names (Shown Below Camera Canvases on Casters Desk) */}
        <div className="bg-black/35 border border-purple-900/60 rounded p-3.5 space-y-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              3. Caster Names (Displayed Below Camera Canvases)
            </div>
            <p className="text-[11px] text-purple-300/75 mt-0.5">
              Reflects directly below the two caster camera cutouts on the Casters Desk (<code className="text-cyan-300">/?view=casters</code>).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                Caster 1 Name (Left Canvas)
              </label>
              <input
                type="text"
                value={form.caster1Name}
                onChange={(e) => updateField({ caster1Name: e.target.value })}
                placeholder="Enter Caster 1 name..."
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                Caster 1 @handle
              </label>
              <input
                type="text"
                value={form.caster1Handle}
                onChange={(e) => updateField({ caster1Handle: e.target.value })}
                placeholder="@handle"
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                Caster 2 Name (Right Canvas)
              </label>
              <input
                type="text"
                value={form.caster2Name}
                onChange={(e) => updateField({ caster2Name: e.target.value })}
                placeholder="Enter Caster 2 name..."
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold text-purple-200 mb-1">
                Caster 2 @handle
              </label>
              <input
                type="text"
                value={form.caster2Handle}
                onChange={(e) => updateField({ caster2Handle: e.target.value })}
                placeholder="@handle"
                className="w-full px-3 py-2 rounded bg-[#090414] border border-purple-700/60 text-sm text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
