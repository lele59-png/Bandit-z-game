import { NetworkInfo, RemotePlayerState, RoomSnapshot, RoomSummary } from './types';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

const SERVER_URL_STORAGE_KEY = 'bandit_server_url_v1';
const FALLBACK_PUBLIC_ONLINE_URL =
  'https://ais-pre-43ueodyczpwkkt6xmxw6lf-1014622549873.asia-southeast1.run.app';

export function getDefaultOnlineServerUrl(): string {
  const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_SERVER_URL;
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined') {
    const { protocol, hostname, port, origin } = window.location;
    const isNativeShell =
      protocol === 'capacitor:' ||
      protocol === 'ionic:' ||
      protocol === 'file:' ||
      (hostname === 'localhost' && port !== '3000');

    if (!isNativeShell && (protocol === 'http:' || protocol === 'https:')) {
      return origin.replace(/\/+$/, '');
    }
  }
  return FALLBACK_PUBLIC_ONLINE_URL;
}

export function normalizeServerUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export interface MultiplayerEvents {
  onStatusChange?: (status: ConnectionStatus) => void;
  onRoomChange?: (room: RoomSnapshot | null, myPlayerId: string | null) => void;
  onRemotePlayerState?: (players: RemotePlayerState[], myPlayerId: string | null) => void;
  onError?: (message: string) => void;
  onRemoteLevelSolved?: (payload: {
    level: number;
    solvedBy: string;
    solvedById: string;
    clearedLevels: number[];
    activeLevel: number;
  }) => void;
  onRemoteEmp?: (payload: {
    playerId: string;
    playerName: string;
    sector: number;
    x: number;
    y: number;
    z: number;
  }) => void;
  onRemoteSectorChanged?: (payload: {
    playerId: string;
    playerName: string;
    isHost: boolean;
    sector: number;
    level: number;
  }) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = 'disconnected';
  private myPlayerId: string | null = null;
  private room: RoomSnapshot | null = null;
  private lastEmitTime = 0;
  private events: MultiplayerEvents = {};
  private pendingAction: (() => void) | null = null;
  private intentionalDisconnect = false;
  private reconnectTimer: number | null = null;
  private serverUrl: string;

  constructor() {
    let initial = getDefaultOnlineServerUrl();
    try {
      const saved = localStorage.getItem(SERVER_URL_STORAGE_KEY);
      if (saved) {
        const normalized = normalizeServerUrl(saved);
        if (normalized) initial = normalized;
      }
    } catch {
      // Ignore storage access errors
    }
    this.serverUrl = initial;
  }

  public setEvents(events: MultiplayerEvents) {
    this.events = events;
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public getMyPlayerId(): string | null {
    return this.myPlayerId;
  }

  public getRoom(): RoomSnapshot | null {
    return this.room;
  }

  public getServerUrl(): string {
    return this.serverUrl;
  }

  public isUsingOnlineDefault(): boolean {
    return this.serverUrl === getDefaultOnlineServerUrl();
  }

  public setServerUrl(rawUrl: string): boolean {
    const normalized = normalizeServerUrl(rawUrl);
    if (!normalized) return false;

    if (normalized !== this.serverUrl) {
      this.leaveRoom();
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
      this.serverUrl = normalized;
      try {
        localStorage.setItem(SERVER_URL_STORAGE_KEY, normalized);
      } catch {
        // Ignore
      }
    }
    return true;
  }

  public resetToOnlineServer() {
    const def = getDefaultOnlineServerUrl();
    try {
      localStorage.removeItem(SERVER_URL_STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (this.serverUrl !== def) {
      this.leaveRoom();
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
      this.serverUrl = def;
    }
  }

  private getWebSocketUrl(): string {
    const parsed = new URL(this.serverUrl);
    const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProto}//${parsed.host}/ws`;
  }

  private setStatus(status: ConnectionStatus) {
    this.status = status;
    this.events.onStatusChange?.(status);
  }

  private notifyRoom() {
    if (!this.room) {
      this.events.onRoomChange?.(null, this.myPlayerId);
      return;
    }
    this.events.onRoomChange?.(
      {
        ...this.room,
        players: [...this.room.players],
        clearedLevels: [...this.room.clearedLevels],
      },
      this.myPlayerId
    );
  }

  private ensureSocket(onReady?: () => void) {
    if (onReady) {
      this.pendingAction = onReady;
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (this.pendingAction) {
        const fn = this.pendingAction;
        this.pendingAction = null;
        fn();
      }
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    this.intentionalDisconnect = false;
    this.setStatus('connecting');

    const url = this.getWebSocketUrl();
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.setStatus('connected');
      if (this.pendingAction) {
        const fn = this.pendingAction;
        this.pendingAction = null;
        fn();
      }
    };

    ws.onmessage = (evt) => {
      if (this.ws !== ws) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(evt.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      this.handleMessage(msg);
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.setStatus('disconnected');

      const savedRoomCode = this.room?.code;
      const savedPlayerName =
        this.room?.players.find((p) => p.id === this.myPlayerId)?.name ?? 'Operative';

      if (!this.intentionalDisconnect && savedRoomCode) {
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.joinRoom(savedRoomCode, savedPlayerName);
        }, 2000);
      }
    };

    ws.onerror = () => {
      this.events.onError?.(
        'Gagal terhubung ke server multiplayer. Pastikan koneksi Internet atau alamat WiFi/Hotspot aktif.'
      );
    };
  }

  private handleMessage(msg: Record<string, unknown>) {
    const type = msg.type;

    if (type === 'welcome' && typeof msg.playerId === 'string') {
      this.myPlayerId = msg.playerId;
      return;
    }

    if (type === 'error' && typeof msg.message === 'string') {
      this.events.onError?.(msg.message);
      return;
    }

    if (type === 'room_state' && msg.room) {
      if (typeof msg.playerId === 'string') {
        this.myPlayerId = msg.playerId;
      }
      this.room = msg.room as RoomSnapshot;
      this.notifyRoom();
      return;
    }

    if (type === 'left_room') {
      this.room = null;
      this.notifyRoom();
      return;
    }

    if (!this.room) return;

    if (type === 'player_joined' && msg.player) {
      const joined = msg.player as RemotePlayerState;
      const idx = this.room.players.findIndex((p) => p.id === joined.id);
      if (idx >= 0) {
        this.room.players[idx] = joined;
      } else {
        this.room.players.push(joined);
      }
      this.notifyRoom();
      return;
    }

    if (type === 'player_left' && typeof msg.playerId === 'string') {
      this.room.players = this.room.players.filter((p) => p.id !== msg.playerId);
      if (typeof msg.hostId === 'string') {
        this.room.hostId = msg.hostId;
      }
      this.notifyRoom();
      return;
    }

    if (type === 'player_state' && msg.player) {
      const updated = msg.player as RemotePlayerState;
      const idx = this.room.players.findIndex((p) => p.id === updated.id);
      if (idx >= 0) {
        this.room.players[idx] = updated;
      } else {
        this.room.players.push(updated);
      }
      this.events.onRemotePlayerState?.(this.room.players, this.myPlayerId);
      return;
    }

    if (type === 'level_solved' && typeof msg.level === 'number') {
      const cleared = Array.isArray(msg.clearedLevels)
        ? (msg.clearedLevels as number[])
        : this.room.clearedLevels;
      this.room.clearedLevels = cleared;
      if (typeof msg.activeLevel === 'number') {
        this.room.activeLevel = msg.activeLevel;
      }
      if (typeof msg.currentSector === 'number') {
        this.room.currentSector = msg.currentSector;
      }
      this.notifyRoom();
      this.events.onRemoteLevelSolved?.({
        level: msg.level,
        solvedBy: String(msg.solvedBy ?? 'Squad'),
        solvedById: String(msg.solvedById ?? ''),
        clearedLevels: cleared,
        activeLevel: this.room.activeLevel,
      });
      return;
    }

    if (type === 'emp_triggered' && typeof msg.playerId === 'string') {
      this.events.onRemoteEmp?.({
        playerId: msg.playerId,
        playerName: String(msg.playerName ?? 'Squad'),
        sector: Number(msg.sector ?? 1),
        x: Number(msg.x ?? 0),
        y: Number(msg.y ?? 0),
        z: Number(msg.z ?? 0),
      });
      return;
    }

    if (type === 'sector_changed' && typeof msg.playerId === 'string') {
      const target = this.room.players.find((p) => p.id === msg.playerId);
      if (target) {
        target.sector = Number(msg.sector ?? target.sector);
      }
      if (msg.isHost) {
        this.room.currentSector = Number(msg.sector ?? this.room.currentSector);
        this.room.activeLevel = Number(msg.level ?? this.room.activeLevel);
      }
      this.notifyRoom();
      this.events.onRemoteSectorChanged?.({
        playerId: msg.playerId,
        playerName: String(msg.playerName ?? 'Squad'),
        isHost: Boolean(msg.isHost),
        sector: Number(msg.sector ?? 1),
        level: Number(msg.level ?? 0),
      });
    }
  }

  private send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public createRoom(
    playerName: string,
    roomName: string,
    progress: { clearedLevels: number[]; activeLevel: number; currentSector: number },
    mode: 'online' | 'lan' = 'online'
  ) {
    this.ensureSocket(() => {
      this.send({
        type: 'create_room',
        playerName,
        roomName,
        mode,
        clearedLevels: progress.clearedLevels,
        activeLevel: progress.activeLevel,
        currentSector: progress.currentSector,
      });
    });
  }

  public joinRoom(roomQuery: string, playerName: string) {
    this.ensureSocket(() => {
      this.send({
        type: 'join_room',
        roomQuery,
        playerName,
      });
    });
  }

  public leaveRoom() {
    this.intentionalDisconnect = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.send({ type: 'leave_room' });
    this.room = null;
    this.notifyRoom();
  }

  public sendPlayerState(state: {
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
  }) {
    if (!this.room || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastEmitTime < 50) return;
    this.lastEmitTime = now;
    this.send({
      type: 'player_update',
      ...state,
    });
  }

  public sendLevelSolved(level: number) {
    if (!this.room) return;
    this.send({ type: 'level_solved', level });
  }

  public sendEmpTriggered(sector: number, x: number, y: number, z: number) {
    if (!this.room) return;
    this.send({ type: 'emp_triggered', sector, x, y, z });
  }

  public sendSectorChanged(sector: number, level: number) {
    if (!this.room) return;
    this.send({ type: 'sector_changed', sector, level });
  }

  public async fetchNetworkInfo(): Promise<NetworkInfo> {
    const res = await fetch(`${this.serverUrl}/api/network-info`);
    if (!res.ok) throw new Error('Gagal membaca info jaringan');
    return (await res.json()) as NetworkInfo;
  }

  public async fetchRooms(query = ''): Promise<RoomSummary[]> {
    const url = query
      ? `${this.serverUrl}/api/rooms?q=${encodeURIComponent(query)}`
      : `${this.serverUrl}/api/rooms`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Gagal membaca daftar room');
    const data = (await res.json()) as { rooms: RoomSummary[] };
    return data.rooms ?? [];
  }

  public dispose() {
    this.intentionalDisconnect = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const multiplayer = new MultiplayerClient();
