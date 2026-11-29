import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gamepad2,
  Laptop,
  Maximize2,
  Minimize2,
  Pause,
  Settings,
  Shield,
  Terminal,
  Volume2,
  VolumeX,
  Wifi,
  Wind,
  Zap,
} from 'lucide-react';
import banditZIcon from '../assets/images/bandit_z_icon_1795989854924.jpg';
import { SECTORS, getLevelData } from '../game/banditLevels';
import { ControlSettings, HudSnapshot, RoomSnapshot } from '../game/types';
import { TopCenterMinimap } from './TopCenterMinimap';

type MoveKey = 'KeyW' | 'KeyA' | 'KeyS' | 'KeyD';

interface GameHUDProps {
  hud: HudSnapshot;
  multiplayerRoom: RoomSnapshot | null;
  controlSettings: ControlSettings;
  isFullscreen: boolean;
  onOpenTerminal: (level: number) => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onRecenterGyro: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onPause: () => void;
  onBackToMenu: () => void;
  onSelectSector: (sectorId: number) => void;
  onMoveKey: (code: MoveKey, pressed: boolean) => void;
  onJump: () => void;
  onDash: () => void;
  onEmp: () => void;
  onInteract: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  multiplayerRoom,
  controlSettings,
  isFullscreen,
  onOpenTerminal,
  onOpenMultiplayer,
  onOpenSettings,
  onRecenterGyro,
  onToggleMute,
  onToggleFullscreen,
  onPause,
  onBackToMenu,
  onSelectSector,
  onMoveKey,
  onJump,
  onDash,
  onEmp,
  onInteract,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const btnScale = controlSettings.buttonScale;
  const scaledClusterW = Math.round(166 * btnScale);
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

  const dpadBtnClass =
    'w-12 h-12 sm:w-13 sm:h-13 rounded-xl border border-slate-600/80 bg-[#080d14]/88 hover:bg-slate-800/95 active:bg-emerald-600 active:text-slate-950 active:border-emerald-400 text-slate-100 flex items-center justify-center shadow-lg touch-none select-none cursor-pointer transition-colors';

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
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

          <button
            onClick={() =>
              onOpenTerminal(
                hud.nearbyNodeLevel !== null ? hud.nearbyNodeLevel : hud.activeLevel
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/70 bg-[#071812]/92 hover:bg-emerald-900/80 px-3 py-2 text-xs font-mono font-bold text-emerald-300 shadow-lg cursor-pointer transition-colors"
          >
            <Laptop className="w-4 h-4" />
            <span className="hidden sm:inline">LAPTOP [TAB]</span>
          </button>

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
            onClick={onOpenSettings}
            aria-label="Pengaturan Kontrol"
            title="Pengaturan Besar Tombol, Sensitivitas & Gyro"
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

      {/* Bottom Perimeter: D-Pad (Left) + Mission Dock (Center) + Action Buttons (Right) */}
      <div className="flex items-end justify-between gap-2">
        {/* Bottom-Left: Directional Movement D-Pad */}
        <div
          style={{ width: showControls ? scaledClusterW : 0 }}
          className="shrink-0 flex items-end justify-start"
        >
          {showControls && (
            <div
              style={{
                transform: `scale(${btnScale})`,
                transformOrigin: 'bottom left',
              }}
              className="pointer-events-auto grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border border-slate-800/80 bg-[#060a10]/70"
            >
              <div />
              <button
                type="button"
                aria-label="Maju (W)"
                className={dpadBtnClass}
                {...makeHoldHandlers('KeyW')}
              >
                <ArrowUp className="w-5 h-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Kiri (A)"
                className={dpadBtnClass}
                {...makeHoldHandlers('KeyA')}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Mundur (S)"
                className={dpadBtnClass}
                {...makeHoldHandlers('KeyS')}
              >
                <ArrowDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Kanan (D)"
                className={dpadBtnClass}
                {...makeHoldHandlers('KeyD')}
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom-Center: Contextual Prompt + Collapsible Sector Dock */}
        <div className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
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

        {/* Bottom-Right: Action Buttons (Jump, Dash, EMP, Hack) */}
        <div
          style={{ width: showControls ? scaledClusterW : 0 }}
          className="shrink-0 flex items-end justify-end"
        >
          {showControls && (
            <div
              style={{
                transform: `scale(${btnScale})`,
                transformOrigin: 'bottom right',
              }}
              className="pointer-events-auto grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl border border-slate-800/80 bg-[#060a10]/70"
            >
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onEmp();
                }}
                className={`h-12 px-2.5 rounded-xl border font-mono text-[11px] font-bold flex flex-col items-center justify-center shadow-lg touch-none select-none cursor-pointer transition-colors ${
                  hud.empCharge >= 35
                    ? 'border-cyan-500/70 bg-cyan-950/85 hover:bg-cyan-900 active:bg-cyan-400 active:text-slate-950 text-cyan-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-500'
                }`}
                title="Pulsa EMP (F)"
              >
                <Zap className="w-4 h-4" />
                <span>EMP</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onInteract();
                }}
                className={`h-12 px-2.5 rounded-xl border font-mono text-[11px] font-bold flex flex-col items-center justify-center shadow-lg touch-none select-none cursor-pointer transition-colors ${
                  hud.nearbyNodeLevel !== null
                    ? 'border-emerald-400 bg-emerald-600 hover:bg-emerald-500 text-slate-950'
                    : 'border-emerald-700/70 bg-[#071812]/90 hover:bg-emerald-900/70 text-emerald-300'
                }`}
                title="Buka Terminal Laptop (E)"
              >
                <Terminal className="w-4 h-4" />
                <span>HACK</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onDash();
                }}
                className={`h-12 px-2.5 rounded-xl border font-mono text-[11px] font-bold flex flex-col items-center justify-center shadow-lg touch-none select-none cursor-pointer transition-colors ${
                  hud.dashCooldown <= 0
                    ? 'border-amber-500/70 bg-amber-950/80 hover:bg-amber-900/80 active:bg-amber-400 active:text-slate-950 text-amber-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-500'
                }`}
                title="Tactical Dash (Shift)"
              >
                <Wind className="w-4 h-4" />
                <span>DASH</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onJump();
                }}
                className="h-12 px-2.5 rounded-xl border border-slate-500/80 bg-[#0d1520]/90 hover:bg-slate-800 active:bg-emerald-500 active:text-slate-950 text-slate-100 font-mono text-[11px] font-bold flex flex-col items-center justify-center shadow-lg touch-none select-none cursor-pointer transition-colors"
                title="Lompat (Spasi)"
              >
                <ArrowUp className="w-4 h-4" />
                <span>LOMPAT</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
