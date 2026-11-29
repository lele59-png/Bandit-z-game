export type GamePhase =
  | 'title'
  | 'playing'
  | 'terminal'
  | 'paused'
  | 'gameover'
  | 'victory';

export interface SectorConfig {
  id: number;
  name: string;
  subtitle: string;
  levelRange: [number, number];
  accentColor: number;
  fogColor: number;
  ambientHex: string;
  droneSpeed: number;
  laserSpeed: number;
}

export interface VfsNode {
  type: 'file' | 'dir';
  content?: string;
  executable?: boolean;
  owner?: string;
  group?: string;
  sizeBytes?: number;
  encoding?: 'ascii' | 'binary' | 'base64' | 'rot13' | 'hexdump' | 'compressed_chain';
  hidden?: boolean;
  children?: Record<string, VfsNode>;
}

export interface BanditLevel {
  level: number;
  sectorId: number;
  title: string;
  goalId: string;
  briefing: string;
  commandsSuggested: string[];
  hints: [string, string, string];
  password: string; // The password to reach level + 1 (or final flag on level 33)
  currentUserPassword: string;
  homeDir: string;
  vfsRoot: Record<string, VfsNode>;
  specialMode?:
    | 'normal'
    | 'ssh_key_login'
    | 'nc_port_30000'
    | 'ssl_port_30001'
    | 'nmap_ssl_31790'
    | 'bashrc_logout'
    | 'suid_bandit20'
    | 'suconnect_port'
    | 'cron_22'
    | 'cron_23'
    | 'cron_24'
    | 'pin_brute_30002'
    | 'more_vim_escape'
    | 'suid_bandit27'
    | 'git_basic'
    | 'git_history'
    | 'git_branch'
    | 'git_tag'
    | 'git_push'
    | 'uppershell'
    | 'final_core';
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  empCharge: number;
  maxEmpCharge: number;
  dashCooldown: number;
  score: number;
  currentSector: number;
  activeLevel: number;
  highestUnlockedLevel: number;
  clearedLevels: number[];
  nearbyNodeLevel: number | null;
  nearbyGateBlocked: boolean;
  statusMessage: string;
  muted: boolean;
}

export interface SaveProgress {
  highestUnlockedLevel: number;
  clearedLevels: number[];
  score: number;
  unlockedPasswords: Record<number, string>;
}

export interface RemotePlayerState {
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
}

export interface RoomSummary {
  code: string;
  roomName: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  sector: number;
  activeLevel: number;
  mode?: 'online' | 'lan';
  createdAt: number;
}

export interface RoomSnapshot {
  code: string;
  roomName: string;
  hostId: string;
  activeLevel: number;
  currentSector: number;
  clearedLevels: number[];
  players: RemotePlayerState[];
}

export interface NetworkInfo {
  port: number;
  onlineUrl: string | null;
  lanIps: { address: string; interfaceName: string }[];
  urls: string[];
}

