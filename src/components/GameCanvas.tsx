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

interface PointerTrack {
  pointerId: number;
  lastWorldX: number;
  lastWorldY: number;
  downAt: number;
  movedDist: number;
}

interface TapRecord {
  at: number;
  x: number;
  y: number;
}

export function GameCanvas({
  worldRef,
  localPlayerId,
  onPlayerInput,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const zonePointersRef = useRef<Record<1 | 2, PointerTrack[]>>({ 1: [], 2: [] });
  const lastTapRef = useRef<Record<1 | 2, TapRecord | null>>({ 1: null, 2: null });
  const keysRef = useRef<Set<string>>(new Set());
  const targetsRef = useRef<Record<1 | 2, { x: number; y: number; firing: boolean }>>({
    1: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT - 60, firing: false },
    2: { x: WORLD_WIDTH * 0.7, y: WORLD_HEIGHT - 60, firing: false },
  });
  const lastSyncKeyRef = useRef<string>('');

  const isKeyFiring = (playerId: 1 | 2, world: WorldSnapshot) => {
    const keys = keysRef.current;
    if (world.mode === 'LOCAL_2P') {
      return playerId === 1 ? keys.has('Space') : keys.has('Enter');
    }
    const localId: 1 | 2 = world.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;
    return playerId === localId && keys.has('Space');
  };

  // High-DPI render loop + keyboard polling + phase/stage target sync
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;
      const canvas = canvasRef.current;

      if (world) {
        const stageKey = `${world.phase}:${world.stats.wave}:${world.stats.isBossStage}`;
        if (world.phase !== 'PLAYING') {
          if (zonePointersRef.current[1].length > 0 || zonePointersRef.current[2].length > 0) {
            zonePointersRef.current[1] = [];
            zonePointersRef.current[2] = [];
          }
          for (const p of world.players) {
            targetsRef.current[p.id] = { x: p.x, y: p.y, firing: false };
          }
        } else if (lastSyncKeyRef.current !== stageKey) {
          for (const p of world.players) {
            targetsRef.current[p.id] = { x: p.x, y: p.y, firing: false };
          }
        }
        lastSyncKeyRef.current = stageKey;
      }

      // Keyboard support for desktop play/testing
      if (world && world.phase === 'PLAYING') {
        const keys = keysRef.current;
        const speed = 420 * dt;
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
          cur.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, cur.x + p1Dx * speed));
          cur.y = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, cur.y + p1Dy * speed));
          cur.firing = p1KeyFire || zonePointersRef.current[p1Id].length >= 2;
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
            cur2.x = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, cur2.x + p2Dx * speed));
            cur2.y = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, cur2.y + p2Dy * speed));
            cur2.firing = p2KeyFire || zonePointersRef.current[2].length >= 2;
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
      const world = worldRef.current;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (world?.phase === 'PLAYING') {
          e.preventDefault();
        }
      }
      keysRef.current.add(e.code);

      if (!e.repeat && world && world.phase === 'PLAYING') {
        const p1Id: 1 | 2 = world.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyF') {
          const cur = targetsRef.current[p1Id];
          const firing = keysRef.current.has('Space') || zonePointersRef.current[p1Id].length >= 2;
          onPlayerInput({
            playerId: p1Id,
            targetX: cur.x,
            targetY: cur.y,
            firing,
            flipToggle: true,
          });
        } else if (e.code === 'Slash' && world.mode === 'LOCAL_2P') {
          const cur2 = targetsRef.current[2];
          const firing = keysRef.current.has('Enter') || zonePointersRef.current[2].length >= 2;
          onPlayerInput({
            playerId: 2,
            targetX: cur2.x,
            targetY: cur2.y,
            firing,
            flipToggle: true,
          });
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      const world = worldRef.current;
      if (!world || world.phase !== 'PLAYING') return;

      if (e.code === 'Space') {
        const p1Id: 1 | 2 = world.mode === 'ONLINE_2P' && localPlayerId ? localPlayerId : 1;
        const cur = targetsRef.current[p1Id];
        cur.firing = zonePointersRef.current[p1Id].length >= 2;
        onPlayerInput({ playerId: p1Id, targetX: cur.x, targetY: cur.y, firing: cur.firing });
      }
      if (e.code === 'Enter' && world.mode === 'LOCAL_2P') {
        const cur2 = targetsRef.current[2];
        cur2.firing = zonePointersRef.current[2].length >= 2;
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

  const findPointer = (pointerId: number): { playerId: 1 | 2; index: number; track: PointerTrack } | null => {
    for (const pid of [1, 2] as const) {
      const idx = zonePointersRef.current[pid].findIndex((pt) => pt.pointerId === pointerId);
      if (idx !== -1) {
        return { playerId: pid, index: idx, track: zonePointersRef.current[pid][idx] };
      }
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    arcadeAudio.unlock();
    const world = worldRef.current;
    if (!world || world.phase !== 'PLAYING') return;
    if (findPointer(e.pointerId)) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const { wx, wy } = toWorldPoint(e);

    let playerId: 1 | 2 = 1;
    if (world.mode === 'ONLINE_2P' && localPlayerId) {
      playerId = localPlayerId;
    } else if (world.mode === 'LOCAL_2P') {
      playerId =
        world.orientation === 'HORIZONTAL'
          ? wy < WORLD_HEIGHT / 2
            ? 1
            : 2
          : wx < WORLD_WIDTH / 2
          ? 1
          : 2;
    }

    const zone = zonePointersRef.current[playerId];
    const activePlayer = world.players.find((p) => p.id === playerId);
    if (zone.length === 0 && activePlayer) {
      targetsRef.current[playerId] = {
        x: activePlayer.x,
        y: activePlayer.y,
        firing: false,
      };
    }

    zone.push({
      pointerId: e.pointerId,
      lastWorldX: wx,
      lastWorldY: wy,
      downAt: performance.now(),
      movedDist: 0,
    });

    const t = targetsRef.current[playerId];
    t.firing = zone.length >= 2 || isKeyFiring(playerId, world);
    onPlayerInput({
      playerId,
      targetX: t.x,
      targetY: t.y,
      firing: t.firing,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const found = findPointer(e.pointerId);
    if (!found) return;
    const world = worldRef.current;
    if (!world || world.phase !== 'PLAYING') return;

    const { playerId, index, track } = found;
    const { wx, wy } = toWorldPoint(e);
    const dx = wx - track.lastWorldX;
    const dy = wy - track.lastWorldY;
    track.lastWorldX = wx;
    track.lastWorldY = wy;
    track.movedDist += Math.hypot(dx, dy);

    const t = targetsRef.current[playerId];

    // Only the primary (first) finger in the zone steers the ship
    if (index === 0) {
      let nextX = Math.max(PLAYER_MIN_X, Math.min(PLAYER_MAX_X, t.x + dx));
      let nextY = Math.max(PLAYER_MIN_Y, Math.min(PLAYER_MAX_Y, t.y + dy));
      const activePlayer = world.players.find((p) => p.id === playerId);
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
    }

    const zone = zonePointersRef.current[playerId];
    t.firing = zone.length >= 2 || isKeyFiring(playerId, world);

    onPlayerInput({
      playerId,
      targetX: t.x,
      targetY: t.y,
      firing: t.firing,
    });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>, cancelled = false) => {
    const found = findPointer(e.pointerId);
    if (!found) return;

    const { playerId, index, track } = found;
    const zone = zonePointersRef.current[playerId];
    zone.splice(index, 1);

    const world = worldRef.current;
    const now = performance.now();
    const { wx, wy } = toWorldPoint(e);
    let flipToggle = false;

    if (!cancelled && world?.phase === 'PLAYING') {
      const isCleanTap = now - track.downAt < 260 && track.movedDist < 20;
      if (isCleanTap) {
        const prev = lastTapRef.current[playerId];
        if (prev && now - prev.at < 340 && Math.hypot(wx - prev.x, wy - prev.y) < 60) {
          flipToggle = true;
          lastTapRef.current[playerId] = null;
        } else {
          lastTapRef.current[playerId] = { at: now, x: wx, y: wy };
        }
      }
    }

    const t = targetsRef.current[playerId];
    t.firing = zone.length >= 2 || (world ? isKeyFiring(playerId, world) : false);
    onPlayerInput({
      playerId,
      targetX: t.x,
      targetY: t.y,
      firing: t.firing,
      ...(flipToggle ? { flipToggle: true } : {}),
    });
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => handlePointerEnd(e, false)}
      onPointerCancel={(e) => handlePointerEnd(e, true)}
      className="touch-arena h-full w-auto max-w-full aspect-[6/7] rounded-2xl border border-white/10 shadow-2xl bg-[#050814]"
    />
  );
}
