import crypto from 'node:crypto';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MAX_PLAYERS_PER_ROOM = 8;

const PLAYER_COLORS = [
  0x38bdf8, // Cyan
  0xf59e0b, // Amber
  0xa855f7, // Purple
  0xec4899, // Pink
  0x10b981, // Emerald
  0xf97316, // Orange
  0x6366f1, // Indigo
  0x22d3ee, // Teal
];

interface ServerPlayer {
  id: string;
  name: string;
  colorHex: number;
  sector: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  inTerminal: boolean;
  hp: number;
  ws: WebSocket;
}

interface ServerRoom {
  code: string;
  roomName: string;
  roomNameKey: string;
  hostId: string;
  activeLevel: number;
  currentSector: number;
  mode: 'online' | 'lan';
  clearedLevels: Set<number>;
  createdAt: number;
  players: Map<string, ServerPlayer>;
}

interface ClientSocketMeta {
  playerId: string;
  roomCode: string | null;
  isAlive: boolean;
}

const rooms = new Map<string, ServerRoom>();
const socketMeta = new WeakMap<WebSocket, ClientSocketMeta>();

function sanitizeText(val: unknown, maxLen: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function getSectorForLevelId(level: number): number {
  if (level <= 6) return 1;
  if (level <= 13) return 2;
  if (level <= 20) return 3;
  if (level <= 26) return 4;
  return 5;
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function serializePlayer(p: ServerPlayer) {
  return {
    id: p.id,
    name: p.name,
    colorHex: p.colorHex,
    sector: p.sector,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    vx: p.vx,
    vy: p.vy,
    vz: p.vz,
    grounded: p.grounded,
    inTerminal: p.inTerminal,
    hp: p.hp,
  };
}

function serializeRoom(room: ServerRoom) {
  return {
    code: room.code,
    roomName: room.roomName,
    hostId: room.hostId,
    activeLevel: room.activeLevel,
    currentSector: room.currentSector,
    clearedLevels: Array.from(room.clearedLevels).sort((a, b) => a - b),
    players: Array.from(room.players.values()).map(serializePlayer),
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: ServerRoom, payload: unknown, excludePlayerId?: string) {
  const serialized = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (excludePlayerId && player.id === excludePlayerId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(serialized);
    }
  }
}

function removePlayerFromRoom(ws: WebSocket) {
  const meta = socketMeta.get(ws);
  if (!meta || !meta.roomCode) return;

  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  const removed = room.players.get(meta.playerId);
  if (!removed) return;

  room.players.delete(meta.playerId);

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostId === meta.playerId) {
    const nextHost = room.players.values().next().value;
    if (nextHost) {
      room.hostId = nextHost.id;
    }
  }

  broadcastRoom(room, {
    type: 'player_left',
    playerId: meta.playerId,
    hostId: room.hostId,
  });
}

function getLanNetworkInfo() {
  const interfaces = os.networkInterfaces();
  const lanIps: { address: string; interfaceName: string }[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (
        addr.family === 'IPv4' &&
        !addr.internal &&
        !addr.address.startsWith('169.254.')
      ) {
        lanIps.push({ address: addr.address, interfaceName: name });
      }
    }
  }

  // Prioritize typical WiFi / Mobile Hotspot private subnets first
  lanIps.sort((a, b) => {
    const score = (ip: string, iface: string) => {
      let s = 0;
      if (ip.startsWith('192.168.')) s += 30;
      else if (ip.startsWith('172.20.')) s += 28; // iOS hotspot default
      else if (ip.startsWith('10.')) s += 20;
      if (/wlan|wi-fi|wifi|ap|hotspot|en0/i.test(iface)) s += 15;
      return -s;
    };
    return score(a.address, a.interfaceName) - score(b.address, b.interfaceName);
  });

  const urls = lanIps.map((item) => `http://${item.address}:${PORT}`);
  const onlineUrl = process.env.APP_URL?.trim() || null;
  return { port: PORT, onlineUrl, lanIps, urls };
}

function findRoomByCodeOrName(rawQuery: string): ServerRoom | undefined {
  const trimmed = rawQuery.trim();
  if (!trimmed) return undefined;

  const upper = trimmed.toUpperCase();
  const byCode = rooms.get(upper);
  if (byCode) return byCode;

  const lower = trimmed.toLowerCase();
  for (const room of rooms.values()) {
    if (room.roomNameKey === lower) {
      return room;
    }
  }
  // Fallback partial match if unambiguous
  const partialMatches: ServerRoom[] = [];
  for (const room of rooms.values()) {
    if (room.roomNameKey.includes(lower)) {
      partialMatches.push(room);
    }
  }
  if (partialMatches.length === 1) {
    return partialMatches[0];
  }
  return undefined;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  // Allow public unauthenticated room-directory & health requests from APK WebViews and web clients
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    let playerCount = 0;
    for (const r of rooms.values()) playerCount += r.players.size;
    res.json({ ok: true, rooms: rooms.size, players: playerCount });
  });

  app.get('/api/network-info', (_req, res) => {
    res.json(getLanNetworkInfo());
  });

  app.get('/api/rooms', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const list = Array.from(rooms.values())
      .filter((r) => {
        if (!q) return true;
        return r.code.toLowerCase().includes(q) || r.roomNameKey.includes(q);
      })
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((room) => {
        const host = room.players.get(room.hostId);
        return {
          code: room.code,
          roomName: room.roomName,
          hostName: host?.name ?? 'Operative',
          playerCount: room.players.size,
          maxPlayers: MAX_PLAYERS_PER_ROOM,
          sector: room.currentSector,
          activeLevel: room.activeLevel,
          mode: room.mode,
          createdAt: room.createdAt,
        };
      });
    res.json({ rooms: list });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws')) {
        return next();
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    const playerId = crypto.randomUUID().slice(0, 8);
    socketMeta.set(ws, { playerId, roomCode: null, isAlive: true });

    sendJson(ws, {
      type: 'welcome',
      playerId,
    });

    ws.on('pong', () => {
      const meta = socketMeta.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString()) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'error', message: 'Format pesan tidak valid.' });
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;

      const type = msg.type;

      if (type === 'create_room') {
        removePlayerFromRoom(ws);

        const playerName = sanitizeText(msg.playerName, 20, 'Operative');
        const code = generateRoomCode();
        const customRoomName = sanitizeText(msg.roomName, 32, `Squad ${code}`);
        const normalizedKey = customRoomName.toLowerCase();

        // Check if another active room already uses this exact room name
        for (const existing of rooms.values()) {
          if (existing.roomNameKey === normalizedKey) {
            sendJson(ws, {
              type: 'error',
              message: `Nama room "${customRoomName}" sedang dipakai. Gunakan nama lain atau langsung gabung.`,
            });
            return;
          }
        }

        const initialCleared = new Set<number>();
        if (Array.isArray(msg.clearedLevels)) {
          for (const lvl of msg.clearedLevels) {
            if (typeof lvl === 'number' && Number.isInteger(lvl) && lvl >= 0 && lvl <= 33) {
              initialCleared.add(lvl);
            }
          }
        }

        const activeLevel = clampFinite(Math.floor(Number(msg.activeLevel ?? 0)), 0, 33, 0);
        const currentSector = getSectorForLevelId(activeLevel);
        const roomMode: 'online' | 'lan' = msg.mode === 'lan' ? 'lan' : 'online';

        const hostPlayer: ServerPlayer = {
          id: meta.playerId,
          name: playerName,
          colorHex: PLAYER_COLORS[0],
          sector: currentSector,
          x: 0,
          y: 0,
          z: 8.5,
          yaw: Math.PI,
          vx: 0,
          vy: 0,
          vz: 0,
          grounded: true,
          inTerminal: false,
          hp: 100,
          ws,
        };

        const room: ServerRoom = {
          code,
          roomName: customRoomName,
          roomNameKey: normalizedKey,
          hostId: meta.playerId,
          activeLevel,
          currentSector,
          mode: roomMode,
          clearedLevels: initialCleared,
          createdAt: Date.now(),
          players: new Map([[meta.playerId, hostPlayer]]),
        };

        rooms.set(code, room);
        meta.roomCode = code;

        sendJson(ws, {
          type: 'room_state',
          playerId: meta.playerId,
          room: serializeRoom(room),
        });
        return;
      }

      if (type === 'join_room') {
        const query = sanitizeText(msg.roomQuery ?? msg.code ?? msg.roomName, 32, '');
        if (!query) {
          sendJson(ws, {
            type: 'error',
            message: 'Masukkan Nama Room atau Kode Room terlebih dahulu.',
          });
          return;
        }

        const room = findRoomByCodeOrName(query);
        if (!room) {
          sendJson(ws, {
            type: 'error',
            message: `Room "${query}" tidak ditemukan di jaringan WiFi/Hotspot ini.`,
          });
          return;
        }

        if (meta.roomCode === room.code && room.players.has(meta.playerId)) {
          sendJson(ws, {
            type: 'room_state',
            playerId: meta.playerId,
            room: serializeRoom(room),
          });
          return;
        }

        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          sendJson(ws, {
            type: 'error',
            message: `Room "${room.roomName}" sudah penuh (${MAX_PLAYERS_PER_ROOM} pemain).`,
          });
          return;
        }

        removePlayerFromRoom(ws);

        const playerName = sanitizeText(msg.playerName, 20, `Operative-${meta.playerId.slice(0, 3)}`);
        const usedColors = new Set(Array.from(room.players.values()).map((p) => p.colorHex));
        const assignedColor =
          PLAYER_COLORS.find((c) => !usedColors.has(c)) ??
          PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];

        const joinedPlayer: ServerPlayer = {
          id: meta.playerId,
          name: playerName,
          colorHex: assignedColor,
          sector: room.currentSector,
          x: 0,
          y: 0,
          z: 8.5,
          yaw: Math.PI,
          vx: 0,
          vy: 0,
          vz: 0,
          grounded: true,
          inTerminal: false,
          hp: 100,
          ws,
        };

        room.players.set(meta.playerId, joinedPlayer);
        meta.roomCode = room.code;

        sendJson(ws, {
          type: 'room_state',
          playerId: meta.playerId,
          room: serializeRoom(room),
        });

        broadcastRoom(
          room,
          {
            type: 'player_joined',
            player: serializePlayer(joinedPlayer),
          },
          meta.playerId
        );
        return;
      }

      if (type === 'leave_room') {
        removePlayerFromRoom(ws);
        sendJson(ws, { type: 'left_room' });
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) {
        meta.roomCode = null;
        return;
      }
      const player = room.players.get(meta.playerId);
      if (!player) return;

      if (type === 'player_update') {
        player.sector = clampFinite(Math.floor(Number(msg.sector ?? player.sector)), 1, 5, player.sector);
        player.x = clampFinite(msg.x, -45, 45, player.x);
        player.y = clampFinite(msg.y, -5, 30, player.y);
        player.z = clampFinite(msg.z, -320, 60, player.z);
        player.yaw = clampFinite(msg.yaw, -Math.PI * 4, Math.PI * 4, player.yaw);
        player.vx = clampFinite(msg.vx, -30, 30, 0);
        player.vy = clampFinite(msg.vy, -40, 40, 0);
        player.vz = clampFinite(msg.vz, -30, 30, 0);
        player.grounded = Boolean(msg.grounded);
        player.inTerminal = Boolean(msg.inTerminal);
        player.hp = clampFinite(msg.hp, 0, 100, player.hp);

        broadcastRoom(
          room,
          {
            type: 'player_state',
            player: serializePlayer(player),
          },
          meta.playerId
        );
        return;
      }

      if (type === 'level_solved') {
        const level = Math.floor(Number(msg.level));
        if (!Number.isInteger(level) || level < 0 || level > 33) return;

        room.clearedLevels.add(level);
        if (level + 1 <= 33 && level + 1 > room.activeLevel) {
          room.activeLevel = level + 1;
          room.currentSector = getSectorForLevelId(room.activeLevel);
        }

        broadcastRoom(room, {
          type: 'level_solved',
          level,
          solvedBy: player.name,
          solvedById: player.id,
          activeLevel: room.activeLevel,
          currentSector: room.currentSector,
          clearedLevels: Array.from(room.clearedLevels).sort((a, b) => a - b),
        });
        return;
      }

      if (type === 'emp_triggered') {
        const sector = clampFinite(Math.floor(Number(msg.sector ?? player.sector)), 1, 5, player.sector);
        const x = clampFinite(msg.x, -40, 40, player.x);
        const y = clampFinite(msg.y, -5, 30, player.y);
        const z = clampFinite(msg.z, -260, 40, player.z);

        broadcastRoom(
          room,
          {
            type: 'emp_triggered',
            playerId: player.id,
            playerName: player.name,
            sector,
            x,
            y,
            z,
          },
          meta.playerId
        );
        return;
      }

      if (type === 'sector_changed') {
        const sector = clampFinite(Math.floor(Number(msg.sector ?? 1)), 1, 5, 1);
        const level = clampFinite(Math.floor(Number(msg.level ?? room.activeLevel)), 0, 33, room.activeLevel);
        player.sector = sector;
        if (room.hostId === player.id) {
          room.currentSector = sector;
          room.activeLevel = level;
        }
        broadcastRoom(
          room,
          {
            type: 'sector_changed',
            playerId: player.id,
            playerName: player.name,
            isHost: room.hostId === player.id,
            sector,
            level,
          },
          meta.playerId
        );
      }
    });

    ws.on('close', () => {
      removePlayerFromRoom(ws);
    });

    ws.on('error', () => {
      removePlayerFromRoom(ws);
    });
  });

  // Periodic heartbeat cleanup for dropped mobile hotspot/WiFi peers
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const meta = socketMeta.get(ws);
      if (!meta) continue;
      if (!meta.isAlive) {
        removePlayerFromRoom(ws);
        ws.terminate();
        continue;
      }
      meta.isAlive = false;
      ws.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  server.listen(PORT, '0.0.0.0', () => {
    const info = getLanNetworkInfo();
    console.log(`Bandit Breach 3D Server aktif di http://0.0.0.0:${PORT}`);
    if (info.urls.length > 0) {
      console.log(`Alamat WiFi / Hotspot LAN: ${info.urls.join(', ')}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Gagal memulai server:', err);
  process.exit(1);
});
