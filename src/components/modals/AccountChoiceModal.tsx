import React, { useEffect, useState } from 'react';
import {
  AccountSyncState,
  chooseGuestMode,
  getAccountState,
  loginAccount,
  logoutAccount,
  registerAccount,
  subscribeAccountState,
  syncAccountNow,
} from '../../services/accountSyncService';
import { gameActions, useGameStore } from '../../state/useGameStore';
import { PlayerProfile } from '../../types/game';
import { soundManager } from '../../utils/audioManager';
import {
  Check,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
  UserPlus,
  X,
} from 'lucide-react';

interface AccountChoiceModalProps {
  onClose?: () => void;
  forceOpen?: boolean;
  initialTab?: 'LOGIN' | 'REGISTER';
}

export const AccountChoiceModal: React.FC<AccountChoiceModalProps> = ({
  onClose,
  forceOpen = false,
  initialTab = 'LOGIN',
}) => {
  const store = useGameStore();
  const [acct, setAcct] = useState<AccountSyncState>(getAccountState);
  const [authTab, setAuthTab] = useState<'LOGIN' | 'REGISTER'>(initialTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [statusOk, setStatusOk] = useState<boolean>(true);

  useEffect(() => {
    return subscribeAccountState(() => {
      setAcct(getAccountState());
    });
  }, []);

  if (acct.chosen && !forceOpen) return null;

  const isBusy = acct.syncStatus === 'syncing';

  const getLocalSave = () => ({
    player: store.player,
    currentRealmId: store.currentRealmId,
    updatedAt: gameActions.getLocalSaveUpdatedAt(),
  });

  const applyCloudSave = (cloudPlayer: PlayerProfile, realmId: string) => {
    gameActions.importSaveData(cloudPlayer, realmId);
  };

  const handleGuest = () => {
    soundManager.playClick();
    chooseGuestMode();
    onClose?.();
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    soundManager.playClick();
    setStatusNote(null);

    if (authTab === 'REGISTER') {
      if (password !== confirmPassword) {
        setStatusOk(false);
        setStatusNote('Passwords do not match.');
        return;
      }
      const res = await registerAccount(username, password, getLocalSave, applyCloudSave);
      setStatusOk(res.ok);
      setStatusNote(res.message);
      if (res.ok) {
        soundManager.playVictory();
        setTimeout(() => onClose?.(), 900);
      }
      return;
    }

    const res = await loginAccount(username, password, getLocalSave, applyCloudSave);
    setStatusOk(res.ok);
    setStatusNote(res.message);
    if (res.ok) {
      soundManager.playVictory();
      setTimeout(() => onClose?.(), 900);
    }
  };

  const handleSyncNow = async () => {
    if (isBusy) return;
    soundManager.playClick();
    const res = await syncAccountNow(getLocalSave, applyCloudSave);
    setStatusOk(res.ok);
    setStatusNote(res.message);
    if (res.ok) soundManager.playVictory();
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importJson.trim());
      const playerObj = parsed.player ? parsed.player : parsed;
      if (!playerObj?.name || !playerObj?.jobs) {
        setStatusOk(false);
        setStatusNote('Invalid save JSON format.');
        return;
      }
      gameActions.importSaveData(playerObj, parsed.currentRealmId);
      chooseGuestMode();
      soundManager.playVictory();
      setStatusOk(true);
      setStatusNote('Save imported successfully!');
      setTimeout(() => onClose?.(), 700);
    } catch {
      setStatusOk(false);
      setStatusNote('Invalid JSON string.');
    }
  };

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget && onClose && acct.chosen) {
          soundManager.playClick();
          onClose();
        }
      }}
      className="fixed sm:absolute inset-0 safe-area-shell z-[60] bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2 sm:p-3 select-none animate-fadeIn"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[395px] max-h-[94dvh] sm:max-h-[92%] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-950 border-2 border-amber-500/60 rounded-2xl p-3 sm:p-4 shadow-[0_0_40px_rgba(245,158,11,0.25)] flex flex-col overflow-y-auto dark-scrollbar"
      >
        <div className="flex items-start justify-between gap-2 pb-2.5 sm:pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-amber-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs sm:text-sm font-black text-amber-300 tracking-wide uppercase truncate">
                Hunter Account &amp; Cloud Save
              </h2>
              <p className="text-[9.5px] sm:text-[10px] text-slate-400">
                Register once ($0) &amp; login from any phone or PC
              </p>
            </div>
          </div>
          {onClose && acct.chosen && (
            <button
              type="button"
              aria-label="Close Account Modal"
              onClick={() => {
                soundManager.playClick();
                onClose();
              }}
              className="w-8 h-8 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="mt-3 space-y-2.5">
          {/* Option 1: Cross-Device Encrypted Player Account */}
          <div
            className={`p-3 rounded-xl border space-y-2.5 ${
              acct.mode === 'account' && acct.user
                ? 'bg-emerald-950/35 border-emerald-400/70'
                : 'bg-slate-900/90 border-amber-500/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Cloud className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-black text-amber-200">
                  Cross-Device Account ($0 Free)
                </span>
              </div>
              {acct.mode === 'account' && acct.user && (
                <span className="text-[9px] font-black text-emerald-300 bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                  <Check className="w-2.5 h-2.5" />
                  ONLINE
                </span>
              )}
            </div>

            {acct.mode === 'account' && acct.user ? (
              <div className="space-y-2">
                <div className="bg-slate-950/85 border border-slate-800 rounded-lg p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-emerald-300 truncate">@{acct.user.username}</p>
                    <p className="text-[9px] text-slate-400 truncate">
                      {acct.lastSyncedAt
                        ? `Last cloud sync: ${new Date(acct.lastSyncedAt).toLocaleTimeString()}`
                        : 'Cloud vault active — auto-syncing progress'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      logoutAccount();
                      setStatusOk(true);
                      setStatusNote('Signed out. Playing locally as Guest.');
                    }}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-rose-950 border border-slate-700 hover:border-rose-500/60 text-[9px] font-bold text-slate-300 hover:text-rose-200 shrink-0 flex items-center gap-1"
                  >
                    <CloudOff className="w-3 h-3" />
                    <span>Logout</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSyncNow}
                  disabled={isBusy}
                  className="w-full py-2 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 hover:brightness-110 disabled:opacity-60 text-slate-950 font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                  <span>{isBusy ? 'Syncing Cloud...' : 'Sync Cloud Save Now'}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitAuth} className="space-y-2">
                <div className="grid grid-cols-2 gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setAuthTab('LOGIN');
                      setStatusNote(null);
                    }}
                    className={`py-1.5 rounded-md text-[10px] font-black uppercase flex items-center justify-center gap-1 transition-all ${
                      authTab === 'LOGIN'
                        ? 'bg-cyan-500 text-slate-950 shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundManager.playClick();
                      setAuthTab('REGISTER');
                      setStatusNote(null);
                    }}
                    className={`py-1.5 rounded-md text-[10px] font-black uppercase flex items-center justify-center gap-1 transition-all ${
                      authTab === 'REGISTER'
                        ? 'bg-amber-400 text-slate-950 shadow'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Register</span>
                  </button>
                </div>

                <p className="text-[9.5px] text-slate-400 leading-snug">
                  {authTab === 'REGISTER'
                    ? 'Create a unique username & password. Your hero & gear are encrypted and saved across all your devices.'
                    : 'Enter your registered username & password to restore your hero onto this device.'}
                </p>

                <div className="space-y-1.5">
                  <input
                    type="text"
                    autoComplete="username"
                    maxLength={20}
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    placeholder="Username (3–20 letters/numbers)"
                    className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-100 placeholder-slate-500 outline-none"
                  />

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={authTab === 'REGISTER' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Password (min 6 chars)"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg pl-2.5 pr-8 py-2 text-xs font-semibold text-slate-100 placeholder-slate-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(p => !p)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {authTab === 'REGISTER' && (
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Confirm Password"
                      className="w-full bg-slate-950 border border-slate-700 focus:border-amber-400 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-100 placeholder-slate-500 outline-none"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className={`w-full py-2 rounded-lg font-black text-[11px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow disabled:opacity-60 ${
                    authTab === 'REGISTER'
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 hover:brightness-110'
                      : 'bg-gradient-to-r from-cyan-500 to-blue-500 text-slate-950 hover:brightness-110'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {isBusy
                      ? authTab === 'REGISTER'
                        ? 'Creating Account...'
                        : 'Logging In...'
                      : authTab === 'REGISTER'
                      ? 'Register & Save to Cloud'
                      : 'Login & Load Hero'}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Option 2: Play as Guest */}
          <button
            type="button"
            onClick={handleGuest}
            className={`w-full text-left p-2.5 rounded-xl border transition-all active:scale-[0.99] ${
              acct.chosen && acct.mode === 'guest'
                ? 'bg-cyan-950/50 border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                : 'bg-slate-900/90 border-slate-700 hover:border-cyan-400/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <User className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="text-xs font-black text-slate-100">Play as Guest (This Device Only)</span>
              </div>
              {acct.chosen && acct.mode === 'guest' && (
                <span className="text-[9px] font-black text-cyan-300 bg-cyan-500/20 border border-cyan-400/40 px-1.5 py-0.5 rounded-full">
                  ACTIVE
                </span>
              )}
            </div>
            <p className="mt-1 text-[9.5px] text-slate-400 leading-snug">
              Start immediately with local browser save. You can Register anytime from the top HUD to carry your hero to other devices.
            </p>
          </button>

          {/* Local Save JSON Import Toggle */}
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowImport(prev => !prev)}
              className="w-full text-[10px] text-slate-400 hover:text-cyan-300 font-semibold flex items-center justify-center gap-1"
            >
              <Upload className="w-3 h-3" />
              <span>{showImport ? 'Hide Save Import' : 'Restore from Exported Save JSON'}</span>
            </button>
            {showImport && (
              <div className="mt-1.5 space-y-1.5">
                <textarea
                  value={importJson}
                  onChange={e => setImportJson(e.target.value)}
                  rows={3}
                  placeholder="Paste exported JSON from Settings -> Export Save (JSON)..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-[10px] text-slate-200 font-mono focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleImportJson}
                  className="w-full py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[10px] uppercase"
                >
                  Import &amp; Continue
                </button>
              </div>
            )}
          </div>

          {(statusNote || acct.errorMessage) && (
            <p
              className={`text-center text-[10px] font-semibold rounded-lg px-2 py-1.5 border ${
                statusOk && !acct.errorMessage
                  ? 'text-emerald-300 bg-emerald-950/40 border-emerald-500/30'
                  : 'text-amber-300 bg-amber-950/40 border-amber-500/30'
              }`}
            >
              {statusNote || acct.errorMessage}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
