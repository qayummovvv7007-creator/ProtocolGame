'use client';

// ─── Constants ────────────────────────────────────────────────────────────────
export const ROOMS = ['BRIDGE', 'STORAGE', 'ELECTRICAL', 'MEDBAY', 'REACTOR', 'AIRLOCK'];
export const WEAPONS = ['LASER_GUN', 'STUN_BATON'];
export const GAME_DURATION = 420; // 7 minutes
export const MAX_OXYGEN = 100;
export const TASK_CODES = [
  { id: 'T1', room: 'ELECTRICAL', label: 'Restore Power Grid', code: 'PWR-7749' },
  { id: 'T2', room: 'STORAGE', label: 'Log Cargo Manifest', code: 'CARGO-22' },
  { id: 'T3', room: 'REACTOR', label: 'Align Fuel Rods', code: 'FUEL-555' },
  { id: 'T4', room: 'MEDBAY', label: 'Run Diagnostics', code: 'DIAG-881' },
  { id: 'T5', room: 'BRIDGE', label: 'Update Nav Charts', code: 'NAV-4421' },
];

export const AVATAR_COLORS = [
  { name: 'VIPER', color: '#00ff9d', bg: 'rgba(0,255,157,0.1)' },
  { name: 'FROST', color: '#00ccff', bg: 'rgba(0,204,255,0.1)' },
  { name: 'BLAZE', color: '#ffaa00', bg: 'rgba(255,170,0,0.1)' },
  { name: 'NOVA', color: '#ff44aa', bg: 'rgba(255,68,170,0.1)' },
  { name: 'VOID', color: '#bb44ff', bg: 'rgba(187,68,255,0.1)' },
  { name: 'RUST', color: '#ff6600', bg: 'rgba(255,102,0,0.1)' },
];

// ─── Room Code Generator ───────────────────────────────────────────────────────
export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// ─── Initial Game State ────────────────────────────────────────────────────────
export function createInitialGameState(roomCode, hostId, hostName) {
  const host = createPlayer(hostId, hostName, 0, true);
  return {
    roomCode,
    phase: 'LOBBY', // LOBBY | PLAYING | LOCKDOWN | ROUND_END
    players: { [hostId]: host },
    playerOrder: [hostId],
    imposter: null,
    timeLeft: GAME_DURATION,
    oxygen: MAX_OXYGEN,
    lockdownActive: false,
    lockdownBy: null,
    lockdownCooldown: 0,
    tasks: TASK_CODES.map(t => ({ ...t, completedBy: [] })),
    weapons: generateWeaponSpawns(),
    packages: generatePackages(),
    deliveries: [],
    eliminatedPlayers: [],
    winner: null, // 'CREWMATES' | 'IMPOSTER'
    chatLog: [],
    killLog: [],
    lastUpdate: Date.now(),
  };
}

export function createPlayer(id, name, colorIndex, isHost = false) {
  return {
    id,
    name: name.slice(0, 12).toUpperCase(),
    colorIndex,
    isHost,
    isAlive: true,
    role: null, // assigned on game start
    room: 'BRIDGE',
    health: 100,
    hasPackage: false,
    hasWeapon: null,
    tasksCompleted: [],
    kills: 0,
    ready: false,
  };
}

export function generateWeaponSpawns() {
  return ROOMS.slice(0, 4).map((room, i) => ({
    id: `W${i}`,
    type: WEAPONS[i % WEAPONS.length],
    room,
    available: true,
    spawnTime: Math.floor(Math.random() * 60) + 30,
  }));
}

export function generatePackages() {
  return [
    { id: 'PKG-A', room: 'STORAGE', destination: 'ELECTRICAL', label: 'RELAY COIL', delivered: false },
    { id: 'PKG-B', room: 'REACTOR', destination: 'MEDBAY', label: 'BIO SAMPLE', delivered: false },
    { id: 'PKG-C', room: 'BRIDGE', destination: 'STORAGE', label: 'SUPPLY KIT', delivered: false },
  ];
}

// ─── Game Actions ──────────────────────────────────────────────────────────────
export function assignRoles(state) {
  const ids = [...state.playerOrder];
  const imposterIdx = Math.floor(Math.random() * ids.length);
  const newPlayers = { ...state.players };
  ids.forEach((id, i) => {
    newPlayers[id] = {
      ...newPlayers[id],
      role: i === imposterIdx ? 'IMPOSTER' : 'CREWMATE',
    };
  });
  return {
    ...state,
    players: newPlayers,
    imposter: ids[imposterIdx],
    phase: 'PLAYING',
  };
}

export function checkWinCondition(state) {
  const alivePlayers = state.playerOrder.filter(id => state.players[id].isAlive);
  const aliveImposter = state.players[state.imposter]?.isAlive;
  const aliveCrewmates = alivePlayers.filter(id => state.players[id].role === 'CREWMATE');
  const totalTasks = state.tasks.length * state.playerOrder.filter(id => state.players[id].role === 'CREWMATE').length;
  const completedTasks = state.tasks.reduce((sum, t) => sum + t.completedBy.length, 0);

  if (!aliveImposter) return { ...state, winner: 'CREWMATES', phase: 'ROUND_END' };
  if (aliveCrewmates.length <= 1) return { ...state, winner: 'IMPOSTER', phase: 'ROUND_END' };
  if (completedTasks >= totalTasks) return { ...state, winner: 'CREWMATES', phase: 'ROUND_END' };
  if (state.oxygen <= 0) return { ...state, winner: 'IMPOSTER', phase: 'ROUND_END' };
  return state;
}

// ─── BroadcastChannel Multiplayer Sync ────────────────────────────────────────
const CHANNEL_NAME = 'protocol_lockdown';
let channel = null;
const subscribers = new Set();

export function getChannel() {
  if (typeof window === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

export function broadcastAction(action) {
  const ch = getChannel();
  if (ch) ch.postMessage(action);
}

export function subscribeToChannel(callback) {
  const ch = getChannel();
  if (!ch) return () => {};
  
  const handler = (e) => callback(e.data);
  ch.addEventListener('message', handler);
  subscribers.add(handler);
  
  return () => {
    ch.removeEventListener('message', handler);
    subscribers.delete(handler);
  };
}

// ─── LocalStorage persistence ─────────────────────────────────────────────────
export function saveGameToStorage(roomCode, state) {
  try {
    localStorage.setItem(`plg_${roomCode}`, JSON.stringify(state));
  } catch (_) {}
}

export function loadGameFromStorage(roomCode) {
  try {
    const raw = localStorage.getItem(`plg_${roomCode}`);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

export function clearGameFromStorage(roomCode) {
  try {
    localStorage.removeItem(`plg_${roomCode}`);
  } catch (_) {}
}