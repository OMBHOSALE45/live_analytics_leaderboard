const CANONICAL_SLOTS = [
  { colorName: 'GRAY', color: '#A49696', name: 'TEAM 1', tag: '1' },
  { colorName: 'COBALT BLUE', color: '#214997', name: 'TEAM 2', tag: '2' },
  { colorName: 'RED', color: '#B90101', name: 'TEAM 3', tag: '3' },
  { colorName: 'PINK', color: '#FD01AD', name: 'TEAM 4', tag: '4' },
  { colorName: 'PURPLE', color: '#7A2AC3', name: 'TEAM 5', tag: '5' },
  { colorName: 'BLUE', color: '#0056FE', name: 'TEAM 6', tag: '6' },
  { colorName: 'CYAN', color: '#109BB6', name: 'TEAM 7', tag: '7' },
  { colorName: 'MINT GREEN', color: '#01D9A0', name: 'TEAM 8', tag: '8' },
  { colorName: 'GREEN', color: '#009D00', name: 'TEAM 9', tag: '9' },
  { colorName: 'YELLOW', color: '#D6D602', name: 'TEAM 10', tag: '10' },
  { colorName: 'ORANGE', color: '#FD6000', name: 'TEAM 11', tag: '11' },
  { colorName: 'BROWN', color: '#946401', name: 'TEAM 12', tag: '12' }
];

// Initial 12-team baseline shown immediately on frontend startup before live stream scans arrive
export const initialTeams = CANONICAL_SLOTS.map((slot, idx) => ({
  id: `team-${slot.colorName.toLowerCase().replace(/\s+/g, '-')}`,
  name: slot.name,
  clanTag: slot.tag,
  color: slot.color,
  colorName: slot.colorName,
  elims: 0,
  kills: 0,
  points: 0,
  killPoints: 0,
  placementPoints: 0,
  visionKills: 0,
  visionAlive: 4,
  adminOverrides: { killDelta: 0, pointsDelta: 0, forceDead: null },
  defaultRank: idx + 1,
  rank: idx + 1,
  alive: 4,
  totalPlayers: 4,
  damage: 0,
  hp: 100,
  isSpectated: false,
  players: [1, 2, 3, 4].map((slotNum) => ({
    slot: slotNum,
    name: `Player_${slotNum}`,
    kills: 0,
    alive: true,
    hp: 100,
    hpState: 'ALIVE'
  }))
}));

export function getRankSuffix(rank) {
  return rank.toString().padStart(2, '0');
}
