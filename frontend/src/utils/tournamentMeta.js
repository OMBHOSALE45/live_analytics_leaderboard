import { resolveStandingsLogo } from './authApi';

export function formatDayWeekTitle(totalDaysRaw = 1, currentDayRaw = 1) {
  const totalDays = Math.max(1, Math.min(30, Math.round(Number(totalDaysRaw) || 1)));
  const currentDay = Math.max(1, Math.min(totalDays, Math.round(Number(currentDayRaw) || 1)));
  if (totalDays > 7) {
    const week = Math.ceil(currentDay / 7);
    const dayInWeek = ((currentDay - 1) % 7) + 1;
    return `WEEK ${week} DAY ${dayInWeek}`;
  }
  return `DAY ${currentDay}`;
}

export function resolveTournamentLogoUrl(header = {}, tournamentDetails = null) {
  const raw = header?.logo || tournamentDetails?.logo || '';
  return resolveStandingsLogo(raw);
}

export function resolveTournamentBrand(header = {}, tournamentDetails = null) {
  return String(
    tournamentDetails?.name
    || header?.brandTitle
    || header?.brand
    || ''
  ).trim();
}

export function resolveTournamentSubtitle(header = {}, tournamentDetails = null) {
  if (tournamentDetails && (Number(tournamentDetails.totalDays) > 0 || tournamentDetails.stageTitle)) {
    const dayTitle = formatDayWeekTitle(tournamentDetails.totalDays, tournamentDetails.currentDay);
    return tournamentDetails.stageTitle
      ? `${String(tournamentDetails.stageTitle).trim()} • ${dayTitle}`
      : dayTitle;
  }
  return String(header?.subtitle || '').trim();
}

export function resolveTournamentGroup(header = {}, tournamentDetails = null) {
  return String(
    header?.groupLabel !== undefined && header?.groupLabel !== ''
      ? header.groupLabel
      : (tournamentDetails?.groupLabel || '')
  ).trim();
}

export function getTournamentInitials(name = '') {
  const clean = String(name || '').trim().toUpperCase();
  if (!clean) return 'LIVE';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words.slice(0, 4).map((w) => w[0]).join('');
  }
  return clean.slice(0, 4);
}
