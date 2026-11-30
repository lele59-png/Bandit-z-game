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

export type PickupKind = 'shield' | 'emp' | 'jammer' | 'destroyer' | 'remote_hack';

export interface PowerItemInventory {
  jammer: number;
  destroyer: number;
  remoteHack: number;
}

export interface MinimapSnapshot {
  arenaHalfW: number;
  minZ: number;
  maxZ: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  camYaw: number;
  terminals: { x: number; z: number; level: number; cleared: boolean }[];
  gates: { z: number; halfWidth: number; open: boolean }[];
  drones: { x: number; z: number; stunned: boolean }[];
  lasers: { z: number; halfSpanX: number; disabled: boolean }[];
  pickups: { x: number; z: number; kind: PickupKind }[];
  teammates: { x: number; z: number; name: string; colorHex: number }[];
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  empCharge: number;
  maxEmpCharge: number;
  dashCooldown: number;
  attackCooldown: number;
  score: number;
  currentSector: number;
  activeLevel: number;
  highestUnlockedLevel: number;
  clearedLevels: number[];
  nearbyNodeLevel: number | null;
  nearbyGateBlocked: boolean;
  statusMessage: string;
  muted: boolean;
  jammerTimeLeft?: number;
  items?: PowerItemInventory;
  fps?: number;
  minimap?: MinimapSnapshot;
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

export type MovementControlMode = 'dpad' | 'joystick';
export type CameraMode = 'third_person' | 'first_person';

export type HudButtonId =
  | 'KeyW'
  | 'KeyA'
  | 'KeyS'
  | 'KeyD'
  | 'joystick'
  | 'emp'
  | 'hack'
  | 'dash'
  | 'jump'
  | 'attack';

export interface HudButtonLayout {
  xPct: number;
  yPct: number;
  scale?: number;
}

export interface ControlSettings {
  movementMode: MovementControlMode;
  cameraMode: CameraMode;
  buttonScale: number;
  lookSensitivity: number;
  gyroEnabled: boolean;
  gyroSensitivity: number;
  gyroInvertY: boolean;
  buttonLayout?: Partial<Record<HudButtonId, HudButtonLayout>>;
}

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  movementMode: 'dpad',
  cameraMode: 'third_person',
  buttonScale: 1.0,
  lookSensitivity: 1.0,
  gyroEnabled: false,
  gyroSensitivity: 1.0,
  gyroInvertY: false,
  buttonLayout: {},
};

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'custom';
export type FpsLimitOption = 30 | 45 | 60 | 0; // 0 = Unlimited / Native
export type ShadowQuality = 'off' | 'low' | 'high';
export type ViewDistanceOption = 'near' | 'medium' | 'far';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  targetFps: FpsLimitOption;
  resolutionScale: number; // 0.5 to 1.5
  shadows: ShadowQuality;
  bloom: boolean;
  particles: boolean;
  viewDistance: ViewDistanceOption;
  showFps: boolean;
}

export const GRAPHICS_PRESETS: Record<
  Exclude<GraphicsPreset, 'custom'>,
  Omit<GraphicsSettings, 'targetFps' | 'showFps'>
> = {
  low: {
    preset: 'low',
    resolutionScale: 0.7,
    shadows: 'off',
    bloom: false,
    particles: false,
    viewDistance: 'near',
  },
  medium: {
    preset: 'medium',
    resolutionScale: 1.0,
    shadows: 'low',
    bloom: false,
    particles: true,
    viewDistance: 'medium',
  },
  high: {
    preset: 'high',
    resolutionScale: 1.5,
    shadows: 'high',
    bloom: true,
    particles: true,
    viewDistance: 'far',
  },
};

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  ...GRAPHICS_PRESETS.medium,
  targetFps: 60,
  showFps: true,
};

