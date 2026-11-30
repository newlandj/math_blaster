import { useState } from 'react';
import { ArrowLeft, Copy, Check, Users, Play, WifiOff } from 'lucide-react';
import type { RoomMemberInfo } from '../shared/types';

interface OnlineLobbyProps {
  connected: boolean;
  connecting: boolean;
  roomCode: string | null;
  playerId: 1 | 2 | null;
  members: RoomMemberInfo[];
  error: string | null;
  serverAvailable: boolean;
  customWsUrl: string;
  onSaveCustomWsUrl: (url: string) => void;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onStartGame: () => void;
  onBack: () => void;
}

export function OnlineLobby({
  connected,
  connecting,
  roomCode,
  playerId,
  members,
  error,
  serverAvailable,
  customWsUrl,
  onSaveCustomWsUrl,
  onCreateRoom,
  onJoinRoom,
  onStartGame,
  onBack,
}: OnlineLobbyProps) {
  const [pilotName, setPilotName] = useState('Pilot');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [wsInput, setWsInput] = useState(customWsUrl);

  const handleCopy = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#070B19] p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#11182E] border border-white/15 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
          <span className="text-xs font-mono text-slate-400">
            {connecting ? 'Connecting...' : connected ? 'Live Server Ready' : 'Offline Mode'}
          </span>
        </div>

        <h2 className="font-display text-2xl font-bold text-white mb-1">
          Online Room Co-op
        </h2>
        <p className="text-sm text-slate-300 mb-6">
          Play together across two separate iPads using a 4-character room code.
        </p>

        {!serverAvailable && !connected && (
          <div className="mb-6 rounded-xl bg-[#18223F] border border-amber-400/30 p-4 text-sm text-slate-200">
            <div className="flex items-center gap-2 font-semibold text-amber-300 mb-1">
              <WifiOff className="h-4 w-4" />
              <span>No Multiplayer Server Detected Here</span>
            </div>
            <p className="text-slate-300 text-xs leading-relaxed mb-3">
              Static hosting (like GitHub Pages) runs Solo and Same-iPad 2P Co-op directly in the browser. For cross-iPad Room Codes, host the app on a Node server or enter your WebSocket server URL below.
            </p>
            <div className="flex gap-2">
              <input
                type="url"
                value={wsInput}
                onChange={(e) => setWsInput(e.target.value)}
                placeholder="wss://your-server.example.com/ws"
                className="flex-1 min-h-[44px] rounded-lg bg-[#070B19] border border-white/15 px-3 text-sm text-white placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => onSaveCustomWsUrl(wsInput)}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                Connect
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-400/40 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {!roomCode ? (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Pilot Callsign
              </label>
              <input
                type="text"
                maxLength={14}
                value={pilotName}
                onChange={(e) => setPilotName(e.target.value)}
                placeholder="Pilot Name"
                className="w-full min-h-[48px] rounded-xl bg-[#070B19] border border-white/15 px-4 text-base text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <button
                type="button"
                onClick={() => onCreateRoom(pilotName)}
                disabled={!connected}
                className="min-h-[56px] rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 font-display font-bold text-base px-5 py-3 transition-colors cursor-pointer whitespace-nowrap"
              >
                Create New Room
              </button>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="CODE"
                  className="w-28 min-h-[56px] rounded-xl bg-[#070B19] border border-white/15 px-3 text-center font-mono text-xl font-bold tracking-widest text-white uppercase focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => onJoinRoom(joinCode, pilotName)}
                  disabled={!connected || joinCode.trim().length < 4}
                  className="flex-1 min-h-[56px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-display font-bold text-base px-4 py-3 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-xl bg-[#070B19] border border-white/10 p-5 text-center">
              <div className="text-xs text-slate-400 mb-1">Share Room Code With Co-Pilot</div>
              <div className="flex items-center justify-center gap-3">
                <span className="font-mono text-4xl font-bold tracking-[0.22em] text-cyan-300">
                  {roomCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
                  aria-label="Copy room code"
                >
                  {copied ? <Check className="h-5 w-5 text-emerald-400" /> : <Copy className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
                <Users className="h-4 w-4" />
                <span>Pilots in Squad ({members.length}/2)</span>
              </div>
              {members.map((m) => (
                <div
                  key={m.playerId}
                  className="flex items-center justify-between rounded-xl bg-[#18223F] border border-white/10 px-4 py-3"
                >
                  <span className="font-medium text-white">
                    {m.name} {m.playerId === playerId ? '(You)' : ''}
                  </span>
                  <span
                    className={`text-xs font-mono ${
                      m.playerId === 1 ? 'text-cyan-300' : 'text-amber-300'
                    }`}
                  >
                    {m.playerId === 1 ? 'Cyan Ship · Host' : 'Amber Ship'}
                  </span>
                </div>
              ))}
              {members.length < 2 && (
                <div className="rounded-xl border border-dashed border-white/15 px-4 py-3 text-sm text-slate-400 text-center">
                  Waiting for Pilot 2 (or Pilot 1 can launch solo right now!)
                </div>
              )}
            </div>

            {playerId === 1 ? (
              <button
                type="button"
                onClick={onStartGame}
                className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-lg transition-colors cursor-pointer"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>Launch Mission</span>
              </button>
            ) : (
              <div className="text-center text-sm text-cyan-300 font-medium py-2">
                Connected! Waiting for Pilot 1 to launch...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
