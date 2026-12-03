import { schnorr } from '@noble/secp256k1';
import { PlayerProfile } from '../types/game';
import {
  clearAllPentavowCookies,
  readAuthCookie,
  saveAuthCookie,
} from '../utils/cookiePersistence';
import { isEcoModeActive } from '../utils/performanceMode';

export type AuthMode = 'guest' | 'account';

export interface AccountUserInfo {
  username: string;
  pubkey: string;
}

export type CloudSyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface AccountSyncState {
  chosen: boolean;
  mode: AuthMode;
  user: AccountUserInfo | null;
  lastSyncedAt: number | null;
  syncStatus: CloudSyncStatus;
  errorMessage: string | null;
}

export interface CloudSavePayload {
  version: number;
  username: string;
  updatedAt: number;
  currentRealmId: string;
  player: PlayerProfile;
}

export interface LocalSaveSnapshot {
  player: PlayerProfile;
  currentRealmId: string;
  updatedAt?: number;
}

interface StoredAccountMeta {
  chosen: boolean;
  mode: AuthMode;
  user?: AccountUserInfo | null;
  lastSyncedAt?: number | null;
  secretHex?: string | null;
  aesHex?: string | null;
  accountTag?: string | null;
}

interface DerivedAccountCredentials {
  username: string;
  accountTag: string;
  secretKey: Uint8Array;
  secretHex: string;
  pubkey: string;
  aesHex: string;
  aesKey: CryptoKey;
}

interface NostrEvent {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
}

const AUTH_CHOICE_KEY = 'pentavow_auth_choice_v2';
const LEGACY_AUTH_CHOICE_KEY = 'pentavow_auth_choice_v1';
const ACCOUNT_EVENT_KIND = 30078;
const PBKDF2_ITERATIONS = 60_000;
const SECP256K1_N = BigInt('0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141');

// Fast, globally accessible NIP-01 + NIP-33/NIP-78 public Nostr relays verified for kind 30078 read/write
const CLOUD_VAULT_RELAYS = [
  'wss://relay.primal.net',
  'wss://nos.lol',
  'wss://relay.nostr.net',
  'wss://relay.ditto.pub',
  'wss://nostr-01.yakihonne.com',
  'wss://nostr.data.haus',
  'wss://relay.mostro.network',
];

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let result = 0n;
  for (let i = 0; i < bytes.length; i++) {
    result = (result << 8n) + BigInt(bytes[i]);
  }
  return result;
}

function bigIntToBytes32(val: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let cur = val;
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(cur & 0xffn);
    cur >>= 8n;
  }
  return out;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateAccountCredentials(usernameRaw: string, password: string): string | null {
  const username = normalizeUsername(usernameRaw);
  if (username.length < 3 || username.length > 20) {
    return 'Username must be 3–20 characters.';
  }
  if (!/^[a-z0-9_.-]+$/.test(username)) {
    return 'Username can only use letters, numbers, "_", ".", or "-".';
  }
  if (!password || password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return null;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  return bytesToHex(new Uint8Array(buf));
}

async function derivePbkdf2Bits(password: string, saltStr: string, bits: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: textEncoder.encode(saltStr),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    bits
  );
  return new Uint8Array(derived);
}

async function importAesKeyFromBytes(rawBytes: Uint8Array): Promise<CryptoKey> {
  const copy = new Uint8Array(rawBytes.length);
  copy.set(rawBytes);
  return crypto.subtle.importKey(
    'raw',
    copy.buffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function deriveAccountCredentials(usernameRaw: string, password: string): Promise<DerivedAccountCredentials> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure Web Crypto is unavailable in this browser context.');
  }
  const username = normalizeUsername(usernameRaw);
  const accountHash = await sha256Hex(`pentavow:user:${username}`);
  const accountTag = `pentavow-acct-v1-${accountHash.slice(0, 28)}`;

  const [skSeed, aesSeed] = await Promise.all([
    derivePbkdf2Bits(password, `pentavow:secp256k1:v1:${username}`, 512),
    derivePbkdf2Bits(password, `pentavow:aesgcm:v1:${username}`, 256),
  ]);

  const scalar = (bytesToBigInt(skSeed) % (SECP256K1_N - 1n)) + 1n;
  const secretKey = bigIntToBytes32(scalar);
  const pubkey = bytesToHex(schnorr.getPublicKey(secretKey));
  const aesKey = await importAesKeyFromBytes(aesSeed);

  return {
    username,
    accountTag,
    secretKey,
    secretHex: bytesToHex(secretKey),
    pubkey,
    aesHex: bytesToHex(aesSeed),
    aesKey,
  };
}

async function encryptPayload(payload: CloudSavePayload, aesKey: CryptoKey): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plainBytes = textEncoder.encode(JSON.stringify(payload));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    plainBytes
  );
  return `pv1:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipherBuf))}`;
}

async function decryptPayload(content: string, aesKey: CryptoKey): Promise<CloudSavePayload> {
  if (!content.startsWith('pv1:')) {
    throw new Error('Unsupported encrypted save format.');
  }
  const parts = content.split(':');
  if (parts.length !== 3) {
    throw new Error('Corrupted encrypted save payload.');
  }
  const iv = base64ToBytes(parts[1]);
  const cipher = base64ToBytes(parts[2]);
  const ivCopy = new Uint8Array(iv.length);
  ivCopy.set(iv);
  const cipherCopy = new Uint8Array(cipher.length);
  cipherCopy.set(cipher);

  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: ivCopy },
    aesKey,
    cipherCopy
  );
  const parsed = JSON.parse(textDecoder.decode(plainBuf)) as CloudSavePayload;
  if (!parsed?.player?.name || !parsed?.player?.jobs) {
    throw new Error('Decrypted save is missing hero profile data.');
  }
  return parsed;
}

async function createSignedAccountEvent(
  creds: { accountTag: string; secretKey: Uint8Array; pubkey: string },
  encryptedContent: string
): Promise<NostrEvent> {
  const createdAt = Math.floor(Date.now() / 1000);
  const tags = [['d', creds.accountTag]];
  const serialized = JSON.stringify([0, creds.pubkey, createdAt, ACCOUNT_EVENT_KIND, tags, encryptedContent]);
  const idBytes = new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(serialized)));
  const id = bytesToHex(idBytes);
  const sig = bytesToHex(await schnorr.signAsync(idBytes, creds.secretKey));
  return {
    id,
    pubkey: creds.pubkey,
    created_at: createdAt,
    kind: ACCOUNT_EVENT_KIND,
    tags,
    content: encryptedContent,
    sig,
  };
}

function queryAccountEvents(accountTag: string, relays = CLOUD_VAULT_RELAYS, timeoutMs = 4200): Promise<{
  events: NostrEvent[];
  respondedRelays: number;
}> {
  return new Promise(resolve => {
    if (typeof WebSocket === 'undefined') {
      resolve({ events: [], respondedRelays: 0 });
      return;
    }

    const byPubkey = new Map<string, NostrEvent>();
    const sockets: WebSocket[] = [];
    let settled = false;
    let eoseCount = 0;
    let firstEventTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      if (firstEventTimer) clearTimeout(firstEventTimer);
      clearTimeout(hardTimer);
      sockets.forEach(ws => {
        try {
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        } catch {
          // Ignore close errors
        }
      });
      resolve({ events: Array.from(byPubkey.values()), respondedRelays: eoseCount });
    };

    const hardTimer = setTimeout(finish, timeoutMs);
    const subId = `pv_${Math.random().toString(36).slice(2, 10)}`;

    relays.forEach(url => {
      try {
        const ws = new WebSocket(url);
        sockets.push(ws);

        ws.onopen = () => {
          try {
            ws.send(JSON.stringify(['REQ', subId, { kinds: [ACCOUNT_EVENT_KIND], '#d': [accountTag], limit: 10 }]));
          } catch {
            // Ignore
          }
        };

        ws.onmessage = msgEv => {
          if (settled) return;
          try {
            const msg = JSON.parse(String(msgEv.data));
            if (!Array.isArray(msg)) return;
            if (msg[0] === 'EVENT' && msg[2]?.pubkey && msg[2]?.content) {
              const ev = msg[2] as NostrEvent;
              const prev = byPubkey.get(ev.pubkey);
              if (!prev || ev.created_at > prev.created_at) {
                byPubkey.set(ev.pubkey, ev);
              }
              if (!firstEventTimer) {
                firstEventTimer = setTimeout(() => {
                  if (eoseCount >= 2 || byPubkey.size > 0) finish();
                }, 450);
              }
            } else if (msg[0] === 'EOSE') {
              eoseCount++;
              try {
                ws.send(JSON.stringify(['CLOSE', subId]));
                ws.close();
              } catch {
                // Ignore
              }
              if (eoseCount >= 4 || (eoseCount >= 3 && byPubkey.size > 0)) {
                finish();
              }
            }
          } catch {
            // Ignore malformed relay message
          }
        };

        ws.onerror = () => {
          try {
            ws.close();
          } catch {
            // Ignore
          }
        };
      } catch {
        // Ignore invalid socket
      }
    });
  });
}

function publishAccountEvent(ev: NostrEvent, relays = CLOUD_VAULT_RELAYS, timeoutMs = 4200): Promise<{ okCount: number }> {
  return new Promise(resolve => {
    if (typeof WebSocket === 'undefined') {
      resolve({ okCount: 0 });
      return;
    }

    const sockets: WebSocket[] = [];
    let settled = false;
    let okCount = 0;
    let doneCount = 0;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(hardTimer);
      sockets.forEach(ws => {
        try {
          if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        } catch {
          // Ignore
        }
      });
      resolve({ okCount });
    };

    const hardTimer = setTimeout(finish, timeoutMs);

    relays.forEach(url => {
      try {
        const ws = new WebSocket(url);
        sockets.push(ws);

        ws.onopen = () => {
          try {
            ws.send(JSON.stringify(['EVENT', ev]));
          } catch {
            // Ignore
          }
        };

        ws.onmessage = msgEv => {
          if (settled) return;
          try {
            const msg = JSON.parse(String(msgEv.data));
            if (Array.isArray(msg) && msg[0] === 'OK' && msg[1] === ev.id) {
              doneCount++;
              if (msg[2] === true) okCount++;
              try {
                ws.close();
              } catch {
                // Ignore
              }
              if (okCount >= 3 || doneCount >= relays.length) {
                finish();
              }
            }
          } catch {
            // Ignore
          }
        };

        ws.onerror = () => {
          doneCount++;
          try {
            ws.close();
          } catch {
            // Ignore
          }
          if (doneCount >= relays.length) finish();
        };
      } catch {
        doneCount++;
      }
    });
  });
}

function readStoredMeta(): StoredAccountMeta {
  try {
    const raw = localStorage.getItem(AUTH_CHOICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredAccountMeta;
      return {
        chosen: Boolean(parsed.chosen),
        mode: parsed.mode === 'account' && parsed.user?.username ? 'account' : 'guest',
        user: parsed.user || null,
        lastSyncedAt: parsed.lastSyncedAt || null,
        secretHex: parsed.secretHex || null,
        aesHex: parsed.aesHex || null,
        accountTag: parsed.accountTag || null,
      };
    }
    // Migrate away from legacy Google auto-login storage silently
    localStorage.removeItem(LEGACY_AUTH_CHOICE_KEY);
  } catch {
    // Ignore storage errors
  }

  const cookieMeta = readAuthCookie();
  if (cookieMeta && cookieMeta.mode === 'account' && cookieMeta.accountUser?.username) {
    return {
      chosen: cookieMeta.chosen,
      mode: 'account',
      user: cookieMeta.accountUser,
      lastSyncedAt: cookieMeta.lastSyncedAt || null,
    };
  }
  return { chosen: false, mode: 'guest', user: null, lastSyncedAt: null };
}

const initialMeta = typeof window !== 'undefined' ? readStoredMeta() : { chosen: false, mode: 'guest' as AuthMode };

let activeSessionCreds: {
  username: string;
  accountTag: string;
  pubkey: string;
  secretHex: string;
  aesHex: string;
} | null =
  initialMeta.mode === 'account' &&
  initialMeta.user?.username &&
  initialMeta.secretHex &&
  initialMeta.aesHex &&
  initialMeta.accountTag
    ? {
        username: initialMeta.user.username,
        pubkey: initialMeta.user.pubkey,
        accountTag: initialMeta.accountTag,
        secretHex: initialMeta.secretHex,
        aesHex: initialMeta.aesHex,
      }
    : null;

let accountState: AccountSyncState = {
  chosen: initialMeta.chosen,
  mode: initialMeta.mode,
  user: initialMeta.user || null,
  lastSyncedAt: initialMeta.lastSyncedAt || null,
  syncStatus: 'idle',
  errorMessage: null,
};

let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;
let startupSessionChecked = false;
const listeners = new Set<() => void>();

function persistMeta() {
  try {
    const payload: StoredAccountMeta = {
      chosen: accountState.chosen,
      mode: accountState.mode,
      user: accountState.user,
      lastSyncedAt: accountState.lastSyncedAt,
      secretHex: activeSessionCreds?.secretHex || null,
      aesHex: activeSessionCreds?.aesHex || null,
      accountTag: activeSessionCreds?.accountTag || null,
    };
    localStorage.setItem(AUTH_CHOICE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }

  saveAuthCookie({
    chosen: accountState.chosen,
    mode: accountState.mode,
    accountUser: accountState.user,
    hunterTag: activeSessionCreds?.pubkey?.slice(0, 4) || '1000',
    lastSyncedAt: accountState.lastSyncedAt,
  });
}

function emit() {
  persistMeta();
  listeners.forEach(fn => fn());
}

export function subscribeAccountState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAccountState(): AccountSyncState {
  return accountState;
}

export function chooseGuestMode() {
  activeSessionCreds = null;
  accountState = {
    ...accountState,
    chosen: true,
    mode: 'guest',
    user: null,
    syncStatus: 'idle',
    errorMessage: null,
  };
  emit();
}

function getProfileMaxProgressScore(p: PlayerProfile): number {
  const jobLevels = Object.values(p.jobs || {}).reduce((max, j) => Math.max(max, j?.level || 1), 1);
  const goldScore = Math.floor((p.gold || 0) / 5000);
  const weaponCount = (p.inventory || []).length;
  const onboarded = p.hasCompletedOnboarding ? 1000 : 0;
  return onboarded + jobLevels * 100 + weaponCount * 5 + goldScore;
}

function activateAccountSession(creds: DerivedAccountCredentials, lastSyncedAt: number | null) {
  activeSessionCreds = {
    username: creds.username,
    accountTag: creds.accountTag,
    pubkey: creds.pubkey,
    secretHex: creds.secretHex,
    aesHex: creds.aesHex,
  };
  accountState = {
    chosen: true,
    mode: 'account',
    user: { username: creds.username, pubkey: creds.pubkey },
    lastSyncedAt,
    syncStatus: 'synced',
    errorMessage: null,
  };
  emit();
}

export async function registerAccount(
  usernameRaw: string,
  password: string,
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void
): Promise<{ ok: boolean; source: 'cloud' | 'local' | 'error'; message: string }> {
  const validationError = validateAccountCredentials(usernameRaw, password);
  if (validationError) {
    accountState = { ...accountState, syncStatus: 'error', errorMessage: validationError };
    emit();
    return { ok: false, source: 'error', message: validationError };
  }

  accountState = { ...accountState, syncStatus: 'syncing', errorMessage: null };
  emit();

  try {
    const creds = await deriveAccountCredentials(usernameRaw, password);
    const query = await queryAccountEvents(creds.accountTag);

    if (query.respondedRelays === 0 && query.events.length === 0) {
      throw new Error('Could not reach cloud save relays. Check internet connection.');
    }

    const otherOwnerEvent = query.events.find(ev => ev.pubkey !== creds.pubkey);
    if (otherOwnerEvent) {
      const msg = `Username "${creds.username}" is already taken. Login instead or pick another username.`;
      accountState = { ...accountState, syncStatus: 'error', errorMessage: msg };
      emit();
      return { ok: false, source: 'error', message: msg };
    }

    const ownEvent = query.events.find(ev => ev.pubkey === creds.pubkey);
    if (ownEvent) {
      try {
        const cloud = await decryptPayload(ownEvent.content, creds.aesKey);
        const local = getLocalSave();
        const cloudScore = getProfileMaxProgressScore(cloud.player);
        const localScore = getProfileMaxProgressScore(local.player);

        if (cloudScore >= localScore || !local.player.hasCompletedOnboarding) {
          applyCloudSave(cloud.player, cloud.currentRealmId);
          activateAccountSession(creds, cloud.updatedAt || Date.now());
          return {
            ok: true,
            source: 'cloud',
            message: `Account "@${creds.username}" already existed — restored your hero "${cloud.player.name}"!`,
          };
        }
      } catch {
        // Proceed to upload current local snapshot if previous event was unreadable
      }
    }

    const local = getLocalSave();
    const now = Date.now();
    const payload: CloudSavePayload = {
      version: 1,
      username: creds.username,
      updatedAt: now,
      currentRealmId: local.currentRealmId,
      player: local.player,
    };

    const encrypted = await encryptPayload(payload, creds.aesKey);
    const ev = await createSignedAccountEvent(creds, encrypted);
    const pub = await publishAccountEvent(ev);
    if (pub.okCount === 0) {
      throw new Error('Failed to store account on cloud relays. Please retry.');
    }

    activateAccountSession(creds, now);
    return {
      ok: true,
      source: 'local',
      message: local.player.hasCompletedOnboarding
        ? `Registered "@${creds.username}" & saved hero "${local.player.name}" to cloud!`
        : `Account "@${creds.username}" registered! Create your hero next to save it across devices.`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Registration failed';
    accountState = { ...accountState, syncStatus: 'error', errorMessage: msg };
    emit();
    return { ok: false, source: 'error', message: msg };
  }
}

export async function loginAccount(
  usernameRaw: string,
  password: string,
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void
): Promise<{ ok: boolean; source: 'cloud' | 'local' | 'error'; message: string }> {
  const validationError = validateAccountCredentials(usernameRaw, password);
  if (validationError) {
    accountState = { ...accountState, syncStatus: 'error', errorMessage: validationError };
    emit();
    return { ok: false, source: 'error', message: validationError };
  }

  accountState = { ...accountState, syncStatus: 'syncing', errorMessage: null };
  emit();

  try {
    const creds = await deriveAccountCredentials(usernameRaw, password);
    const query = await queryAccountEvents(creds.accountTag);

    if (query.respondedRelays === 0 && query.events.length === 0) {
      throw new Error('Could not reach cloud relays. Check internet connection.');
    }

    if (query.events.length === 0) {
      const msg = `No account found for "@${creds.username}". Switch to Register first.`;
      accountState = { ...accountState, syncStatus: 'error', errorMessage: msg };
      emit();
      return { ok: false, source: 'error', message: msg };
    }

    const ownEvent = query.events.find(ev => ev.pubkey === creds.pubkey);
    if (!ownEvent) {
      const msg = `Incorrect password for "@${creds.username}".`;
      accountState = { ...accountState, syncStatus: 'error', errorMessage: msg };
      emit();
      return { ok: false, source: 'error', message: msg };
    }

    const cloud = await decryptPayload(ownEvent.content, creds.aesKey);
    const local = getLocalSave();
    const lv = cloud.player.jobs?.[cloud.player.currentJob]?.level || 1;

    // On Login, always restore the account's cloud hero unless the cloud profile has not finished onboarding yet
    if (cloud.player.hasCompletedOnboarding || !local.player.hasCompletedOnboarding) {
      applyCloudSave(cloud.player, cloud.currentRealmId);
      activateAccountSession(creds, cloud.updatedAt || Date.now());
      return {
        ok: true,
        source: 'cloud',
        message: `Welcome back @${creds.username}! Restored "${cloud.player.name}" (Lv.${lv}).`,
      };
    }

    // Fallback: if account was registered empty & local already built a hero, push local up
    const now = Date.now();
    const payload: CloudSavePayload = {
      version: 1,
      username: creds.username,
      updatedAt: now,
      currentRealmId: local.currentRealmId,
      player: local.player,
    };
    const encrypted = await encryptPayload(payload, creds.aesKey);
    const ev = await createSignedAccountEvent(creds, encrypted);
    await publishAccountEvent(ev);
    activateAccountSession(creds, now);
    return {
      ok: true,
      source: 'local',
      message: `Logged in as @${creds.username} and uploaded your hero!`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Login failed';
    accountState = { ...accountState, syncStatus: 'error', errorMessage: msg };
    emit();
    return { ok: false, source: 'error', message: msg };
  }
}

export async function syncAccountNow(
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void
): Promise<{ ok: boolean; source: 'cloud' | 'local' | 'error'; message: string }> {
  if (accountState.mode !== 'account' || !activeSessionCreds) {
    return { ok: false, source: 'error', message: 'Not logged into an account.' };
  }

  accountState = { ...accountState, syncStatus: 'syncing', errorMessage: null };
  emit();

  try {
    const sess = activeSessionCreds;
    const secretKey = hexToBytes(sess.secretHex);
    const aesKey = await importAesKeyFromBytes(hexToBytes(sess.aesHex));
    const local = getLocalSave();
    const localUpdatedAt = local.updatedAt || 0;

    const query = await queryAccountEvents(sess.accountTag);
    const ownEvent = query.events.find(ev => ev.pubkey === sess.pubkey);

    if (ownEvent) {
      try {
        const cloud = await decryptPayload(ownEvent.content, aesKey);
        if ((cloud.updatedAt || 0) > localUpdatedAt + 1500 && cloud.player.hasCompletedOnboarding) {
          applyCloudSave(cloud.player, cloud.currentRealmId);
          accountState = {
            ...accountState,
            lastSyncedAt: cloud.updatedAt || Date.now(),
            syncStatus: 'synced',
            errorMessage: null,
          };
          emit();
          return { ok: true, source: 'cloud', message: `Pulled newer cloud save for "@${sess.username}"!` };
        }
      } catch {
        // Upload local below if cloud decrypt failed
      }
    }

    const now = Date.now();
    const payload: CloudSavePayload = {
      version: 1,
      username: sess.username,
      updatedAt: now,
      currentRealmId: local.currentRealmId,
      player: local.player,
    };
    const encrypted = await encryptPayload(payload, aesKey);
    const ev = await createSignedAccountEvent({ ...sess, secretKey }, encrypted);
    const pub = await publishAccountEvent(ev);
    if (pub.okCount === 0) {
      throw new Error('Could not reach cloud relays right now.');
    }

    accountState = {
      ...accountState,
      lastSyncedAt: now,
      syncStatus: 'synced',
      errorMessage: null,
    };
    emit();
    return { ok: true, source: 'local', message: `Cloud save updated for "@${sess.username}"!` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Cloud sync failed';
    accountState = { ...accountState, syncStatus: 'offline', errorMessage: msg };
    emit();
    return { ok: false, source: 'error', message: msg };
  }
}

/**
 * Only runs when the user ALREADY explicitly logged into a Pentavow account on this device.
 * Never triggers Google OAuth / One Tap / external popups.
 */
export async function checkLoggedAccountStartupSync(
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void
): Promise<void> {
  if (typeof window === 'undefined' || startupSessionChecked) return;
  startupSessionChecked = true;
  if (accountState.mode !== 'account' || !activeSessionCreds) return;

  try {
    const sess = activeSessionCreds;
    const aesKey = await importAesKeyFromBytes(hexToBytes(sess.aesHex));
    const local = getLocalSave();
    const localUpdatedAt = local.updatedAt || 0;
    const query = await queryAccountEvents(sess.accountTag, CLOUD_VAULT_RELAYS, 3200);
    const ownEvent = query.events.find(ev => ev.pubkey === sess.pubkey);
    if (!ownEvent) return;

    const cloud = await decryptPayload(ownEvent.content, aesKey);
    if ((cloud.updatedAt || 0) > localUpdatedAt + 2000 && cloud.player.hasCompletedOnboarding) {
      applyCloudSave(cloud.player, cloud.currentRealmId);
      accountState = {
        ...accountState,
        lastSyncedAt: cloud.updatedAt,
        syncStatus: 'synced',
        errorMessage: null,
      };
      emit();
    }
  } catch {
    // Keep offline local state intact silently
  }
}

export function scheduleCloudUpload(player: PlayerProfile, currentRealmId: string) {
  if (accountState.mode !== 'account' || !activeSessionCreds) return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);

  // Use a slightly longer debounce on poor phones / Eco mode to reduce network & CPU wakeups
  const delayMs = isEcoModeActive() ? 5500 : 2500;
  cloudSyncTimer = setTimeout(async () => {
    cloudSyncTimer = null;
    if (accountState.mode !== 'account' || !activeSessionCreds) return;

    try {
      const sess = activeSessionCreds;
      const secretKey = hexToBytes(sess.secretHex);
      const aesKey = await importAesKeyFromBytes(hexToBytes(sess.aesHex));
      const now = Date.now();
      const payload: CloudSavePayload = {
        version: 1,
        username: sess.username,
        updatedAt: now,
        currentRealmId,
        player,
      };
      const encrypted = await encryptPayload(payload, aesKey);
      const ev = await createSignedAccountEvent({ ...sess, secretKey }, encrypted);
      const pub = await publishAccountEvent(ev, CLOUD_VAULT_RELAYS, 3800);
      if (pub.okCount > 0) {
        accountState = {
          ...accountState,
          lastSyncedAt: now,
          syncStatus: 'synced',
          errorMessage: null,
        };
        emit();
      }
    } catch {
      // Keep local save working smoothly offline
    }
  }, delayMs);
}

export function logoutAccount() {
  if (cloudSyncTimer) {
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = null;
  }
  activeSessionCreds = null;
  clearAllPentavowCookies();
  accountState = {
    ...accountState,
    chosen: true,
    mode: 'guest',
    user: null,
    syncStatus: 'idle',
    errorMessage: null,
  };
  emit();
}
