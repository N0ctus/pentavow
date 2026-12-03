import { PlayerProfile } from '../types/game';
import {
  saveAuthCookie,
  readAuthCookie,
  generateUniqueHunterTag,
  clearAllPentavowCookies,
} from '../utils/cookiePersistence';

export type AuthMode = 'guest' | 'google';

export interface GoogleUserInfo {
  name: string;
  email: string;
  picture?: string;
}

export type CloudSyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'needs_reauth'
  | 'error'
  | 'needs_client_id';

export interface AccountSyncState {
  chosen: boolean;
  mode: AuthMode;
  googleUser: GoogleUserInfo | null;
  clientId: string;
  lastSyncedAt: number | null;
  syncStatus: CloudSyncStatus;
  errorMessage: string | null;
}

export interface CloudSavePayload {
  version: number;
  updatedAt: number;
  currentRealmId: string;
  player: PlayerProfile;
}

export interface LocalSaveSnapshot {
  player: PlayerProfile;
  currentRealmId: string;
  updatedAt?: number;
}

const AUTH_CHOICE_KEY = 'pentavow_auth_choice_v1';
const CLIENT_ID_STORAGE_KEY = 'pentavow_google_client_id_v1';
const TOKEN_SESSION_KEY = 'pentavow_google_token_session_v1';
const DRIVE_SAVE_FILENAME = 'pentavow_save_v1.json';
const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/drive.appdata openid email profile';

interface StoredAuthMeta {
  chosen: boolean;
  mode: AuthMode;
  googleUser?: GoogleUserInfo | null;
  lastSyncedAt?: number | null;
}

interface StoredTokenSession {
  token: string;
  expiresAt: number;
  email?: string;
}

function readStoredMeta(): StoredAuthMeta {
  try {
    const raw = localStorage.getItem(AUTH_CHOICE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        chosen: Boolean(parsed.chosen),
        mode: parsed.mode === 'google' ? 'google' : 'guest',
        googleUser: parsed.googleUser || null,
        lastSyncedAt: parsed.lastSyncedAt || null,
      };
    }
  } catch {
    // Ignore storage read errors
  }
  const cookieMeta = readAuthCookie();
  if (cookieMeta) {
    return {
      chosen: cookieMeta.chosen,
      mode: cookieMeta.mode,
      googleUser: cookieMeta.googleUser || null,
      lastSyncedAt: cookieMeta.lastSyncedAt || null,
    };
  }
  return { chosen: false, mode: 'guest', googleUser: null, lastSyncedAt: null };
}

function readSessionToken(): StoredTokenSession | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredTokenSession;
    if (parsed?.token && Number.isFinite(parsed.expiresAt) && parsed.expiresAt > Date.now() + 60_000) {
      return parsed;
    }
    sessionStorage.removeItem(TOKEN_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
  return null;
}

function writeSessionToken(token: string, expiresInSec = 3500, email?: string) {
  accessToken = token;
  tokenExpiresAt = Date.now() + Math.max(300, expiresInSec - 120) * 1000;
  try {
    sessionStorage.setItem(
      TOKEN_SESSION_KEY,
      JSON.stringify({ token, expiresAt: tokenExpiresAt, email })
    );
  } catch {
    // Ignore sessionStorage errors
  }
}

function clearSessionToken() {
  accessToken = null;
  tokenExpiresAt = 0;
  try {
    sessionStorage.removeItem(TOKEN_SESSION_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

function resolveClientId(): string {
  const envId = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || '';
  if (envId.trim()) return envId.trim();
  try {
    return (localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

const initialMeta = typeof window !== 'undefined' ? readStoredMeta() : { chosen: false, mode: 'guest' as AuthMode };
const initialSessionToken = typeof window !== 'undefined' ? readSessionToken() : null;

let accessToken: string | null = initialSessionToken?.token || null;
let tokenExpiresAt = initialSessionToken?.expiresAt || 0;
let cachedDriveFileId: string | null = null;
let cloudSyncTimer: ReturnType<typeof setTimeout> | null = null;
let autoLoginAttempted = false;
let gisLoadPromise: Promise<void> | null = null;

let accountState: AccountSyncState = {
  chosen: initialMeta.chosen,
  mode: initialMeta.mode,
  googleUser: initialMeta.googleUser || null,
  clientId: typeof window !== 'undefined' ? resolveClientId() : '',
  lastSyncedAt: initialMeta.lastSyncedAt || null,
  syncStatus:
    initialMeta.mode === 'google' && !initialSessionToken?.token
      ? 'needs_reauth'
      : 'idle',
  errorMessage: null,
};

const listeners = new Set<() => void>();

function persistMeta() {
  try {
    localStorage.setItem(
      AUTH_CHOICE_KEY,
      JSON.stringify({
        chosen: accountState.chosen,
        mode: accountState.mode,
        googleUser: accountState.googleUser,
        lastSyncedAt: accountState.lastSyncedAt,
      })
    );
  } catch {
    // Ignore storage write errors
  }
  try {
    saveAuthCookie({
      chosen: accountState.chosen,
      mode: accountState.mode,
      googleUser: accountState.googleUser,
      hunterTag: generateUniqueHunterTag(accountState.googleUser?.email),
      lastSyncedAt: accountState.lastSyncedAt,
    });
  } catch {
    // Ignore cookie write errors
  }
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

export function hasBuiltInGoogleClientId(): boolean {
  const envId = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_CLIENT_ID || '';
  return Boolean(envId.trim());
}

export function chooseGuestMode() {
  clearSessionToken();
  accountState = {
    ...accountState,
    chosen: true,
    mode: 'guest',
    syncStatus: 'idle',
    errorMessage: null,
  };
  emit();
}

export function setGoogleClientId(clientId: string) {
  const trimmed = clientId.trim();
  try {
    if (trimmed) {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  accountState = {
    ...accountState,
    clientId: trimmed,
    syncStatus: trimmed && accountState.syncStatus === 'needs_client_id' ? 'idle' : accountState.syncStatus,
    errorMessage: null,
  };
  emit();
}

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
}

interface GoogleIdPromptNotification {
  isNotDisplayed: () => boolean;
  isSkippedMoment: () => boolean;
}

interface GoogleGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        hint?: string;
        callback: (resp: GoogleTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => GoogleTokenClient;
      revoke?: (token: string, done: () => void) => void;
    };
    id?: {
      initialize: (config: {
        client_id: string;
        auto_select?: boolean;
        cancel_on_tap_outside?: boolean;
        itp_support?: boolean;
        callback: (resp: { credential?: string }) => void;
      }) => void;
      prompt: (listener?: (notification: GoogleIdPromptNotification) => void) => void;
      disableAutoSelect?: () => void;
    };
  };
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Browser required'));
  const g = (window as unknown as { google?: GoogleGlobal }).google;
  if (g?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Could not load Google Sign-In script. Check internet connection.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

function decodeJwtPayload(jwt: string): Record<string, unknown> | null {
  try {
    const part = jwt.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function requestOAuthToken(
  clientId: string,
  options: { prompt?: string; hint?: string } = {}
): Promise<{ token: string; expiresIn: number }> {
  await loadGoogleIdentityScript();
  const google = (window as unknown as { google?: GoogleGlobal }).google;
  if (!google?.accounts?.oauth2) {
    throw new Error('Google OAuth client unavailable');
  }

  return new Promise<{ token: string; expiresIn: number }>((resolve, reject) => {
    let settled = false;
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Google authorization timed out'));
      }
    }, options.prompt === 'none' ? 7000 : 90000);

    const finish = (err: Error | null, val?: { token: string; expiresIn: number }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (err) reject(err);
      else if (val) resolve(val);
    };

    const client = google.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_SCOPES,
      hint: options.hint,
      callback: resp => {
        if (resp.error || !resp.access_token) {
          finish(new Error(resp.error_description || resp.error || 'Google sign-in cancelled'));
          return;
        }
        finish(null, { token: resp.access_token, expiresIn: resp.expires_in || 3500 });
      },
      error_callback: err => {
        finish(new Error(err?.message || err?.type || 'Google popup closed'));
      },
    });

    client.requestAccessToken({
      prompt: options.prompt ?? '',
      hint: options.hint,
    });
  });
}

async function fetchGoogleProfile(token: string): Promise<GoogleUserInfo> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to fetch Google user profile');
  const data = await res.json();
  return {
    name: data.name || data.given_name || 'Google Hunter',
    email: data.email || '',
    picture: data.picture,
  };
}

class DriveHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function findDriveSaveFileId(token: string): Promise<string | null> {
  if (cachedDriveFileId) return cachedDriveFileId;
  const q = encodeURIComponent(`name='${DRIVE_SAVE_FILENAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new DriveHttpError(res.status, `Google Drive list failed (${res.status})`);
  const data = await res.json();
  const fileId = data.files?.[0]?.id || null;
  cachedDriveFileId = fileId;
  return fileId;
}

async function downloadDriveSave(token: string): Promise<CloudSavePayload | null> {
  const fileId = await findDriveSaveFileId(token);
  if (!fileId) return null;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) {
    if (res.status === 401) throw new DriveHttpError(401, 'Session expired');
    if (res.status === 404) {
      cachedDriveFileId = null;
      return null;
    }
    return null;
  }
  return (await res.json()) as CloudSavePayload;
}

async function uploadDriveSave(token: string, payload: CloudSavePayload): Promise<void> {
  const existingId = await findDriveSaveFileId(token);
  const bodyJson = JSON.stringify(payload);

  if (existingId) {
    const res = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingId)}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: bodyJson,
      }
    );
    if (!res.ok) {
      if (res.status === 404) cachedDriveFileId = null;
      throw new DriveHttpError(res.status, `Google Drive update failed (${res.status})`);
    }
    return;
  }

  const boundary = 'tessera_sync_boundary_' + Date.now();
  const metadata = JSON.stringify({
    name: DRIVE_SAVE_FILENAME,
    parents: ['appDataFolder'],
  });
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${bodyJson}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );
  if (!res.ok) throw new DriveHttpError(res.status, `Google Drive create failed (${res.status})`);
  const created = await res.json();
  cachedDriveFileId = created.id || null;
}

function getProfileMaxProgressScore(p?: Partial<PlayerProfile> | null): number {
  if (!p) return 0;
  const maxJobLv = Object.values(p.jobs || {}).reduce(
    (maxLv, prog) => Math.max(maxLv, prog?.level || 1),
    1
  );
  const weaponCount = Array.isArray(p.inventory) ? p.inventory.length : 0;
  const bossCount = Object.keys(p.defeatedRealmBosses || {}).length;
  return (p.hasCompletedOnboarding ? 1000 : 0) + maxJobLv * 100 + weaponCount * 10 + bossCount * 50;
}

async function performDriveSyncWithToken(
  token: string,
  expiresIn: number,
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void
): Promise<{ ok: boolean; source: 'cloud' | 'local'; message: string }> {
  const profile = await fetchGoogleProfile(token);
  writeSessionToken(token, expiresIn, profile.email);

  const cloudSave = await downloadDriveSave(token);
  const local = getLocalSave();
  const googleHunterTag = generateUniqueHunterTag(profile.email);

  // Set Google identity BEFORE applyCloudSave so partitioned storage saves immediately under this email
  accountState = {
    ...accountState,
    chosen: true,
    mode: 'google',
    googleUser: profile,
    lastSyncedAt: Date.now(),
    syncStatus: 'synced',
    errorMessage: null,
  };
  emit();

  let source: 'cloud' | 'local' = 'local';
  if (cloudSave?.player) {
    const localUpdatedAt = local.updatedAt || 0;
    const cloudUpdatedAt = cloudSave.updatedAt || 0;
    const localScore = getProfileMaxProgressScore(local.player);
    const cloudScore = getProfileMaxProgressScore(cloudSave.player);

    // Retrieve cloud hero immediately when local is brand-new / non-onboarded OR cloud is same/newer
    const shouldRestoreCloud =
      !local.player?.hasCompletedOnboarding ||
      cloudUpdatedAt >= localUpdatedAt ||
      (localUpdatedAt === 0 && cloudScore >= localScore);

    if (shouldRestoreCloud) {
      const restoredPlayer: PlayerProfile = {
        ...cloudSave.player,
        hunterTag: cloudSave.player.hunterTag || googleHunterTag,
        hasCompletedOnboarding: true,
      };
      applyCloudSave(restoredPlayer, cloudSave.currentRealmId || local.currentRealmId);
      source = 'cloud';
    } else {
      const localPlayer: PlayerProfile = {
        ...local.player,
        hunterTag: local.player.hunterTag || googleHunterTag,
      };
      await uploadDriveSave(token, {
        version: 1,
        updatedAt: Date.now(),
        currentRealmId: local.currentRealmId,
        player: localPlayer,
      });
    }
  } else {
    const localPlayer: PlayerProfile = {
      ...local.player,
      hunterTag: local.player.hunterTag || googleHunterTag,
    };
    if (localPlayer.name === 'Valerius' && profile.name) {
      const firstName = profile.name.split(' ')[0].trim().slice(0, 16);
      if (firstName) localPlayer.name = firstName;
    }
    await uploadDriveSave(token, {
      version: 1,
      updatedAt: Date.now(),
      currentRealmId: local.currentRealmId,
      player: localPlayer,
    });
  }

  accountState = {
    ...accountState,
    lastSyncedAt: Date.now(),
    syncStatus: 'synced',
    errorMessage: null,
  };
  emit();

  return {
    ok: true,
    source,
    message:
      source === 'cloud'
        ? `Restored character & save from ${profile.email}`
        : `Backed up hero progress to ${profile.email}'s Google Drive`,
  };
}

export async function connectGoogleAndSync(
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void,
  options: { loginHint?: string; silentOnly?: boolean } = {}
): Promise<{ ok: boolean; source: 'cloud' | 'local' | 'error'; message: string }> {
  const clientId = resolveClientId();
  if (!clientId) {
    accountState = {
      ...accountState,
      clientId: '',
      syncStatus: 'needs_client_id',
      errorMessage: 'Add VITE_GOOGLE_CLIENT_ID to enable Google auto-login & Drive sync.',
    };
    emit();
    return { ok: false, source: 'error', message: 'Missing Google OAuth Client ID' };
  }

  accountState = {
    ...accountState,
    clientId,
    syncStatus: 'syncing',
    errorMessage: null,
  };
  emit();

  const hint = options.loginHint || accountState.googleUser?.email;

  try {
    let tokenObj: { token: string; expiresIn: number };
    if (accessToken && tokenExpiresAt > Date.now() + 60_000) {
      tokenObj = { token: accessToken, expiresIn: Math.floor((tokenExpiresAt - Date.now()) / 1000) };
    } else if (options.silentOnly) {
      tokenObj = await requestOAuthToken(clientId, { prompt: 'none', hint });
    } else {
      // Try no-prompt renewal if user previously authorized, otherwise interactive consent
      try {
        tokenObj = await requestOAuthToken(clientId, { prompt: hint ? '' : '', hint });
      } catch {
        tokenObj = await requestOAuthToken(clientId, { prompt: 'select_account', hint });
      }
    }

    return await performDriveSyncWithToken(tokenObj.token, tokenObj.expiresIn, getLocalSave, applyCloudSave);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Google sign-in failed';
    accountState = {
      ...accountState,
      syncStatus: options.silentOnly && accountState.mode === 'google' ? 'needs_reauth' : 'error',
      errorMessage: options.silentOnly ? null : msg,
    };
    emit();
    return { ok: false, source: 'error', message: msg };
  }
}

/**
 * Startup Auto-Login & Google One Tap:
 * 1. If the user previously authorized Google, silently restores token/Drive save on page load.
 * 2. If the user has not chosen an account yet on this device, surfaces Google One Tap (auto_select)
 *    so authorizing once restores their cloud character directly without creating a new character.
 */
export async function initGoogleAutoLogin(
  getLocalSave: () => LocalSaveSnapshot,
  applyCloudSave: (player: PlayerProfile, realmId: string) => void
): Promise<void> {
  if (typeof window === 'undefined' || autoLoginAttempted) return;
  autoLoginAttempted = true;

  const clientId = resolveClientId();
  if (!clientId) return;

  // Case 1: Returning Google user -> silent session restore & cloud sync
  if (accountState.mode === 'google' && accountState.googleUser?.email) {
    if (accessToken && tokenExpiresAt > Date.now() + 60_000) {
      await connectGoogleAndSync(getLocalSave, applyCloudSave, {
        loginHint: accountState.googleUser.email,
        silentOnly: true,
      });
      return;
    }
    const res = await connectGoogleAndSync(getLocalSave, applyCloudSave, {
      loginHint: accountState.googleUser.email,
      silentOnly: true,
    });
    if (res.ok) return;
  }

  // Case 2: Unchosen (or Google reauth needed) -> enable Google One Tap auto_select
  if (!accountState.chosen || accountState.syncStatus === 'needs_reauth') {
    try {
      await loadGoogleIdentityScript();
      const google = (window as unknown as { google?: GoogleGlobal }).google;
      if (!google?.accounts?.id) return;

      google.accounts.id.initialize({
        client_id: clientId,
        auto_select: true,
        cancel_on_tap_outside: true,
        itp_support: true,
        callback: async resp => {
          if (!resp?.credential) return;
          const claims = decodeJwtPayload(resp.credential);
          const email = typeof claims?.email === 'string' ? claims.email : undefined;
          const name = typeof claims?.name === 'string' ? claims.name : undefined;
          if (email && !accountState.googleUser) {
            accountState = {
              ...accountState,
              googleUser: {
                email,
                name: name || 'Google Hunter',
                picture: typeof claims?.picture === 'string' ? claims.picture : undefined,
              },
            };
          }
          await connectGoogleAndSync(getLocalSave, applyCloudSave, { loginHint: email });
        },
      });
      google.accounts.id.prompt();
    } catch {
      // Ignore silent One Tap failure if blocked by browser privacy settings
    }
  }
}

export function scheduleGoogleCloudUpload(player: PlayerProfile, currentRealmId: string) {
  if (accountState.mode !== 'google') return;
  if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(async () => {
    cloudSyncTimer = null;
    if (accountState.mode !== 'google') return;

    const clientId = resolveClientId();
    if (!clientId) return;

    // Silently refresh token if missing/expiring before upload
    if (!accessToken || tokenExpiresAt <= Date.now() + 60_000) {
      try {
        const refreshed = await requestOAuthToken(clientId, {
          prompt: 'none',
          hint: accountState.googleUser?.email,
        });
        writeSessionToken(refreshed.token, refreshed.expiresIn, accountState.googleUser?.email);
      } catch {
        accountState = { ...accountState, syncStatus: 'needs_reauth' };
        emit();
        return;
      }
    }

    if (!accessToken) return;
    const payload: CloudSavePayload = {
      version: 1,
      updatedAt: Date.now(),
      currentRealmId,
      player,
    };

    try {
      accountState = { ...accountState, syncStatus: 'syncing' };
      emit();
      await uploadDriveSave(accessToken, payload);
      accountState = {
        ...accountState,
        lastSyncedAt: Date.now(),
        syncStatus: 'synced',
        errorMessage: null,
      };
      emit();
    } catch (err) {
      if (err instanceof DriveHttpError && err.status === 401) {
        clearSessionToken();
        try {
          const refreshed = await requestOAuthToken(clientId, {
            prompt: 'none',
            hint: accountState.googleUser?.email,
          });
          writeSessionToken(refreshed.token, refreshed.expiresIn, accountState.googleUser?.email);
          await uploadDriveSave(refreshed.token, payload);
          accountState = {
            ...accountState,
            lastSyncedAt: Date.now(),
            syncStatus: 'synced',
            errorMessage: null,
          };
          emit();
          return;
        } catch {
          accountState = {
            ...accountState,
            syncStatus: 'needs_reauth',
            errorMessage: 'Session expired — tap Sync with Google to resume cloud backup.',
          };
          emit();
          return;
        }
      }
      accountState = {
        ...accountState,
        syncStatus: 'error',
        errorMessage: err instanceof Error ? err.message : 'Cloud save failed',
      };
      emit();
    }
  }, 2500);
}

export function disconnectGoogleAccount() {
  if (accessToken) {
    try {
      const google = (window as unknown as { google?: GoogleGlobal }).google;
      google?.accounts?.oauth2?.revoke?.(accessToken, () => {});
      google?.accounts?.id?.disableAutoSelect?.();
    } catch {
      // Ignore revoke error
    }
  }
  clearSessionToken();
  cachedDriveFileId = null;
  clearAllPentavowCookies();
  accountState = {
    ...accountState,
    chosen: true,
    mode: 'guest',
    googleUser: null,
    syncStatus: 'idle',
    errorMessage: null,
  };
  emit();
}
