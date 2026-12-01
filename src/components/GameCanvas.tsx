import { useEffect, useRef } from 'react';
import {
  PLAYER_MAX_X,
  PLAYER_MAX_Y,
  PLAYER_MIN_X,
  PLAYER_MIN_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../shared/simulation';
import type { PlayerInputPayload, WorldSnapshot } from '../shared/types';
import { arcadeAudio } from '../game/audio';
import { renderWorld } from '../game/renderer';

interface GameCanvasProps {
  worldRef: React.MutableRefObject<WorldSnapshot | null>;
  localPlayerId?: 1 | 2;
  onPlayerInput: (input: PlayerInputPayload) => void;
}

interface ActivePointer {
  playerId: 1 | 2;
  lastWorldX: number;
  lastWorldY: number;
}

export function GameCanvas({
  worldRef,
  localPlayerId,
  onPlayerInput,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointersRef = useRef<Map<number, ActivePointer>>(new Map());
  const keysRef = useRef<Set<string>>(new Set());
  const targetsRef = useRef<Record<1 | 2, { x: number; y: number; firing: boolean }>>({
    1: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT - 60, firing: false },
    2: { x: WORLD_WIDTH * 0.7, y: WORLD_HEIGHT - 60, firing: false },
  });

  // Sync initial targets when world resets or phase starts
  useEffect(() => {
    const w = worldRef.current;
    if (!w) return;
    for (const p of w.players) {
      targetsRef.current[p.id] = { x: p.targetX, y: p.targetY, firing: p.firing };
    }
  });

  // High-DPI render loop + keyboard polling
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;
      const canvas = canvasRef.current;

      // Keyboard support for desktop play/testing
      if (world && world.phase === 'PLAYING') {
        const keys = keysRef.current;
        const p1Speed = 420 * dt;
        const p1Id: 1 | 2 = world.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;

        let p1Dx = 0;
        let p1Dy = 0;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) p1Dx -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) p1Dx += 1;
        if (keys.has('ArrowUp') || keys.has('KeyW')) p1Dy -= 1;
        if (keys.has('ArrowDown') || keys.has('KeyS')) p1Dy += 1;
        const p1KeyFire = keys.has('Space');

        if (p1Dx !== 0 || p1Dy !== 0 || p1KeyFire) {
          const cur = targetsRef.current[p1Id];
          cur.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, cur.x + p1Dx * p1Speed));
          cur.y = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, cur.y + p1Dy * p1Speed));
          cur.firing = p1KeyFire || Array.from(pointersRef.current.values()).some((pt) => pt.playerId === p1Id);
          onPlayerInput({
            playerId: p1Id,
            targetX: cur.x,
            targetY: cur.y,
            firing: cur.firing,
          });
        }

        if (world.mode === 'LOCAL_2P') {
          let p2Dx = 0;
          let p2Dy = 0;
          if (keys.has('KeyJ')) p2Dx -= 1;
          if (keys.has('KeyL')) p2Dx += 1;
          if (keys.has('KeyI')) p2Dy -= 1;
          if (keys.has('KeyK')) p2Dy += 1;
          const p2KeyFire = keys.has('Enter');
          if (p2Dx !== 0 || p2Dy !== 0 || p2KeyFire) {
            const cur2 = targetsRef.current[2];
            cur2.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, cur2.x + p2Dx * p1Speed));
            cur2.y = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, cur2.y + p2Dy * p1Speed));
            cur2.firing = p2KeyFire || Array.from(pointersRef.current.values()).some((pt) => pt.playerId === 2);
            onPlayerInput({
              playerId: 2,
              targetX: cur2.x,
              targetY: cur2.y,
              firing: cur2.firing,
            });
          }
        }
      }

      if (canvas && world) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = WORLD_WIDTH * dpr;
        const targetH = WORLD_HEIGHT * dpr;
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderWorld(ctx, world, now / 1000, localPlayerId);
          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [worldRef, localPlayerId, onPlayerInput]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (worldRef.current?.phase === 'PLAYING') {
          e.preventDefault();
        }
      }
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      if (e.code === 'Space' && worldRef.current?.phase === 'PLAYING') {
        const p1Id: 1 | 2 = worldRef.current.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;
        const cur = targetsRef.current[p1Id];
        cur.firing = Array.from(pointersRef.current.values()).some((pt) => pt.playerId === p1Id);
        onPlayerInput({ playerId: p1Id, targetX: cur.x, targetY: cur.y, firing: cur.firing });
      }
      if (e.code === 'Enter' && worldRef.current?.mode === 'LOCAL_2P') {
        const cur2 = targetsRef.current[2];
        cur2.firing = Array.from(pointersRef.current.values()).some((pt) => pt.playerId === 2);
        onPlayerInput({ playerId: 2, targetX: cur2.x, targetY: cur2.y, firing: cur2.firing });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [worldRef, localPlayerId, onPlayerInput]);

  const toWorldPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * WORLD_WIDTH;
    const wy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * WORLD_HEIGHT;
    return { wx, wy };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    arcadeAudio.unlock();
    const world = worldRef.current;
    if (!world || world.phase !== 'PLAYING') return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const { wx, wy } = toWorldPoint(e);

    let playerId: 1 | 2 = 1;
    if (world.mode === 'ONLINE_2P' && localPlayerId) {
      playerId = localPlayerId;
    } else if (world.mode === 'LOCAL_2P') {
      playerId = wx < WORLD_WIDTH / 2 ? 1 : 2;
    }

    const activePlayer = world.players.find((p) => p.id === playerId);
    if (activePlayer) {
      targetsRef.current[playerId] = {
        x: activePlayer.x,
        y: activePlayer.y,
        firing: true,
      };
    }

    pointersRef.current.set(e.pointerId, {
      playerId,
      lastWorldX: wx,
      lastWorldY: wy,
    });

    const t = targetsRef.current[playerId];
    onPlayerInput({
      playerId,
      targetX: t.x,
      targetY: t.y,
      firing: true,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = pointersRef.current.get(e.pointerId);
    if (!active) return;

    const { wx, wy } = toWorldPoint(e);
    const dx = wx - active.lastWorldX;
    const dy = wy - active.lastWorldY;
    active.lastWorldX = wx;
    active.lastWorldY = wy;

    const t = targetsRef.current[active.playerId];
    let nextX = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, t.x + dx));
    let nextY = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, t.y + dy));
    const world = worldRef.current;
    const activePlayer = world?.players.find((p) => p.id === active.playerId);
    if (activePlayer) {
      const ldx = nextX - activePlayer.x;
      const ldy = nextY - activePlayer.y;
      const ldist = Math.hypot(ldx, ldy);
      if (ldist > 72) {
        nextX = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, activePlayer.x + (ldx / ldist) * 72));
        nextY = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, activePlayer.y + (ldy / ldist) * 72));
      }
    }
    t.x = nextX;
    t.y = nextY;
    t.firing = true;

    onPlayerInput({
      playerId: active.playerId,
      targetX: t.x,
      targetY: t.y,
      firing: true,
    });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const active = pointersRef.current.get(e.pointerId);
    if (!active) return;
    pointersRef.current.delete(e.pointerId);

    const stillHeld = Array.from(pointersRef.current.values()).some(
      (pt) => pt.playerId === active.playerId,
    );
    const t = targetsRef.current[active.playerId];
    t.firing = stillHeld;
    onPlayerInput({
      playerId: active.playerId,
      targetX: t.x,
      targetY: t.y,
      firing: stillHeld,
    });
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="touch-arena h-full w-auto max-w-full aspect-[6/7] rounded-2xl border border-white/10 shadow-2xl bg-[#050814]"
    />
  );
}
