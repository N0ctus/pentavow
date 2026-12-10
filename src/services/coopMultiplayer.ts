import { joinRoom, Room } from 'trystero';
import { JobType } from '../types/game';
import { AuthMode } from './accountSyncService';
import { getPerformanceProfile, subscribePerformanceMode } from '../utils/performanceMode';

export type RemotePeerState = {
  peerId: string;
  name: string;
  hunterTag?: string;
  title: string;
  job: JobType;
  skin?: string;
  level: number;
  realmId: string;
  x: number;
  y: number;
  isWalking: boolean;
  facingLeft: boolean;
  authMode: AuthMode;
  activeEnemyId: string | null;
  hp: number;
  maxHp: number;
  lastSeen: number;
  lastEmote?: { text: string; ts: number };
};

export type CoopBattleHitEvent = {
  peerId: string;
  playerName: string;
  realmId: string;
  enemyId: string;
  damage: number;
  isCrit: boolean;
  ts: number;
};

export type CoopBattleHealEvent = {
  peerId: string;
  healerName: string;
  realmId: string;
  enemyId: string;
  amount: number;
  ts: number;
};

export type CoopEmoteEvent = {
  peerId: string;
  playerName: string;
  realmId: string;
  text: string;
  ts: number;
};

export type CoopDuelEventKind =
  | 'CHALLENGE'
  | 'ACCEPT'
  | 'DECLINE'
  | 'STRIKE'
  | 'GUARD'
  | 'STAGGER'
  | 'ROUND_WIN'
  | 'FORFEIT';

export type CoopDuelEvent = {
  duelId: string;
  kind: CoopDuelEventKind;
  fromPeerId: string;
  toPeerId: string;
  fromName: string;
  fromTag?: string;
  fromTitle?: string;
  fromJob: JobType;
  fromSkin?: string;
  fromLevel: number;
  fromElo: number;
  fromMaxHp: number;
  damage?: number;
  isCrit?: boolean;
  isUlt?: boolean;
  skillName?: string;
  guarding?: boolean;
  ts: number;
};

export interface CoopState {
  roomCode: string;
  localPeerId: string;
  transportMode: 'local+p2p' | 'local-only';
  peers: Record<string, RemotePeerState>;
}

const PEER_ID_KEY = 'pentavow_coop_peer_id_v1';
const ROOM_STORAGE_KEY = 'pentavow_coop_room_v1';
const APP_ID = 'pentavow-coop-v1';
const PEER_STALE_MS = 7000;

function getOrCreatePeerId(): string {
  try {
    const existing = sessionStorage.getItem(PEER_ID_KEY);
    if (existing) return existing;
    const created = `hunter-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(PEER_ID_KEY, created);
    return created;
  } catch {
    return `hunter-${Math.random().toString(36).slice(2, 8)}`;
  }
}

function getInitialRoomCode(): string {
  if (typeof window !== 'undefined') {
    const urlRoom = new URLSearchParams(window.location.search).get('room');
    if (urlRoom && urlRoom.trim()) {
      return urlRoom.trim().toUpperCase().slice(0, 24);
    }
    try {
      const saved = localStorage.getItem(ROOM_STORAGE_KEY);
      if (saved && saved.trim()) return saved.trim().toUpperCase().slice(0, 24);
    } catch {
      // Ignore
    }
  }
  return 'PENTAVOW-1';
}

type LocalPayload =
  | { type: 'presence'; data: RemotePeerState }
  | { type: 'hit'; data: CoopBattleHitEvent }
  | { type: 'heal'; data: CoopBattleHealEvent }
  | { type: 'emote'; data: CoopEmoteEvent }
  | { type: 'duel'; data: CoopDuelEvent }
  | { type: 'leave'; peerId: string };

let state: CoopState = {
  roomCode: getInitialRoomCode(),
  localPeerId: typeof window !== 'undefined' ? getOrCreatePeerId() : 'hunter-ssr',
  transportMode: 'local-only',
  peers: {},
};

let bc: BroadcastChannel | null = null;
let nostrRoom: Room | null = null;
let sendP2PPresence: ((data: RemotePeerState) => void) | null = null;
let sendP2PHit: ((data: CoopBattleHitEvent) => void) | null = null;
let sendP2PHeal: ((data: CoopBattleHealEvent) => void) | null = null;
let sendP2PEmote: ((data: CoopEmoteEvent) => void) | null = null;
let sendP2PDuel: ((data: CoopDuelEvent) => void) | null = null;
let lastPresencePayload: RemotePeerState | null = null;
let localMotionMeta: { isWalking: boolean; facingLeft: boolean; updatedAt: number } = {
  isWalking: false,
  facingLeft: false,
  updatedAt: 0,
};

export function markLocalMotion(isWalking: boolean, facingLeft: boolean) {
  localMotionMeta = { isWalking, facingLeft, updatedAt: Date.now() };
}

export function getLocalMotion(): { isWalking: boolean; facingLeft: boolean } {
  const fresh = Date.now() - localMotionMeta.updatedAt < 450;
  return {
    isWalking: fresh ? localMotionMeta.isWalking : false,
    facingLeft: localMotionMeta.facingLeft,
  };
}

export function getCoopInviteUrl(roomCode = state.roomCode): string {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  } catch {
    return `?room=${encodeURIComponent(roomCode)}`;
  }
}

const stateListeners = new Set<() => void>();
const hitListeners = new Set<(ev: CoopBattleHitEvent) => void>();
const healListeners = new Set<(ev: CoopBattleHealEvent) => void>();
const emoteListeners = new Set<(ev: CoopEmoteEvent) => void>();
const duelListeners = new Set<(ev: CoopDuelEvent) => void>();

function notifyCoop() {
  stateListeners.forEach(fn => fn());
}

function recordPeerEmote(ev: CoopEmoteEvent) {
  if (!ev || !ev.peerId || typeof ev.text !== 'string') return;
  const existing = state.peers[ev.peerId];
  if (!existing) return;
  state = {
    ...state,
    peers: {
      ...state.peers,
      [ev.peerId]: {
        ...existing,
        lastEmote: { text: ev.text.slice(0, 48), ts: Date.now() },
      },
    },
  };
  notifyCoop();
}

const VALID_JOBS = new Set<string>([
  'WARRIOR', 'GUARDIAN', 'BERSERKER', 'ROGUE', 'ASSASSIN', 'HUNTER',
  'MAGE', 'ARCHMAGE', 'WARLOCK', 'DEATH_KNIGHT', 'DEMON_HUNTER',
  'PRIEST', 'PALADIN', 'DRUID', 'SHAMAN', 'MONK', 'EVOKER',
  'VANGUARD', 'SPELLWEAVER', 'LIGHTBEARER', 'SHADOWBLADE',
]);

function handleIncomingPresence(raw: RemotePeerState) {
  try {
    if (!raw || typeof raw.peerId !== 'string' || !raw.peerId || raw.peerId === state.localPeerId) return;
    const safeJob = (typeof raw.job === 'string' && VALID_JOBS.has(raw.job) ? raw.job : 'WARRIOR') as JobType;
    const safeMaxHp = Number.isFinite(raw.maxHp) && raw.maxHp > 0 ? Math.round(raw.maxHp) : 1000;
    const safeHp = Number.isFinite(raw.hp) && raw.hp >= 0 ? Math.min(safeMaxHp, Math.round(raw.hp)) : safeMaxHp;
    const peer: RemotePeerState = {
      peerId: raw.peerId.slice(0, 48),
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 28) : 'Hunter',
      hunterTag: typeof raw.hunterTag === 'string' ? raw.hunterTag.slice(0, 12) : undefined,
      title: typeof raw.title === 'string' ? raw.title.slice(0, 32) : 'Hunter',
      job: safeJob,
      skin: typeof raw.skin === 'string' ? raw.skin.slice(0, 40) : undefined,
      level: Number.isFinite(raw.level) && raw.level >= 1 ? Math.round(raw.level) : 1,
      realmId: typeof raw.realmId === 'string' && raw.realmId ? raw.realmId : 'whispering-glade',
      x: Number.isFinite(raw.x) ? Math.max(0, Math.min(2880, raw.x)) : 1452,
      y: Number.isFinite(raw.y) ? Math.max(0, Math.min(2880, raw.y)) : 2628,
      isWalking: Boolean(raw.isWalking),
      facingLeft: Boolean(raw.facingLeft),
      authMode: raw.authMode || 'guest',
      activeEnemyId: typeof raw.activeEnemyId === 'string' ? raw.activeEnemyId : null,
      hp: safeHp,
      maxHp: safeMaxHp,
      lastSeen: Date.now(),
      lastEmote: state.peers[raw.peerId]?.lastEmote,
    };
    state = {
      ...state,
      peers: {
        ...state.peers,
        [peer.peerId]: peer,
      },
    };
    notifyCoop();
  } catch {
    // Ignore malformed peer presence packet
  }
}

function handleIncomingLeave(peerId: string) {
  if (!state.peers[peerId]) return;
  const next = { ...state.peers };
  delete next[peerId];
  state = { ...state, peers: next };
  notifyCoop();
}

function teardownTransports() {
  if (bc) {
    try {
      bc.postMessage({ type: 'leave', peerId: state.localPeerId } satisfies LocalPayload);
      bc.close();
    } catch {
      // Ignore
    }
    bc = null;
  }
  if (nostrRoom) {
    try {
      nostrRoom.leave();
    } catch {
      // Ignore
    }
    nostrRoom = null;
  }
  sendP2PPresence = null;
  sendP2PHit = null;
  sendP2PHeal = null;
  sendP2PEmote = null;
  sendP2PDuel = null;
}

export function initCoopRoom(roomCodeInput?: string) {
  if (typeof window === 'undefined') return;
  const roomCode = (roomCodeInput || state.roomCode || 'PENTAVOW-1')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24) || 'PENTAVOW-1';

  teardownTransports();

  try {
    localStorage.setItem(ROOM_STORAGE_KEY, roomCode);
  } catch {
    // Ignore
  }

  state = {
    ...state,
    roomCode,
    peers: {},
    transportMode: 'local-only',
  };

  // 1. Instant zero-cost same-browser multi-tab channel (works even offline)
  if ('BroadcastChannel' in window) {
    bc = new BroadcastChannel(`pentavow_coop_${roomCode}`);
    bc.onmessage = (event: MessageEvent<LocalPayload>) => {
      const msg = event.data;
      if (!msg) return;
      if (msg.type === 'presence') handleIncomingPresence(msg.data);
      else if (msg.type === 'leave') handleIncomingLeave(msg.peerId);
      else if (msg.type === 'hit' && msg.data.peerId !== state.localPeerId) {
        hitListeners.forEach(fn => fn(msg.data));
      } else if (msg.type === 'heal' && msg.data.peerId !== state.localPeerId) {
        healListeners.forEach(fn => fn(msg.data));
      } else if (msg.type === 'emote' && msg.data.peerId !== state.localPeerId) {
        recordPeerEmote(msg.data);
        emoteListeners.forEach(fn => fn(msg.data));
      } else if (msg.type === 'duel' && msg.data.fromPeerId !== state.localPeerId) {
        duelListeners.forEach(fn => fn(msg.data));
      }
    };
  }

  // 2. Serverless P2P WebRTC over curated fast Nostr relays (skip when user enabled Low-Data Phone Saver)
  const perf = getPerformanceProfile();
  if (perf.lowDataCoop) {
    state = { ...state, transportMode: 'local-only' };
  } else {
    try {
      nostrRoom = joinRoom(
        {
          appId: APP_ID,
          relayConfig: {
            urls: [
              'wss://relay.primal.net',
              'wss://nos.lol',
              'wss://relay.nostr.net',
              'wss://relay.ditto.pub',
              'wss://nostr-01.yakihonne.com',
            ],
            redundancy: perf.ecoActive ? 2 : 3,
          },
        },
        roomCode
      );
      const presAction = nostrRoom.makeAction<RemotePeerState>('presence');
      const hitAction = nostrRoom.makeAction<CoopBattleHitEvent>('hit');
      const healAction = nostrRoom.makeAction<CoopBattleHealEvent>('heal');
      const emoteAction = nostrRoom.makeAction<CoopEmoteEvent>('emote');
      const duelAction = nostrRoom.makeAction<CoopDuelEvent>('duel');

      sendP2PPresence = data => {
        void presAction.send(data).catch(() => {});
      };
      sendP2PHit = data => {
        void hitAction.send(data).catch(() => {});
      };
      sendP2PHeal = data => {
        void healAction.send(data).catch(() => {});
      };
      sendP2PEmote = data => {
        void emoteAction.send(data).catch(() => {});
      };
      sendP2PDuel = data => {
        void duelAction.send(data).catch(() => {});
      };

      presAction.onMessage(data => handleIncomingPresence(data));
      hitAction.onMessage(data => {
        if (data.peerId !== state.localPeerId) hitListeners.forEach(fn => fn(data));
      });
      healAction.onMessage(data => {
        if (data.peerId !== state.localPeerId) healListeners.forEach(fn => fn(data));
      });
      emoteAction.onMessage(data => {
        if (data.peerId !== state.localPeerId) {
          recordPeerEmote(data);
          emoteListeners.forEach(fn => fn(data));
        }
      });
      duelAction.onMessage(data => {
        if (data.fromPeerId !== state.localPeerId) {
          duelListeners.forEach(fn => fn(data));
        }
      });

      nostrRoom.onPeerJoin(() => {
        if (lastPresencePayload) sendP2PPresence?.(lastPresencePayload);
      });
      nostrRoom.onPeerLeave(({ peerId: rtPeerId }) => {
        if (state.peers[rtPeerId]) handleIncomingLeave(rtPeerId);
      });

      state = { ...state, transportMode: 'local+p2p' };
    } catch {
      state = { ...state, transportMode: 'local-only' };
    }
  }

  notifyCoop();
  if (lastPresencePayload) {
    broadcastPresence(lastPresencePayload);
  }
}

export function broadcastPresence(payload: Omit<RemotePeerState, 'peerId' | 'lastSeen'>) {
  const full: RemotePeerState = {
    ...payload,
    peerId: state.localPeerId,
    lastSeen: Date.now(),
  };
  lastPresencePayload = full;

  if (bc) {
    try {
      bc.postMessage({ type: 'presence', data: full } satisfies LocalPayload);
    } catch {
      // Ignore
    }
  }
  if (sendP2PPresence) {
    try {
      sendP2PPresence(full);
    } catch {
      // Ignore
    }
  }
}

export function broadcastBattleHit(realmId: string, enemyId: string, damage: number, playerName: string, isCrit: boolean) {
  if (!enemyId || damage <= 0) return;
  const ev: CoopBattleHitEvent = {
    peerId: state.localPeerId,
    playerName,
    realmId,
    enemyId,
    damage,
    isCrit,
    ts: Date.now(),
  };
  bc?.postMessage({ type: 'hit', data: ev } satisfies LocalPayload);
  try {
    sendP2PHit?.(ev);
  } catch {
    // Ignore
  }
}

export function broadcastBattleHeal(realmId: string, enemyId: string, amount: number, healerName: string) {
  if (!enemyId || amount <= 0) return;
  const ev: CoopBattleHealEvent = {
    peerId: state.localPeerId,
    healerName,
    realmId,
    enemyId,
    amount,
    ts: Date.now(),
  };
  bc?.postMessage({ type: 'heal', data: ev } satisfies LocalPayload);
  try {
    sendP2PHeal?.(ev);
  } catch {
    // Ignore
  }
}

export function broadcastCoopEmote(realmId: string, text: string, playerName: string) {
  const ev: CoopEmoteEvent = {
    peerId: state.localPeerId,
    playerName,
    realmId,
    text,
    ts: Date.now(),
  };
  bc?.postMessage({ type: 'emote', data: ev } satisfies LocalPayload);
  try {
    sendP2PEmote?.(ev);
  } catch {
    // Ignore
  }
}

export function getCoopState(): CoopState {
  return state;
}

export function subscribeCoopState(listener: () => void): () => void {
  stateListeners.add(listener);
  return () => stateListeners.delete(listener);
}

export function subscribeCoopHits(listener: (ev: CoopBattleHitEvent) => void): () => void {
  hitListeners.add(listener);
  return () => hitListeners.delete(listener);
}

export function subscribeCoopHeals(listener: (ev: CoopBattleHealEvent) => void): () => void {
  healListeners.add(listener);
  return () => healListeners.delete(listener);
}

export function subscribeCoopEmotes(listener: (ev: CoopEmoteEvent) => void): () => void {
  emoteListeners.add(listener);
  return () => emoteListeners.delete(listener);
}

export function broadcastCoopDuel(ev: Omit<CoopDuelEvent, 'fromPeerId' | 'ts'>) {
  const full: CoopDuelEvent = {
    ...ev,
    fromPeerId: state.localPeerId,
    ts: Date.now(),
  };
  bc?.postMessage({ type: 'duel', data: full } satisfies LocalPayload);
  try {
    sendP2PDuel?.(full);
  } catch {
    // Ignore
  }
}

export function subscribeCoopDuels(listener: (ev: CoopDuelEvent) => void): () => void {
  duelListeners.add(listener);
  return () => duelListeners.delete(listener);
}

if (typeof window !== 'undefined') {
  initCoopRoom();
  let prevLowData = getPerformanceProfile().lowDataCoop;
  subscribePerformanceMode(() => {
    const nextLowData = getPerformanceProfile().lowDataCoop;
    if (nextLowData !== prevLowData) {
      prevLowData = nextLowData;
      initCoopRoom(state.roomCode);
    }
  });

  setInterval(() => {
    if (document.hidden) return;
    const now = Date.now();
    let changed = false;
    const nextPeers: Record<string, RemotePeerState> = {};
    for (const [id, peer] of Object.entries(state.peers)) {
      if (now - peer.lastSeen <= PEER_STALE_MS) {
        if (peer.lastEmote && now - peer.lastEmote.ts > 4000) {
          nextPeers[id] = { ...peer, lastEmote: undefined };
          changed = true;
        } else {
          nextPeers[id] = peer;
        }
      } else {
        changed = true;
      }
    }
    if (changed) {
      state = { ...state, peers: nextPeers };
      notifyCoop();
    }
  }, 2000);

  window.addEventListener('beforeunload', () => {
    teardownTransports();
  });
}
