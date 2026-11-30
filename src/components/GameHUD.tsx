import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bomb,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  EyeOff,
  Gamepad2,
  Laptop,
  Maximize2,
  Minimize2,
  Move,
  Pause,
  Radio,
  Settings,
  Shield,
  Swords,
  Terminal,
  Video,
  Volume2,
  VolumeX,
  Wifi,
  Wind,
  Zap,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import banditZIcon from '../assets/images/bandit_z_icon_1795989854924.jpg';
import { SECTORS, getLevelData } from '../game/banditLevels';
import { resolveHudButtonLayout } from '../game/hudLayout';
import {
  ControlSettings,
  GraphicsSettings,
  HudSnapshot,
  RoomSnapshot,
} from '../game/types';
import { TopCenterMinimap } from './TopCenterMinimap';

type MoveKey = 'KeyW' | 'KeyA' | 'KeyS' | 'KeyD';

interface GameHUDProps {
  hud: HudSnapshot;
  multiplayerRoom: RoomSnapshot | null;
  controlSettings: ControlSettings;
  graphicsSettings: GraphicsSettings;
  isPortrait: boolean;
  isFullscreen: boolean;
  onOpenTerminal: (level: number) => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onOpenLayoutEditor: () => void;
  onRecenterGyro: () => void;
  onToggleCameraMode: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onPause: () => void;
  onBackToMenu: () => void;
  onSelectSector: (sectorId: number) => void;
  onMoveKey: (code: MoveKey, pressed: boolean) => void;
  onAnalogMove: (x: number, z: number) => void;
  onJump: () => void;
  onDash: () => void;
  onEmp: () => void;
  onInteract: () => void;
  onAttack: () => void;
  onUseJammer: () => void;
  onUseDestroyer: () => void;
  onUseRemoteHack: () => void;
}

interface VirtualJoystickProps {
  xPct: number;
  yPct: number;
  sizePx: number;
  isPortrait: boolean;
  onAnalogMove: (x: number, z: number) => void;
}

const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  xPct,
  yPct,
  sizePx,
  isPortrait,
  onAnalogMove,
}) => {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  useEffect(() => {
    return () => {
      onAnalogMove(0, 0);
    };
  }, [onAnalogMove]);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dx = isPortrait ? rawDy : rawDx;
    const dy = isPortrait ? -rawDx : rawDy;

    const maxR = Math.max(18, sizePx * 0.34);
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0.001 ? (dx / dist) * clamped : 0;
    const ny = dist > 0.001 ? (dy / dist) * clamped : 0;

    setKnob({ x: nx, y: ny });
    const normX = nx / maxR;
    const normZ = ny / maxR;
    if (Math.hypot(normX, normZ) < 0.08) {
      onAnalogMove(0, 0);
    } else {
      onAnalogMove(normX, normZ);
    }
  };

  const resetStick = () => {
    activePointerId.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onAnalogMove(0, 0);
  };

  const knobSize = Math.max(26, Math.round(sizePx * 0.42));

  return (
    <div
      ref={padRef}
      role="slider"
      aria-label="Joystick Gerak 360 Derajat"
      aria-valuetext="Analog"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        activePointerId.current = e.pointerId;
        setActive(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.preventDefault();
        updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (activePointerId.current !== e.pointerId) return;
        e.preventDefault();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (activePointerId.current === e.pointerId) resetStick();
      }}
      onLostPointerCapture={() => {
        if (activePointerId.current !== null) resetStick();
      }}
      style={{
        left: `${xPct}%`,
        top: `${yPct}%`,
        width: sizePx,
        height: sizePx,
        transform: 'translate(-50%, -50%)',
      }}
      className={`pointer-events-auto absolute rounded-full border-2 shadow-xl touch-none select-none flex items-center justify-center transition-colors ${
        active
          ? 'border-emerald-400 bg-[#07151c]/88'
          : 'border-slate-600/80 bg-[#080d14]/82'
      }`}
    >
      {/* Subtle inner ring & crosshairs */}
      <div className="pointer-events-none absolute inset-3 rounded-full border border-slate-700/60" />
      <div className="pointer-events-none absolute w-[65%] h-px bg-slate-700/45" />
      <div className="pointer-events-none absolute h-[65%] w-px bg-slate-700/45" />

      {/* Thumbstick Puck */}
      <div
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate(${knob.x}px, ${knob.y}px)`,
        }}
        className={`pointer-events-none rounded-full border-2 shadow-lg flex items-center justify-center ${
          active
            ? 'border-emerald-300 bg-emerald-500/90 text-slate-950'
            : 'border-cyan-400/80 bg-slate-800/95 text-emerald-300'
        }`}
      >
        <div className="w-2.5 h-2.5 rounded-full bg-current opacity-85" />
      </div>
    </div>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  multiplayerRoom,
  controlSettings,
  graphicsSettings,
  isPortrait,
  isFullscreen,
  onOpenTerminal,
  onOpenMultiplayer,
  onOpenSettings,
  onOpenLayoutEditor,
  onRecenterGyro,
  onToggleCameraMode,
  onToggleMute,
  onToggleFullscreen,
  onPause,
  onBackToMenu,
  onSelectSector,
  onMoveKey,
  onAnalogMove,
  onJump,
  onDash,
  onEmp,
  onInteract,
  onAttack,
  onUseJammer,
  onUseDestroyer,
  onUseRemoteHack,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const hudRootRef = useRef<HTMLDivElement>(null);
  const [hudSize, setHudSize] = useState({ w: 800, h: 420 });

  useEffect(() => {
    const updateSize = () => {
      const el = hudRootRef.current;
      if (!el) return;
      setHudSize({
        w: el.clientWidth || 800,
        h: el.clientHeight || 420,
      });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const clearAllMove = () => {
      onMoveKey('KeyW', false);
      onMoveKey('KeyA', false);
      onMoveKey('KeyS', false);
      onMoveKey('KeyD', false);
      onAnalogMove(0, 0);
    };
    clearAllMove();
    return clearAllMove;
  }, [showControls, controlSettings.movementMode, onMoveKey, onAnalogMove]);

  const currentLvlData = getLevelData(hud.activeLevel);
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / hud.maxHp) * 100)));
  const empPct = Math.max(
    0,
    Math.min(100, Math.round((hud.empCharge / hud.maxEmpCharge) * 100))
  );

  const makeHoldHandlers = (code: MoveKey) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onMoveKey(code, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onMoveKey(code, false);
    },
    onPointerCancel: () => onMoveKey(code, false),
    onLostPointerCapture: () => onMoveKey(code, false),
  });

  const dpadBaseClass =
    'pointer-events-auto absolute rounded-2xl border border-slate-600/80 bg-[#080d14]/88 hover:bg-slate-800/95 active:bg-emerald-600 active:text-slate-950 active:border-emerald-400 text-slate-100 flex items-center justify-center shadow-lg touch-none select-none cursor-pointer transition-colors';

  const layoutW = resolveHudButtonLayout('KeyW', controlSettings, hudSize.w, hudSize.h);
  const layoutA = resolveHudButtonLayout('KeyA', controlSettings, hudSize.w, hudSize.h);
  const layoutS = resolveHudButtonLayout('KeyS', controlSettings, hudSize.w, hudSize.h);
  const layoutD = resolveHudButtonLayout('KeyD', controlSettings, hudSize.w, hudSize.h);
  const layoutJoystick = resolveHudButtonLayout('joystick', controlSettings, hudSize.w, hudSize.h);
  const layoutAttack = resolveHudButtonLayout('attack', controlSettings, hudSize.w, hudSize.h);
  const layoutEmp = resolveHudButtonLayout('emp', controlSettings, hudSize.w, hudSize.h);
  const layoutHack = resolveHudButtonLayout('hack', controlSettings, hudSize.w, hudSize.h);
  const layoutDash = resolveHudButtonLayout('dash', controlSettings, hudSize.w, hudSize.h);
  const layoutJump = resolveHudButtonLayout('jump', controlSettings, hudSize.w, hudSize.h);

  return (
    <div
      ref={hudRootRef}
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4 overflow-hidden"
    >
      {/* First-Person Center Crosshair Reticle */}
      {controlSettings.cameraMode === 'first_person' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
        >
          <div className="relative w-6 h-6 flex items-center justify-center">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/90 shadow-[0_0_6px_rgba(16,185,129,0.9)]" />
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-px bg-cyan-300/80" />
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1.5 h-px bg-cyan-300/80" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 h-1.5 w-px bg-cyan-300/80" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-1.5 w-px bg-cyan-300/80" />
          </div>
        </div>
      )}

      {/* Top Perimeter Clusters: Left Status + Top-Center Minimap + Right Actions */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Operative Status + Progress */}
        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#080d14]/90 px-3 py-2 shadow-lg space-y-1.5 w-[178px] sm:w-[215px] shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <img
                src={banditZIcon}
                alt="Bandit Z"
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded border border-rose-500/70 bg-[#05080d] object-cover shrink-0"
              />
              <div className="font-mono text-xs font-bold tracking-wider text-emerald-400">
                BANDIT {String(hud.activeLevel).padStart(2, '0')} / 33
              </div>
            </div>
            <div className="font-mono text-xs text-slate-300 tabular-nums">
              SKOR: <span className="text-amber-300 font-bold">{hud.score}</span>
            </div>
          </div>

          {/* Integrity Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-400" /> INTEGRITAS
              </span>
              <span className="tabular-nums">{hpPct}%</span>
            </div>
            <div className="h-2 w-full rounded bg-slate-800 overflow-hidden">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: hpPct > 35 ? '#10b981' : '#f43f5e',
                }}
              />
            </div>
          </div>

          {/* EMP Energy Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3 h-3 text-cyan-400" /> PULSA EMP [F]
              </span>
              <span className="tabular-nums">{empPct}%</span>
            </div>
            <div className="h-1.5 w-full rounded bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-150"
                style={{ width: `${empPct}%` }}
              />
            </div>
          </div>

          {graphicsSettings.showFps && (
            <div className="flex items-center justify-between border-t border-slate-800 pt-1.5 font-mono text-[10px]">
              <span className="text-slate-400">
                GRAFIK:{' '}
                <strong className="text-slate-200 uppercase">
                  {graphicsSettings.preset === 'low'
                    ? 'Ringan'
                    : graphicsSettings.preset === 'medium'
                    ? 'Seimbang'
                    : graphicsSettings.preset === 'high'
                    ? 'Tinggi'
                    : 'Kustom'}
                </strong>
              </span>
              <span
                className={`font-bold tabular-nums ${
                  (hud.fps ?? 0) >= 48
                    ? 'text-emerald-400'
                    : (hud.fps ?? 0) >= 26
                    ? 'text-amber-300'
                    : 'text-rose-400'
                }`}
              >
                {hud.fps && hud.fps > 0 ? `${hud.fps} FPS` : '-- FPS'}
              </span>
            </div>
          )}

          {multiplayerRoom && (
            <div className="flex items-center justify-between border-t border-slate-800 pt-1.5 font-mono text-[10px] text-cyan-300">
              <span className="truncate max-w-[140px]">ROOM: {multiplayerRoom.roomName}</span>
              <span className="tabular-nums text-emerald-300">
                {multiplayerRoom.players.length} SQUAD
              </span>
            </div>
          )}
        </div>

        {/* Top-Center: Tactical Minimap */}
        <div className="flex justify-center shrink-0">
          <TopCenterMinimap minimap={hud.minimap} activeLevel={hud.activeLevel} />
        </div>

        {/* Top-Right: Compact Controls + Kembali */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
          <button
            onClick={onBackToMenu}
            aria-label="Kembali ke Menu Utama"
            title="Kembali ke Menu Utama"
            className="inline-flex items-center gap-1 rounded-lg border border-rose-700/70 bg-rose-950/85 hover:bg-rose-900 px-2.5 py-2 text-xs font-mono font-bold text-rose-200 shadow-lg cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden md:inline">KEMBALI</span>
          </button>
          <button
            onClick={onOpenMultiplayer}
            title="Multiplayer WiFi / Hotspot / Nama Room"
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-mono font-bold shadow-lg cursor-pointer transition-colors ${
              multiplayerRoom
                ? 'border-cyan-500/70 bg-cyan-950/90 hover:bg-cyan-900 text-cyan-200'
                : 'border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 text-slate-200'
            }`}
          >
            <Wifi className="w-4 h-4 text-cyan-400" />
            <span className="hidden sm:inline">
              {multiplayerRoom ? `SQUAD (${multiplayerRoom.players.length})` : 'ONLINE / WIFI'}
            </span>
          </button>

          {hud.nearbyNodeLevel !== null && (
            <button
              onClick={() => onOpenTerminal(hud.nearbyNodeLevel!)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/80 bg-[#071812]/95 hover:bg-emerald-900/80 px-3 py-2 text-xs font-mono font-bold text-emerald-300 shadow-lg cursor-pointer transition-colors"
            >
              <Laptop className="w-4 h-4" />
              <span className="hidden sm:inline">LAPTOP [TAB]</span>
            </button>
          )}

          {controlSettings.gyroEnabled && (
            <button
              onClick={onRecenterGyro}
              aria-label="Kalibrasi Arah Gyro"
              title="Kalibrasi Arah Kamera Gyro"
              className="rounded-lg border border-amber-500/70 bg-amber-950/85 hover:bg-amber-900 p-2 text-amber-200 shadow-lg cursor-pointer transition-colors"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onToggleCameraMode}
            aria-label={
              controlSettings.cameraMode === 'first_person'
                ? 'Ganti ke Kamera Luar (TPS)'
                : 'Ganti ke Kamera Mata Player (FPS)'
            }
            title={
              controlSettings.cameraMode === 'first_person'
                ? 'Kamera: Mata Player (FPS) [V]'
                : 'Kamera: Kamera Luar (TPS) [V]'
            }
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-mono font-bold shadow-lg cursor-pointer transition-colors ${
              controlSettings.cameraMode === 'first_person'
                ? 'border-emerald-400/80 bg-emerald-950/90 hover:bg-emerald-900 text-emerald-200'
                : 'border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 text-slate-200'
            }`}
          >
            {controlSettings.cameraMode === 'first_person' ? (
              <Eye className="w-4 h-4 text-emerald-300" />
            ) : (
              <Video className="w-4 h-4 text-cyan-300" />
            )}
            <span className="hidden lg:inline">
              {controlSettings.cameraMode === 'first_person' ? 'FPS' : 'TPS'}
            </span>
          </button>

          <button
            onClick={onOpenLayoutEditor}
            aria-label="Atur Kedudukan Tombol"
            title="Atur Kedudukan & Besar Setiap Tombol"
            className="rounded-lg border border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 p-2 text-emerald-300 shadow-lg cursor-pointer transition-colors"
          >
            <Move className="w-4 h-4" />
          </button>

          <button
            onClick={onOpenSettings}
            aria-label="Pengaturan FPS, Grafik & Kontrol"
            title="Pengaturan FPS, Grafik, Besar Tombol & Gyro"
            className="rounded-lg border border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 p-2 text-slate-200 shadow-lg cursor-pointer transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            onClick={() => setShowControls((v) => !v)}
            aria-label="Tampilkan atau sembunyikan tombol gerak"
            title="Tombol Gerak On-Screen"
            className={`rounded-lg border p-2 shadow-lg cursor-pointer transition-colors ${
              showControls
                ? 'border-cyan-500/70 bg-cyan-950/80 text-cyan-300'
                : 'border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Aktifkan Audio' : 'Bisukan Audio'}
            className="rounded-lg border border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 p-2 text-slate-200 shadow-lg cursor-pointer transition-colors"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Keluar Fullscreen' : 'Masuk Fullscreen'}
            title={isFullscreen ? 'Keluar Fullscreen' : 'Mode Fullscreen'}
            className={`rounded-lg border p-2 shadow-lg cursor-pointer transition-colors ${
              isFullscreen
                ? 'border-emerald-500/70 bg-emerald-950/85 text-emerald-300'
                : 'border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 text-slate-200'
            }`}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            onClick={onPause}
            aria-label="Jeda"
            className="rounded-lg border border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 p-2 text-slate-200 shadow-lg cursor-pointer transition-colors"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom-Center: Contextual Prompt + Collapsible Sector Dock */}
      <div className="flex items-end justify-center pointer-events-none">
        <div className="flex flex-col items-center gap-1.5 max-w-full">
          {(hud.jammerTimeLeft ?? 0) > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/75 bg-purple-950/90 px-3 py-1 text-[11px] font-mono font-bold text-purple-200 shadow-lg">
              <EyeOff className="w-3.5 h-3.5 text-purple-300" />
              <span>
                JAMMER AKTIF {(hud.jammerTimeLeft ?? 0).toFixed(1)}s · DRONE TIDAK MENDETEKSI
              </span>
            </div>
          )}

          {(hud.nearbyNodeLevel !== null || hud.statusMessage) && (
            <div className="rounded-lg border border-emerald-500/60 bg-[#07120e]/95 px-3.5 py-1.5 text-xs font-mono text-emerald-200 shadow-lg text-center">
              {hud.nearbyNodeLevel !== null ? (
                <span>
                  Tekan <strong className="text-emerald-400">[E]</strong> /{' '}
                  <strong className="text-emerald-400">HACK</strong> untuk akses Terminal Bandit{' '}
                  {String(hud.nearbyNodeLevel).padStart(2, '0')}
                </span>
              ) : (
                <span>{hud.statusMessage}</span>
              )}
            </div>
          )}

          {/* Power Items Bar: Jammer Drone, Penghancur Drone, Hack Dari Jauh */}
          <div className="pointer-events-auto flex items-center justify-center gap-1.5">
            {(() => {
              const jammerCount = hud.items?.jammer ?? 0;
              const destroyerCount = hud.items?.destroyer ?? 0;
              const remoteHackCount = hud.items?.remoteHack ?? 0;
              const jammerActive = (hud.jammerTimeLeft ?? 0) > 0;
              return (
                <>
                  <button
                    type="button"
                    disabled={jammerCount <= 0}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onUseJammer();
                    }}
                    title="Jammer Drone [1] — Sembunyi dari deteksi drone selama 10 detik"
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-bold shadow-lg touch-none select-none transition-colors ${
                      jammerActive
                        ? 'border-purple-400 bg-purple-600 text-slate-950 cursor-pointer'
                        : jammerCount > 0
                        ? 'border-purple-500/75 bg-purple-950/90 hover:bg-purple-900 text-purple-200 cursor-pointer'
                        : 'border-slate-800 bg-[#080d14]/75 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <EyeOff className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">JAMMER</span>
                    <span className="rounded bg-black/35 px-1.5 py-0.5 text-[10px] tabular-nums">
                      {jammerActive ? `${Math.ceil(hud.jammerTimeLeft ?? 0)}s` : `x${jammerCount}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={destroyerCount <= 0}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onUseDestroyer();
                    }}
                    title="Penghancur Drone [2] — Hancurkan drone aktif di sekitar serta merta"
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-bold shadow-lg touch-none select-none transition-colors ${
                      destroyerCount > 0
                        ? 'border-orange-500/80 bg-orange-950/90 hover:bg-orange-900 text-orange-200 cursor-pointer'
                        : 'border-slate-800 bg-[#080d14]/75 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <Bomb className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">HANCUR</span>
                    <span className="rounded bg-black/35 px-1.5 py-0.5 text-[10px] tabular-nums">
                      x{destroyerCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={remoteHackCount <= 0}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onUseRemoteHack();
                    }}
                    title="Hack Dari Jauh [3] — Buka terminal komputer target tanpa perlu mendekat"
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-bold shadow-lg touch-none select-none transition-colors ${
                      remoteHackCount > 0
                        ? 'border-amber-400/80 bg-amber-950/90 hover:bg-amber-900 text-amber-200 cursor-pointer'
                        : 'border-slate-800 bg-[#080d14]/75 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <Radio className="w-4 h-4 shrink-0" />
                    <span className="hidden sm:inline">HACK JAUH</span>
                    <span className="rounded bg-black/35 px-1.5 py-0.5 text-[10px] tabular-nums">
                      x{remoteHackCount}
                    </span>
                  </button>
                </>
              );
            })()}
          </div>

          <div className="pointer-events-auto flex flex-col items-center max-w-full">
            <button
              onClick={() => setDockCollapsed((c) => !c)}
              className="inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#0a1019]/92 px-3 py-0.5 text-[11px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Panel</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Sembunyikan</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-[#080d14]/94 px-3 py-1.5 shadow-xl max-w-full">
                <div className="text-[11px] font-mono text-slate-300 border-r border-slate-700 pr-2.5 hidden xl:block">
                  <span className="text-cyan-400 font-bold">MISI:</span> {currentLvlData.goalId}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-1">
                  {SECTORS.map((sec) => {
                    const unlocked =
                      hud.highestUnlockedLevel >= sec.levelRange[0] ||
                      hud.clearedLevels.some(
                        (l) => l >= sec.levelRange[0] && l <= sec.levelRange[1]
                      );
                    const active = hud.currentSector === sec.id;
                    return (
                      <button
                        key={sec.id}
                        disabled={!unlocked}
                        onClick={() => onSelectSector(sec.id)}
                        className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                          active
                            ? 'bg-emerald-600 text-slate-950 font-bold cursor-pointer'
                            : unlocked
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer'
                            : 'bg-slate-900/60 text-slate-600 cursor-not-allowed'
                        }`}
                        title={sec.subtitle}
                      >
                        S{sec.id} ({sec.levelRange[0]}–{sec.levelRange[1]})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Independently Positioned Movement (Joystick or D-pad) & Action Buttons */}
      {showControls && (
        <>
          {controlSettings.movementMode === 'joystick' ? (
            <VirtualJoystick
              xPct={layoutJoystick.xPct}
              yPct={layoutJoystick.yPct}
              sizePx={layoutJoystick.sizePx}
              isPortrait={isPortrait}
              onAnalogMove={onAnalogMove}
            />
          ) : (
            (
              [
                { code: 'KeyW' as const, label: 'Maju (W)', layout: layoutW, Icon: ArrowUp },
                { code: 'KeyA' as const, label: 'Kiri (A)', layout: layoutA, Icon: ArrowLeft },
                { code: 'KeyS' as const, label: 'Mundur (S)', layout: layoutS, Icon: ArrowDown },
                { code: 'KeyD' as const, label: 'Kanan (D)', layout: layoutD, Icon: ArrowRight },
              ] as const
            ).map(({ code, label, layout, Icon }) => {
              const iconPx = Math.max(18, Math.round(layout.sizePx * 0.4));
              return (
                <button
                  key={code}
                  type="button"
                  aria-label={label}
                  style={{
                    left: `${layout.xPct}%`,
                    top: `${layout.yPct}%`,
                    width: layout.sizePx,
                    height: layout.sizePx,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={dpadBaseClass}
                  {...makeHoldHandlers(code)}
                >
                  <Icon style={{ width: iconPx, height: iconPx }} />
                </button>
              );
            })
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onAttack();
            }}
            style={{
              left: `${layoutAttack.xPct}%`,
              top: `${layoutAttack.yPct}%`,
              width: layoutAttack.sizePx,
              height: layoutAttack.sizePx,
              transform: 'translate(-50%, -50%)',
              fontSize: Math.max(8, Math.round(layoutAttack.sizePx * 0.18)),
            }}
            className={`pointer-events-auto absolute rounded-2xl border font-mono font-bold flex flex-col items-center justify-center gap-0.5 shadow-lg touch-none select-none cursor-pointer transition-colors ${
              hud.attackCooldown <= 0
                ? 'border-rose-500/80 bg-rose-950/88 hover:bg-rose-900 active:bg-rose-400 active:text-slate-950 text-rose-200'
                : 'border-slate-700 bg-slate-900/70 text-slate-500'
            }`}
            title="Serangan Jarak Dekat - 1 Musuh Terdekat (Q)"
          >
            <Swords
              style={{
                width: Math.max(14, Math.round(layoutAttack.sizePx * 0.34)),
                height: Math.max(14, Math.round(layoutAttack.sizePx * 0.34)),
              }}
            />
            <span className="leading-none">SERANG</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onEmp();
            }}
            style={{
              left: `${layoutEmp.xPct}%`,
              top: `${layoutEmp.yPct}%`,
              width: layoutEmp.sizePx,
              height: layoutEmp.sizePx,
              transform: 'translate(-50%, -50%)',
              fontSize: Math.max(9, Math.round(layoutEmp.sizePx * 0.2)),
            }}
            className={`pointer-events-auto absolute rounded-2xl border font-mono font-bold flex flex-col items-center justify-center gap-0.5 shadow-lg touch-none select-none cursor-pointer transition-colors ${
              hud.empCharge >= 35
                ? 'border-cyan-500/70 bg-cyan-950/85 hover:bg-cyan-900 active:bg-cyan-400 active:text-slate-950 text-cyan-200'
                : 'border-slate-700 bg-slate-900/70 text-slate-500'
            }`}
            title="Pulsa EMP (F)"
          >
            <Zap
              style={{
                width: Math.max(14, Math.round(layoutEmp.sizePx * 0.34)),
                height: Math.max(14, Math.round(layoutEmp.sizePx * 0.34)),
              }}
            />
            <span className="leading-none">EMP</span>
          </button>

          {hud.nearbyNodeLevel !== null && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onInteract();
              }}
              style={{
                left: `${layoutHack.xPct}%`,
                top: `${layoutHack.yPct}%`,
                width: layoutHack.sizePx,
                height: layoutHack.sizePx,
                transform: 'translate(-50%, -50%)',
                fontSize: Math.max(9, Math.round(layoutHack.sizePx * 0.2)),
              }}
              className="pointer-events-auto absolute rounded-2xl border border-emerald-400 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-mono font-bold flex flex-col items-center justify-center gap-0.5 shadow-lg touch-none select-none cursor-pointer transition-colors"
              title="Buka Terminal Laptop (E)"
            >
              <Terminal
                style={{
                  width: Math.max(14, Math.round(layoutHack.sizePx * 0.34)),
                  height: Math.max(14, Math.round(layoutHack.sizePx * 0.34)),
                }}
              />
              <span className="leading-none">HACK</span>
            </button>
          )}

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onDash();
            }}
            style={{
              left: `${layoutDash.xPct}%`,
              top: `${layoutDash.yPct}%`,
              width: layoutDash.sizePx,
              height: layoutDash.sizePx,
              transform: 'translate(-50%, -50%)',
              fontSize: Math.max(9, Math.round(layoutDash.sizePx * 0.2)),
            }}
            className={`pointer-events-auto absolute rounded-2xl border font-mono font-bold flex flex-col items-center justify-center gap-0.5 shadow-lg touch-none select-none cursor-pointer transition-colors ${
              hud.dashCooldown <= 0
                ? 'border-amber-500/70 bg-amber-950/80 hover:bg-amber-900/80 active:bg-amber-400 active:text-slate-950 text-amber-200'
                : 'border-slate-700 bg-slate-900/70 text-slate-500'
            }`}
            title="Tactical Dash (Shift)"
          >
            <Wind
              style={{
                width: Math.max(14, Math.round(layoutDash.sizePx * 0.34)),
                height: Math.max(14, Math.round(layoutDash.sizePx * 0.34)),
              }}
            />
            <span className="leading-none">DASH</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onJump();
            }}
            style={{
              left: `${layoutJump.xPct}%`,
              top: `${layoutJump.yPct}%`,
              width: layoutJump.sizePx,
              height: layoutJump.sizePx,
              transform: 'translate(-50%, -50%)',
              fontSize: Math.max(8, Math.round(layoutJump.sizePx * 0.18)),
            }}
            className="pointer-events-auto absolute rounded-2xl border border-slate-500/80 bg-[#0d1520]/90 hover:bg-slate-800 active:bg-emerald-500 active:text-slate-950 text-slate-100 font-mono font-bold flex flex-col items-center justify-center gap-0.5 shadow-lg touch-none select-none cursor-pointer transition-colors"
            title="Lompat (Spasi)"
          >
            <ArrowUp
              style={{
                width: Math.max(14, Math.round(layoutJump.sizePx * 0.34)),
                height: Math.max(14, Math.round(layoutJump.sizePx * 0.34)),
              }}
            />
            <span className="leading-none">LOMPAT</span>
          </button>
        </>
      )}
    </div>
  );
};
