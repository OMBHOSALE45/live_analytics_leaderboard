export function buildDefaultZonePhases(totalZones = 7) {
  const count = Math.max(1, Math.min(12, Number(totalZones) || 7));
  const phases = [];
  for (let z = 1; z <= count; z += 1) {
    if (z === 1) phases.push({ zone: 1, delaySec: 180, shrinkSec: 60 });
    else if (z === 2) phases.push({ zone: 2, delaySec: 150, shrinkSec: 45 });
    else if (z === 3) phases.push({ zone: 3, delaySec: 120, shrinkSec: 40 });
    else phases.push({ zone: z, delaySec: 90, shrinkSec: 30 });
  }
  return phases;
}

export function formatMMSS(sec) {
  const safe = Math.max(0, Math.ceil(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatElapsedMMSS(sec) {
  const safe = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function computeTimerSnapshot(timerSession, nowMs = Date.now()) {
  if (!timerSession?.active || !timerSession?.startedAtMs) {
    return { active: false, elapsedSec: 0, formatted: '00:00' };
  }
  const adjNow = nowMs + (Number(timerSession._clockOffsetMs) || 0);
  const elapsedSec = Math.max(0, (adjNow - Number(timerSession.startedAtMs)) / 1000);
  return {
    active: true,
    elapsedSec,
    formatted: formatElapsedMMSS(elapsedSec)
  };
}

export function computeZoneSnapshot(zoneSession, fallbackZoneConfig = null, nowMs = Date.now()) {
  const phases = Array.isArray(zoneSession?.phases) && zoneSession.phases.length > 0
    ? zoneSession.phases
    : (Array.isArray(fallbackZoneConfig?.phases) && fallbackZoneConfig.phases.length > 0
      ? fallbackZoneConfig.phases
      : buildDefaultZonePhases(fallbackZoneConfig?.totalZones || 7));
  const rawAppear = zoneSession?.firstZoneAppearSec !== undefined
    ? zoneSession.firstZoneAppearSec
    : fallbackZoneConfig?.firstZoneAppearSec;
  const firstZoneAppearSec = Math.max(0, Math.min(3600, Math.round(Number(rawAppear) || 0)));

  const totalZones = phases.length;
  if (!zoneSession?.active || !zoneSession?.startedAtMs) {
    return {
      active: false,
      phase: 'idle',
      currentZone: 0,
      remainingZones: totalZones,
      totalZones,
      firstZoneAppearSec,
      phaseRemainingSec: 0,
      phaseDurationSec: 0,
      progress: 0,
      phases
    };
  }

  const adjNow = nowMs + (Number(zoneSession._clockOffsetMs) || 0);
  let elapsed = Math.max(0, (adjNow - Number(zoneSession.startedAtMs)) / 1000 + (Number(zoneSession.offsetSec) || 0));

  if (firstZoneAppearSec > 0) {
    if (elapsed < firstZoneAppearSec) {
      return {
        active: true,
        phase: 'appear',
        currentZone: 0,
        remainingZones: totalZones,
        totalZones,
        firstZoneAppearSec,
        phaseRemainingSec: Math.max(0, firstZoneAppearSec - elapsed),
        phaseDurationSec: firstZoneAppearSec,
        progress: Math.max(0, Math.min(1, elapsed / firstZoneAppearSec)),
        phases
      };
    }
    elapsed -= firstZoneAppearSec;
  }

  for (let i = 0; i < phases.length; i += 1) {
    const p = phases[i];
    const zNum = Number(p.zone) || (i + 1);
    const delaySec = Math.max(1, Number(p.delaySec) || 90);
    const shrinkSec = Math.max(1, Number(p.shrinkSec) || 30);

    if (elapsed < delaySec) {
      return {
        active: true,
        phase: 'delay',
        currentZone: zNum,
        remainingZones: Math.max(0, totalZones - zNum),
        totalZones,
        firstZoneAppearSec,
        phaseRemainingSec: Math.max(0, delaySec - elapsed),
        phaseDurationSec: delaySec,
        progress: Math.max(0, Math.min(1, elapsed / delaySec)),
        phases
      };
    }
    elapsed -= delaySec;

    if (elapsed < shrinkSec) {
      return {
        active: true,
        phase: 'shrinking',
        currentZone: zNum,
        remainingZones: Math.max(0, totalZones - zNum),
        totalZones,
        firstZoneAppearSec,
        phaseRemainingSec: Math.max(0, shrinkSec - elapsed),
        phaseDurationSec: shrinkSec,
        progress: Math.max(0, Math.min(1, elapsed / shrinkSec)),
        phases
      };
    }
    elapsed -= shrinkSec;
  }

  return {
    active: true,
    phase: 'complete',
    currentZone: totalZones,
    remainingZones: 0,
    totalZones,
    firstZoneAppearSec,
    phaseRemainingSec: 0,
    phaseDurationSec: 0,
    progress: 1,
    phases
  };
}

