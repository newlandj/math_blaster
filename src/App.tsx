import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  Rocket,
  Home,
  ArrowLeftRight,
} from 'lucide-react';
import { GameCanvas } from './components/GameCanvas';
import { MathModal } from './components/MathModal';
import { OnlineLobby } from './components/OnlineLobby';
import { arcadeAudio } from './game/audio';
import {
  acknowledgeMathExplanation,
  applyPlayerInput,
  createNewWorld,
  skipMathChallenge,
  stepWorld,
  submitMathChoice,
} from './shared/simulation';
import type {
  ClientWsMessage,
  GameMode,
  PlayerInputPayload,
  RoomMemberInfo,
  ServerWsMessage,
  WorldSnapshot,
} from './shared/types';

const HIGH_SCORE_KEY = 'starpede_high_score';
const WS_URL_KEY = 'starpede_custom_ws_url';

function readSavedHighScore(): number {
  try {
    return Number(window.localStorage.getItem(HIGH_SCORE_KEY) || '0') || 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number) {
  try {
    const prev = readSavedHighScore();
    if (score > prev) {
      window.localStorage.setItem(HIGH_SCORE_KEY, String(score));
    }
  } catch {
    // ignore
  }
}

export default function App() {
  const [viewMode, setViewMode] = useState<'TITLE' | 'LOBBY' | 'GAME'>('TITLE');
  const [highScore, setHighScore] = useState<number>(() => readSavedHighScore());
  const [muted, setMuted] = useState<boolean>(() => arcadeAudio.isMuted());

  // Render trigger synced from mutable worldRef for HUD & modals
  const worldRef = useRef<WorldSnapshot | null>(null);
  const [hudState, setHudState] = useState<WorldSnapshot | null>(null);

  // Online multiplayer WebSocket state
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsConnecting, setWsConnecting] = useState(false);
  const [serverAvailable, setServerAvailable] = useState(true);
  const [customWsUrl, setCustomWsUrl] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WS_URL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [localPlayerId, setLocalPlayerId] = useState<1 | 2 | undefined>(undefined);
  const [roomMembers, setRoomMembers] = useState<RoomMemberInfo[]>([]);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const lastInputSentAtRef = useRef<number>(0);

  const toggleMute = () => {
    const next = !muted;
    arcadeAudio.setMuted(next);
    setMuted(next);
    if (!next) {
      arcadeAudio.unlock();
      arcadeAudio.playEvent('POWERUP');
    }
  };

  // Start Solo or Local 2P game
  const startLocalGame = (mode: Extract<GameMode, 'SOLO' | 'LOCAL_2P'>) => {
    arcadeAudio.unlock();
    const fresh = createNewWorld(mode);
    worldRef.current = fresh;
    setHudState({ ...fresh });
    setLocalPlayerId(undefined);
    setViewMode('GAME');
  };

  // Connect to WebSocket server for Online Co-op
  const connectWebSocket = useCallback(
    async (overrideUrl?: string) => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setLobbyError(null);
      setWsConnecting(true);

      let targetUrl = overrideUrl?.trim() || customWsUrl.trim();
      if (!targetUrl) {
        try {
          const res = await fetch('/api/health');
          const data = (await res.json()) as { ok?: boolean; multiplayer?: boolean };
          if (!res.ok || !data?.multiplayer) {
            setServerAvailable(false);
            setWsConnecting(false);
            return;
          }
          setServerAvailable(true);
        } catch {
          setServerAvailable(false);
          setWsConnecting(false);
          return;
        }
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        targetUrl = `${proto}//${window.location.host}/ws`;
      }

      try {
        const socket = new WebSocket(targetUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          setWsConnected(true);
          setWsConnecting(false);
          setServerAvailable(true);
          setLobbyError(null);
        };

        socket.onmessage = (event) => {
          let msg: ServerWsMessage;
          try {
            msg = JSON.parse(event.data) as ServerWsMessage;
          } catch {
            return;
          }
          if (msg.type === 'room:state') {
            setRoomCode(msg.code);
            setLocalPlayerId(msg.playerId);
            setRoomMembers(msg.members);
            if (msg.started) {
              setViewMode('GAME');
            }
          } else if (msg.type === 'room:error') {
            setLobbyError(msg.message);
          } else if (msg.type === 'world:snapshot') {
            worldRef.current = msg.snapshot;
            for (const ev of msg.snapshot.events) {
              arcadeAudio.playEvent(ev);
            }
            if (msg.snapshot.stats.totalScore > highScore) {
              saveHighScore(msg.snapshot.stats.totalScore);
              setHighScore(msg.snapshot.stats.totalScore);
            }
            setHudState(msg.snapshot);
            setViewMode('GAME');
          } else if (msg.type === 'room:closed') {
            setLobbyError(msg.reason);
            setRoomCode(null);
            setViewMode('LOBBY');
          }
        };

        socket.onerror = () => {
          setWsConnecting(false);
          setWsConnected(false);
          setLobbyError('Could not connect to multiplayer server.');
        };

        socket.onclose = () => {
          setWsConnected(false);
          setWsConnecting(false);
        };
      } catch {
        setWsConnecting(false);
        setWsConnected(false);
        setLobbyError('Invalid WebSocket server URL.');
      }
    },
    [customWsUrl, highScore],
  );

  const openOnlineLobby = () => {
    arcadeAudio.unlock();
    setRoomCode(null);
    setRoomMembers([]);
    setLobbyError(null);
    setViewMode('LOBBY');
    connectWebSocket();
  };

  const sendWs = (msg: ClientWsMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  };

  // Local simulation loop (runs only for SOLO and LOCAL_2P)
  useEffect(() => {
    if (viewMode !== 'GAME') return;
    const world = worldRef.current;
    if (!world || world.mode === 'ONLINE_2P') return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const w = worldRef.current;
      if (!w || w.mode === 'ONLINE_2P') return;

      const prevPhase = w.phase;
      const prevFlips = w.players.map((p) => p.facingFlip).join(',');
      stepWorld(w, dt);
      const currFlips = w.players.map((p) => p.facingFlip).join(',');

      for (const ev of w.events) {
        arcadeAudio.playEvent(ev);
      }

      if (w.stats.totalScore > highScore) {
        saveHighScore(w.stats.totalScore);
        setHighScore(w.stats.totalScore);
      }

      hudSyncAccum += dt;
      if (
        prevPhase !== w.phase ||
        prevFlips !== currFlips ||
        w.events.includes('PLAYER_HIT') ||
        w.events.includes('POWERUP') ||
        (w.phase === 'LEVEL_TRANSITION' && hudSyncAccum >= 0.02) ||
        hudSyncAccum >= 0.1
      ) {
        hudSyncAccum = 0;
        setHudState({ ...w });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [viewMode, highScore]);

  // Clean up WebSocket on unmount or return to title
  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const handleReturnHome = () => {
    wsRef.current?.close();
    wsRef.current = null;
    setWsConnected(false);
    setRoomCode(null);
    worldRef.current = null;
    setHudState(null);
    setViewMode('TITLE');
  };

  const handlePlayerInput = useCallback((input: PlayerInputPayload) => {
    const w = worldRef.current;
    if (!w) return;
    if (w.mode === 'ONLINE_2P') {
      const now = performance.now();
      if (input.flipToggle || !input.firing || now - lastInputSentAtRef.current >= 24) {
        lastInputSentAtRef.current = now;
        sendWs({ type: 'player:input', input });
      }
      // Subtle local predictive aim update
      applyPlayerInput(w, input);
    } else {
      applyPlayerInput(w, input);
    }
  }, []);

  const handleFlipShip = () => {
    const w = worldRef.current;
    if (!w || w.phase !== 'PLAYING') return;
    const pid: 1 | 2 = w.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;
    const player = w.players.find((p) => p.id === pid);
    if (!player || !player.alive) return;
    handlePlayerInput({
      playerId: pid,
      targetX: player.targetX,
      targetY: player.targetY,
      firing: player.firing,
      flipToggle: true,
    });
    if (w.mode !== 'ONLINE_2P') {
      setHudState({ ...w });
    }
  };

  const handleMathChoice = (choice: number) => {
    const w = worldRef.current;
    if (!w) return;
    if (w.mode === 'ONLINE_2P') {
      sendWs({ type: 'math:answer', choice });
    } else {
      submitMathChoice(w, choice);
      for (const ev of w.events) arcadeAudio.playEvent(ev);
      setHudState({ ...w });
    }
  };

  const handleMathSkip = () => {
    const w = worldRef.current;
    if (!w) return;
    if (w.mode === 'ONLINE_2P') {
      sendWs({ type: 'math:skip' });
    } else {
      skipMathChallenge(w);
      setHudState({ ...w });
    }
  };

  const handleMathAcknowledge = () => {
    const w = worldRef.current;
    if (!w) return;
    if (w.mode === 'ONLINE_2P') {
      sendWs({ type: 'math:acknowledge' });
    } else {
      acknowledgeMathExplanation(w);
      setHudState({ ...w });
    }
  };

  const handleTogglePause = () => {
    const w = worldRef.current;
    if (!w) return;
    if (w.mode === 'ONLINE_2P') {
      sendWs({ type: 'game:pause', paused: w.phase === 'PLAYING' });
    } else {
      if (w.phase === 'PLAYING') {
        w.phase = 'PAUSED';
      } else if (w.phase === 'PAUSED') {
        w.phase = 'PLAYING';
      }
      setHudState({ ...w });
    }
  };

  const handleRestart = () => {
    const w = worldRef.current;
    if (!w) return;
    if (w.mode === 'ONLINE_2P') {
      sendWs({ type: 'game:restart' });
    } else {
      const fresh = createNewWorld(w.mode);
      worldRef.current = fresh;
      setHudState({ ...fresh });
    }
  };

  return (
    <div className="relative h-full w-full bg-[#070B19] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* TITLE MENU */}
      {viewMode === 'TITLE' && (
        <main className="flex-1 flex items-center justify-center p-4 sm:p-8 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl bg-[#11182E] border border-white/12 p-6 sm:p-10 shadow-2xl">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-400/30">
                  <Rocket className="h-6 w-6 text-cyan-300" />
                </div>
                <div>
                  <div className="text-xs font-mono text-cyan-300 tracking-wide">
                    9-World Space Blaster
                  </div>
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight text-balance">
                    Centipede Apocalypse
                  </h1>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="h-5 w-5 text-slate-400" /> : <Volume2 className="h-5 w-5 text-cyan-300" />}
              </button>
            </div>

            <p className="text-base text-slate-300 leading-relaxed mb-4">
              Pilot through 9 distinct vertical and horizontal worlds, weave around solid terrain, flip 180° to fire backwards, and defeat Mothership Bosses. Solve adaptive math gates between worlds or grab glowing math bonuses in flight.
            </p>

            {/* Unboxed Metadata Bar & Touch Control Guide */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-400 tabular-nums pb-4 mb-4 border-b border-white/10">
              <span>Family High Score: {highScore.toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span>9 Worlds (Vertical &amp; Horizontal)</span>
              <span aria-hidden="true">·</span>
              <span>Adaptive Math Tiers 1–4</span>
            </div>
            <p className="text-xs font-mono text-cyan-200/90 mb-6">
              Controls: 1 finger moves · Add 2nd finger to shoot · Double-tap (or Shift / F) flips 180°
            </p>

            {/* Mode Launch Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <button
                type="button"
                onClick={() => startLocalGame('SOLO')}
                className="min-h-[76px] flex flex-col items-start justify-center rounded-xl bg-cyan-400 hover:bg-cyan-300 active:scale-[0.98] text-slate-950 p-4 text-left transition-all cursor-pointer"
              >
                <span className="font-display text-lg font-extrabold flex items-center gap-2">
                  <Play className="h-5 w-5 fill-current" />
                  Solo Mission
                </span>
                <span className="text-xs font-medium text-slate-900/80 mt-0.5">
                  1 Player · 1-finger steer, 2nd fires
                </span>
              </button>

              <button
                type="button"
                onClick={() => startLocalGame('LOCAL_2P')}
                className="min-h-[76px] flex flex-col items-start justify-center rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 p-4 text-left transition-all cursor-pointer"
              >
                <span className="font-display text-lg font-extrabold flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Same-iPad Co-op
                </span>
                <span className="text-xs font-medium text-slate-900/80 mt-0.5">
                  2 Players · Split touch zones
                </span>
              </button>

              <button
                type="button"
                onClick={openOnlineLobby}
                className="min-h-[76px] flex flex-col items-start justify-center rounded-xl bg-[#18223F] hover:bg-[#1E2B4E] active:scale-[0.98] border border-white/15 text-white p-4 text-left transition-all cursor-pointer"
              >
                <span className="font-display text-lg font-bold flex items-center gap-2">
                  <Wifi className="h-5 w-5 text-cyan-300" />
                  Online Co-op
                </span>
                <span className="text-xs text-slate-300 mt-0.5">
                  2 iPads · 4-char room code
                </span>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* ONLINE ROOM LOBBY */}
      {viewMode === 'LOBBY' && (
        <OnlineLobby
          connected={wsConnected}
          connecting={wsConnecting}
          roomCode={roomCode}
          playerId={localPlayerId ?? null}
          members={roomMembers}
          error={lobbyError}
          serverAvailable={serverAvailable}
          customWsUrl={customWsUrl}
          onSaveCustomWsUrl={(url) => {
            setCustomWsUrl(url);
            try {
              window.localStorage.setItem(WS_URL_KEY, url);
            } catch {
              // ignore
            }
            connectWebSocket(url);
          }}
          onCreateRoom={(name) => sendWs({ type: 'room:create', name })}
          onJoinRoom={(code, name) => sendWs({ type: 'room:join', code, name })}
          onStartGame={() => sendWs({ type: 'room:start' })}
          onBack={handleReturnHome}
        />
      )}

      {/* ACTIVE GAMEPLAY VIEW */}
      {viewMode === 'GAME' && hudState && (
        <>
          {/* Compact Top Arcade HUD (under 15% mobile/tablet viewport height) */}
          <header className="h-[52px] shrink-0 px-3 sm:px-6 bg-[#0B1124] border-b border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-5 min-w-0 font-mono tabular-nums text-xs sm:text-sm">
              <div className="whitespace-nowrap">
                <span className="text-slate-400 mr-1">SCORE</span>
                <span className="font-bold text-white">
                  {hudState.stats.totalScore.toLocaleString()}
                </span>
              </div>
              <span className="text-slate-600">·</span>
              <div className="whitespace-nowrap">
                <span className="text-slate-400 mr-1">
                  {hudState.stats.isBossStage ? 'BOSS' : 'LVL'}
                </span>
                <span
                  className={
                    hudState.stats.isBossStage
                      ? 'font-bold text-amber-300'
                      : 'font-bold text-cyan-300'
                  }
                >
                  {hudState.stats.isBossStage
                    ? hudState.stats.bossStageNumber
                    : hudState.stats.wave}
                </span>
                <span className="text-slate-400 ml-1" aria-hidden="true">
                  {hudState.orientation === 'HORIZONTAL' ? '→' : '↑'}
                </span>
              </div>
              <span className="text-slate-600">·</span>
              <div className="whitespace-nowrap">
                <span className="text-slate-400 mr-1">
                  {hudState.stats.isBossStage ? 'HP' : 'FOES'}
                </span>
                <span className="font-bold text-emerald-300">
                  {hudState.stats.creaturesRemaining}
                </span>
                <span className="text-slate-500">/{hudState.stats.creaturesTotal}</span>
              </div>
              <span className="text-slate-600 hidden md:inline">·</span>
              <div className="whitespace-nowrap hidden md:block text-slate-300">
                Math Tier {hudState.math.tier}
              </div>
            </div>

            {/* Player Lives & Current Life Health Meter */}
            <div className="flex items-center gap-3 sm:gap-4 font-mono tabular-nums text-xs sm:text-sm">
              {hudState.players.map((p) => {
                const hpColor =
                  p.hp >= 3
                    ? 'bg-emerald-400'
                    : p.hp === 2
                    ? 'bg-amber-400'
                    : 'bg-rose-400';
                return (
                  <div key={p.id} className="flex items-center gap-2 whitespace-nowrap">
                    <div className="flex items-center gap-1">
                      <Heart
                        className={`h-4 w-4 ${
                          p.id === 1 ? 'text-cyan-400 fill-cyan-400' : 'text-amber-400 fill-amber-400'
                        }`}
                      />
                      <span className="font-bold text-white">
                        {hudState.players.length > 1 ? `P${p.id}: ${p.lives}` : p.lives}
                      </span>
                    </div>
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`Hull health ${p.hp} of ${p.maxHp}`}
                      title={`Health: ${p.hp}/${p.maxHp}`}
                    >
                      {Array.from({ length: p.maxHp }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-2.5 w-2.5 rounded-[2px] ${
                            idx < p.hp ? hpColor : 'bg-white/15'
                          }`}
                        />
                      ))}
                    </div>
                    {p.shieldTimer > 0 && (
                      <Shield className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    {p.facingFlip && (
                      <span className="text-[10px] font-bold text-amber-300">REV</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {(() => {
                const targetPid: 1 | 2 =
                  hudState.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;
                const isFlipped = Boolean(
                  hudState.players.find((p) => p.id === targetPid)?.facingFlip,
                );
                return (
                  <button
                    type="button"
                    onClick={handleFlipShip}
                    aria-label="Flip ship 180 degrees"
                    title="Flip 180° (Double-tap or Shift / F)"
                    className={`min-h-[40px] min-w-[40px] px-2 flex items-center justify-center gap-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                      isFlipped
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 hover:bg-amber-400/30'
                        : 'hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    <ArrowLeftRight className="h-4 w-4" />
                    <span className="hidden sm:inline">FLIP</span>
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
              </button>
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={hudState.phase === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
              >
                {hudState.phase === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Main Centered Canvas Arena */}
          <main className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 bg-[#070B19]">
            <GameCanvas
              worldRef={worldRef}
              localPlayerId={localPlayerId}
              onPlayerInput={handlePlayerInput}
            />
          </main>

          {/* Dramatic Level Fade-Out / Fade-In Curtain */}
          {hudState.phase === 'LEVEL_TRANSITION' && hudState.transition.kind !== 'NONE' && (() => {
            const duration = Math.max(0.01, hudState.transition.duration);
            const progress = Math.max(0, Math.min(1, 1 - hudState.transition.timer / duration));
            const isOutro = hudState.transition.kind === 'OUTRO';
            const curtainOpacity = isOutro
              ? Math.min(0.94, (progress / 0.75) * 0.94)
              : progress < 0.3
              ? 0.94
              : Math.max(0, 0.94 * (1 - (progress - 0.3) / 0.7));
            const textOpacity = isOutro
              ? Math.min(1, progress / 0.35)
              : progress < 0.55
              ? 1
              : Math.max(0, 1 - (progress - 0.55) / 0.45);
            return (
              <div
                className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center p-6"
                style={{ backgroundColor: `rgba(5, 8, 20, ${curtainOpacity.toFixed(3)})` }}
              >
                <div
                  className="text-center max-w-lg transition-transform duration-150"
                  style={{
                    opacity: textOpacity,
                    transform: `scale(${isOutro ? 0.96 + progress * 0.04 : 1})`,
                  }}
                >
                  <div className="font-mono text-xs sm:text-sm uppercase tracking-[0.22em] text-cyan-300 mb-2">
                    {isOutro
                      ? hudState.stats.isBossStage
                        ? 'Boss Defeated'
                        : 'Sector Cleared'
                      : hudState.stats.isBossStage
                      ? `Boss Battle ${hudState.stats.bossStageNumber}`
                      : `Starting Level ${hudState.stats.wave}`}
                  </div>
                  <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight text-balance">
                    {hudState.transition.title}
                  </h2>
                  {hudState.transition.subtitle && (
                    <p className="mt-3 text-sm sm:text-base text-slate-200">
                      {hudState.transition.subtitle}
                    </p>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Math Shield Rescue, Wave Vault & Between-Level Gate Overlay */}
          <MathModal
            phase={hudState.phase}
            level={hudState.stats.wave}
            isBossStage={hudState.stats.isBossStage}
            bossStageNumber={hudState.stats.bossStageNumber}
            math={hudState.math}
            onChoose={handleMathChoice}
            onSkip={handleMathSkip}
            onAcknowledge={handleMathAcknowledge}
          />

          {/* Pause Modal */}
          {hudState.phase === 'PAUSED' && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/80 backdrop-blur-sm p-4">
              <div className="w-full max-w-sm rounded-2xl bg-[#11182E] border border-white/15 p-6 text-center shadow-2xl">
                <h2 className="font-display text-2xl font-bold text-white mb-2">
                  Mission Paused
                </h2>
                <p className="text-sm text-slate-300 mb-6">
                  {hudState.stats.isBossStage
                    ? `Boss ${hudState.stats.bossStageNumber}`
                    : `Level ${hudState.stats.wave}`}{' '}
                  · Score {hudState.stats.totalScore.toLocaleString()}
                </p>
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="w-full min-h-[48px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="w-full min-h-[48px] rounded-xl bg-[#18223F] hover:bg-white/10 border border-white/10 text-white font-semibold text-base transition-colors cursor-pointer"
                  >
                    Restart Level 1
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnHome}
                    className="w-full min-h-[48px] rounded-xl text-slate-300 hover:text-white hover:bg-white/5 font-medium text-sm transition-colors cursor-pointer"
                  >
                    Back to Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Summary Modal */}
          {hudState.phase === 'GAME_OVER' && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/85 backdrop-blur-md p-4">
              <div className="w-full max-w-md rounded-2xl bg-[#11182E] border border-white/15 p-6 sm:p-8 text-center shadow-2xl">
                <h2 className="font-display text-3xl font-extrabold text-white mb-1">
                  Mission Complete
                </h2>
                <p className="text-sm text-slate-300 mb-6">
                  Great flying! Here is your flight & math log.
                </p>

                <div className="grid grid-cols-2 gap-3 mb-6 text-left">
                  <div className="rounded-xl bg-[#070B19] border border-white/10 p-3.5">
                    <div className="text-xs text-slate-400">Final Score</div>
                    <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums mt-0.5">
                      {hudState.stats.totalScore.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070B19] border border-white/10 p-3.5">
                    <div className="text-xs text-slate-400">Level Reached</div>
                    <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
                      {hudState.stats.wave}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070B19] border border-white/10 p-3.5">
                    <div className="text-xs text-slate-400">Math Solved</div>
                    <div className="font-mono text-xl font-bold text-emerald-400 tabular-nums mt-0.5">
                      {hudState.math.totalCorrect} / {hudState.math.totalAttempts}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#070B19] border border-white/10 p-3.5">
                    <div className="text-xs text-slate-400">Math Level</div>
                    <div className="font-mono text-xl font-bold text-amber-300 tabular-nums mt-0.5">
                      Tier {hudState.math.tier}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-base transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-5 w-5" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReturnHome}
                    className="min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#18223F] hover:bg-white/10 border border-white/10 px-5 text-white font-semibold text-base transition-colors cursor-pointer"
                  >
                    <Home className="h-4 w-4" />
                    <span>Menu</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
