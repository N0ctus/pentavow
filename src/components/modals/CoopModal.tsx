import React, { useState, useEffect } from 'react';
import {
  CoopState,
  getCoopInviteUrl,
  getCoopState,
  initCoopRoom,
  RemotePeerState,
  subscribeCoopState,
} from '../../services/coopMultiplayer';
import { AccountSyncState, getAccountState, subscribeAccountState } from '../../services/accountSyncService';
import { gameActions, useGameStore } from '../../state/useGameStore';
import { getRealmById } from '../../data/realms';
import { ClassIcon } from '../common/ClassIcon';
import { soundManager } from '../../utils/audioManager';
import { Users, Copy, Check, Wifi, Swords, Navigation, Cloud, User, X } from 'lucide-react';
import { ModalSceneBackdrop } from '../common/ModalSceneBackdrop';

interface CoopModalProps {
  onClose: () => void;
  onOpenAccount: () => void;
}

const QUICK_LOBBIES = ['PENTAVOW-1', 'BOSS-RAID', 'SANCTUARY'] as const;

export const CoopModal: React.FC<CoopModalProps> = ({ onClose, onOpenAccount }) => {
  const store = useGameStore();
  const [coop, setCoop] = useState<CoopState>(getCoopState);
  const [acct, setAcct] = useState<AccountSyncState>(getAccountState);
  const [roomInput, setRoomInput] = useState(coop.roomCode);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [fallbackInviteUrl, setFallbackInviteUrl] = useState<string | null>(null);

  useEffect(() => {
    const unsub1 = subscribeCoopState(() => setCoop(getCoopState()));
    const unsub2 = subscribeAccountState(() => setAcct(getAccountState()));
    return () => {
      unsub1();
      unsub2();
    };
  }, []);

  const peers = Object.values(coop.peers);
  const sameRealmPeers = peers.filter(p => p.realmId === store.currentRealmId);
  const otherRealmPeers = peers.filter(p => p.realmId !== store.currentRealmId);

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    soundManager.playClick();
    initCoopRoom(roomInput);
    setRoomInput(getCoopState().roomCode);
  };

  const handleQuickRoom = (code: string) => {
    soundManager.playClick();
    initCoopRoom(code);
    setRoomInput(getCoopState().roomCode);
  };

  const handleCopyInvite = async () => {
    const inviteUrl = getCoopInviteUrl(coop.roomCode);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
        setCopiedInvite(true);
        setFallbackInviteUrl(null);
        soundManager.playClick();
        setTimeout(() => setCopiedInvite(false), 1800);
        return;
      }
    } catch {
      // Fallback below
    }
    setFallbackInviteUrl(inviteUrl);
    soundManager.playClick();
  };

  const handleJoinPeer = (peer: RemotePeerState) => {
    soundManager.playUltimate();
    if (peer.realmId !== store.currentRealmId) {
      if (!gameActions.changeRealm(peer.realmId, { x: peer.x, y: peer.y })) {
        // Fallback stay or show seal notice already handled by store
        return;
      }
    }
    gameActions.setPlayerPosition(peer.x, peer.y);
    if (peer.activeEnemyId) {
      setTimeout(() => {
        gameActions.startPlayerBattle(peer.activeEnemyId!);
      }, peer.realmId !== store.currentRealmId ? 60 : 0);
    }
    onClose();
  };

  const renderPeerCard = (peer: RemotePeerState) => {
    const hpPct = Math.max(0, Math.min(100, Math.round((peer.hp / Math.max(1, peer.maxHp)) * 100)));
    return (
      <div
        key={peer.peerId}
        className="bg-slate-950/80 border border-cyan-500/30 rounded-xl p-2 flex items-center justify-between gap-2"
      >
        <div className="flex items-center space-x-2 min-w-0 flex-1">
          <ClassIcon job={peer.job} size="sm" showTooltip={false} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-xs font-bold text-cyan-200 truncate">{peer.name}</span>
              <span className="text-[8px] font-bold px-1 rounded bg-slate-800 text-slate-300">
                Lv.{peer.level}
              </span>
              {peer.activeEnemyId && (
                <span className="text-[8px] font-black px-1 rounded bg-rose-950 text-rose-300 border border-rose-500/50 animate-pulse">
                  FIGHTING
                </span>
              )}
              <span className="text-[8px] px-1 rounded bg-slate-900 text-slate-400">
                {peer.authMode === 'account' ? 'Account' : 'Guest'}
              </span>
            </div>
            <p className="text-[9px] text-slate-400 truncate">
              {getRealmById(peer.realmId).name} • HP {hpPct}%
            </p>
            <div className="w-full max-w-[150px] h-1 bg-slate-900 rounded-full overflow-hidden mt-0.5">
              <div
                className={`h-full ${hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'}`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => handleJoinPeer(peer)}
          className="px-2 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[9px] font-black uppercase flex items-center gap-1 shrink-0"
        >
          {peer.activeEnemyId ? <Swords className="w-3 h-3" /> : <Navigation className="w-3 h-3" />}
          <span>{peer.activeEnemyId ? 'Join Fight' : 'Warp'}</span>
        </button>
      </div>
    );
  };

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget) {
          soundManager.playClick();
          onClose();
        }
      }}
      className="fixed sm:absolute inset-0 safe-area-shell z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3 select-none animate-fadeIn"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-[400px] max-h-[94dvh] sm:max-h-[88%] bg-gradient-to-b from-slate-900 to-slate-950 border-2 border-cyan-500/60 rounded-2xl p-3 sm:p-4 shadow-2xl flex flex-col overflow-hidden relative"
      >
        <ModalSceneBackdrop image="./battlegrounds/FFBE Dollet 2.jpg" opacityClass="opacity-30" />
        <div className="relative z-10 flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-slate-800 shrink-0">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm text-cyan-200 uppercase tracking-wide truncate">
                Co-op Party Lobby ($0 P2P)
              </h3>
              <p className="text-[10px] text-slate-400 flex items-center gap-1">
                <Wifi className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {coop.transportMode === 'local+p2p'
                    ? 'P2P WebRTC + Multi-Tab Live'
                    : 'Multi-Tab Local Co-op Live'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Co-op"
            onClick={() => {
              soundManager.playClick();
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Room Code Controls & Presets */}
        <form onSubmit={handleJoinRoom} className="mt-3 flex items-center gap-1.5">
          <input
            type="text"
            value={roomInput}
            maxLength={24}
            onChange={e => setRoomInput(e.target.value.toUpperCase())}
            placeholder="Room code (e.g. PENTAVOW-1)"
            className="flex-1 bg-slate-950 border border-slate-700 focus:border-cyan-400 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold text-cyan-200 outline-none"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-[10px] uppercase shrink-0"
          >
            Join
          </button>
          <button
            type="button"
            onClick={handleCopyInvite}
            title="Copy co-op invite URL"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1 shrink-0"
          >
            {copiedInvite ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedInvite ? 'Copied' : 'Invite'}</span>
          </button>
        </form>

        <div className="mt-1.5 flex items-center gap-1 flex-wrap">
          <span className="text-[9px] text-slate-500 font-bold">Lobbies:</span>
          {QUICK_LOBBIES.map(code => (
            <button
              key={code}
              type="button"
              onClick={() => handleQuickRoom(code)}
              className={`px-2 py-0.5 rounded-full text-[8.5px] font-mono font-bold border transition-all ${
                coop.roomCode === code
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {code}
            </button>
          ))}
        </div>

        {fallbackInviteUrl && (
          <input
            type="text"
            readOnly
            value={fallbackInviteUrl}
            onFocus={e => e.target.select()}
            className="mt-1.5 w-full bg-slate-950 border border-cyan-500/50 rounded px-2 py-1 text-[9px] font-mono text-cyan-200"
          />
        )}

        {/* Online Players List */}
        <div className="mt-3 flex-1 overflow-y-auto space-y-2 pr-1">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            <span>Room {coop.roomCode}</span>
            <span className="text-cyan-300">{peers.length + 1} Online</span>
          </div>

          {/* Local Player Row */}
          <div className="bg-amber-950/25 border border-amber-500/40 rounded-xl p-2 flex items-center justify-between">
            <div className="flex items-center space-x-2 min-w-0">
              <ClassIcon job={store.player.currentJob} size="sm" showTooltip={false} />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-black text-amber-200 truncate">{store.player.name}</span>
                  <span className="text-[8px] font-black px-1 rounded bg-amber-500/20 text-amber-300">YOU</span>
                  <span className="text-[8px] font-bold px-1 rounded bg-slate-900 text-slate-300">
                    {acct.mode === 'account' ? 'Account Sync' : 'Guest'}
                  </span>
                </div>
                <p className="text-[9px] text-slate-400 truncate">
                  Lv.{store.player.jobs[store.player.currentJob]?.level || 1} • {getRealmById(store.currentRealmId).name}
                </p>
              </div>
            </div>
          </div>

          {peers.length === 0 ? (
            <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 text-center space-y-1">
              <p className="text-xs font-bold text-slate-300">Waiting for teammates in {coop.roomCode}...</p>
              <p className="text-[10px] text-slate-500">
                Open another tab or share your Invite URL with a friend using the same room code.
              </p>
            </div>
          ) : (
            <>
              {sameRealmPeers.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[9px] font-bold text-emerald-400 uppercase">
                    On Your Map ({sameRealmPeers.length})
                  </p>
                  {sameRealmPeers.map(renderPeerCard)}
                </div>
              )}
              {otherRealmPeers.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[9px] font-bold text-slate-400 uppercase">
                    Other Realms ({otherRealmPeers.length})
                  </p>
                  {otherRealmPeers.map(renderPeerCard)}
                </div>
              )}
            </>
          )}
        </div>

        {/* Account Sync Status Footer */}
        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {acct.mode === 'account' ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <User className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            )}
            <span className="text-[10px] text-slate-300 truncate">
              {acct.mode === 'account' && acct.user
                ? `Synced: @${acct.user.username}`
                : 'Playing as Guest (Local Save)'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundManager.playClick();
              onClose();
              onOpenAccount();
            }}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[9px] font-black uppercase shrink-0"
          >
            {acct.mode === 'account' ? 'Account' : 'Login / Register'}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
