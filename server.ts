import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import {
  acknowledgeMathExplanation,
  applyPlayerInput,
  createNewWorld,
  skipMathChallenge,
  stepWorld,
  submitMathChoice,
} from './src/shared/simulation';
import type {
  ClientWsMessage,
  RoomMemberInfo,
  ServerWsMessage,
  WorldSnapshot,
} from './src/shared/types';

interface RoomMember {
  ws: WebSocket;
  playerId: 1 | 2;
  name: string;
  ready: boolean;
}

interface GameRoom {
  code: string;
  members: RoomMember[];
  started: boolean;
  world: WorldSnapshot | null;
  interval: ReturnType<typeof setInterval> | null;
  lastStepAt: number;
}

const rooms = new Map<string, GameRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function sendJson(ws: WebSocket, msg: ServerWsMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(room: GameRoom) {
  const membersInfo: RoomMemberInfo[] = room.members.map((m) => ({
    playerId: m.playerId,
    name: m.name,
    ready: m.ready,
  }));
  for (const m of room.members) {
    sendJson(m.ws, {
      type: 'room:state',
      code: room.code,
      playerId: m.playerId,
      members: membersInfo,
      started: room.started,
    });
  }
}

function broadcastWorld(room: GameRoom) {
  if (!room.world) return;
  const payload = JSON.stringify({
    type: 'world:snapshot',
    snapshot: room.world,
  } satisfies ServerWsMessage);

  for (const m of room.members) {
    if (m.ws.readyState === WebSocket.OPEN) {
      m.ws.send(payload);
    }
  }
}

function stopRoomLoop(room: GameRoom) {
  if (room.interval) {
    clearInterval(room.interval);
    room.interval = null;
  }
}

function startRoomSimulation(room: GameRoom) {
  stopRoomLoop(room);
  const p1 = room.members.find((m) => m.playerId === 1)?.name || 'Pilot 1';
  const p2 = room.members.find((m) => m.playerId === 2)?.name || 'Pilot 2';
  room.started = true;
  room.world = createNewWorld('ONLINE_2P', [p1, p2]);
  room.lastStepAt = Date.now();
  broadcastRoomState(room);
  broadcastWorld(room);

  room.interval = setInterval(() => {
    if (!room.world) return;
    const now = Date.now();
    const dt = Math.min(0.05, (now - room.lastStepAt) / 1000);
    room.lastStepAt = now;
    stepWorld(room.world, dt);
    broadcastWorld(room);
  }, 33); // ~30Hz authoritative broadcast
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, multiplayer: true, activeRooms: rooms.size });
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoom: GameRoom | null = null;
    let currentPlayerId: 1 | 2 | null = null;

    ws.on('message', (raw) => {
      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientWsMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:create') {
        const code = generateRoomCode();
        const name = (msg.name || 'Pilot 1').trim().slice(0, 16) || 'Pilot 1';
        const room: GameRoom = {
          code,
          members: [{ ws, playerId: 1, name, ready: true }],
          started: false,
          world: null,
          interval: null,
          lastStepAt: Date.now(),
        };
        rooms.set(code, room);
        currentRoom = room;
        currentPlayerId = 1;
        broadcastRoomState(room);
        return;
      }

      if (msg.type === 'room:join') {
        const code = (msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.members.length >= 2) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" is already full.` });
          return;
        }
        const playerId: 1 | 2 = room.members.some((m) => m.playerId === 1) ? 2 : 1;
        const name = (msg.name || `Pilot ${playerId}`).trim().slice(0, 16) || `Pilot ${playerId}`;
        room.members.push({ ws, playerId, name, ready: true });
        currentRoom = room;
        currentPlayerId = playerId;
        broadcastRoomState(room);
        if (room.started && room.world) {
          sendJson(ws, { type: 'world:snapshot', snapshot: room.world });
        }
        return;
      }

      if (!currentRoom || !currentPlayerId) return;

      if (msg.type === 'room:ready') {
        const member = currentRoom.members.find((m) => m.playerId === currentPlayerId);
        if (member) {
          member.ready = msg.ready;
          broadcastRoomState(currentRoom);
        }
        return;
      }

      if (msg.type === 'room:start') {
        if (currentPlayerId === 1 && currentRoom.members.length >= 1) {
          startRoomSimulation(currentRoom);
        }
        return;
      }

      if (!currentRoom.world) return;

      if (msg.type === 'player:input') {
        applyPlayerInput(currentRoom.world, {
          ...msg.input,
          playerId: currentPlayerId,
        });
      } else if (msg.type === 'math:answer') {
        submitMathChoice(currentRoom.world, msg.choice);
        broadcastWorld(currentRoom);
      } else if (msg.type === 'math:skip') {
        skipMathChallenge(currentRoom.world);
        broadcastWorld(currentRoom);
      } else if (msg.type === 'math:acknowledge') {
        acknowledgeMathExplanation(currentRoom.world);
        broadcastWorld(currentRoom);
      } else if (msg.type === 'game:pause') {
        if (msg.paused && currentRoom.world.phase === 'PLAYING') {
          currentRoom.world.phase = 'PAUSED';
        } else if (!msg.paused && currentRoom.world.phase === 'PAUSED') {
          currentRoom.world.phase = 'PLAYING';
          currentRoom.lastStepAt = Date.now();
        }
        broadcastWorld(currentRoom);
      } else if (msg.type === 'game:restart') {
        startRoomSimulation(currentRoom);
      }
    });

    ws.on('close', () => {
      if (!currentRoom) return;
      currentRoom.members = currentRoom.members.filter((m) => m.ws !== ws);
      if (currentRoom.members.length === 0) {
        stopRoomLoop(currentRoom);
        rooms.delete(currentRoom.code);
      } else {
        broadcastRoomState(currentRoom);
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const viteReady = import('vite').then(({ createServer: createViteServer }) =>
      createViteServer({
        server: { middlewareMode: true, hmr: false, watch: null },
        appType: 'spa',
      }),
    );

    app.use(async (req, res, next) => {
      try {
        const vite = await viteReady;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Starpede Math Blaster running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = () => {
    for (const room of rooms.values()) {
      stopRoomLoop(room);
    }
    wss.close();
    server.closeAllConnections?.();
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
