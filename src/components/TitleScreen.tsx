import React, { useEffect } from 'react';
import { Globe, Maximize2, Minimize2, Play, RotateCcw, Sliders, Unlock, Users } from 'lucide-react';
import banditZIcon from '../assets/images/bandit_z_icon_1795989854924.jpg';
import { SECTORS } from '../game/banditLevels';
import { RoomSnapshot } from '../game/types';

interface TitleScreenProps {
  highestUnlockedLevel: number;
  clearedCount: number;
  multiplayerRoom: RoomSnapshot | null;
  isFullscreen: boolean;
  modalOpen?: boolean;
  onStart: () => void;
  onSelectSector: (sectorId: number) => void;
  onUnlockAllSectors: () => void;
  onResetProgress: () => void;
  onOpenMultiplayer: () => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  highestUnlockedLevel,
  clearedCount,
  multiplayerRoom,
  isFullscreen,
  modalOpen = false,
  onStart,
  onSelectSector,
  onUnlockAllSectors,
  onResetProgress,
  onOpenMultiplayer,
  onOpenSettings,
  onToggleFullscreen,
}) => {
  useEffect(() => {
    if (modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          tag === 'BUTTON' ||
          tag === 'A' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalOpen, onStart]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 bg-gradient-to-t from-[#05080d]/90 via-[#05080d]/35 to-[#05080d]/70 overflow-y-auto">
      {/* Top Bar: Minimal Lore Tag */}
      <div className="flex items-center justify-between gap-2">
        <div className="font-mono text-xs tracking-widest text-emerald-400/90 uppercase">
          OVERTHEWIRE // PROTOKOL BANDIT 00 → 34
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleFullscreen}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-[11px] font-mono cursor-pointer transition-colors ${
              isFullscreen
                ? 'border-emerald-500/70 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900'
                : 'border-slate-700 bg-slate-900/90 hover:bg-slate-800 text-slate-200'
            }`}
            title={isFullscreen ? 'Keluar dari Fullscreen' : 'Masuk Mode Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
            )}
            <span>{isFullscreen ? 'Fullscreen Aktif' : 'Fullscreen'}</span>
          </button>
          <button
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 px-2.5 py-1 text-[11px] font-mono text-slate-200 cursor-pointer"
            title="Atur FPS, Grafik, Besar Tombol, Sensitivitas & Gyro"
          >
            <Sliders className="w-3.5 h-3.5 text-emerald-400" />
            <span>Grafik, FPS &amp; Kontrol</span>
          </button>
          {multiplayerRoom && (
            <button
              onClick={onOpenMultiplayer}
              className="inline-flex items-center gap-1.5 rounded border border-cyan-500/60 bg-cyan-950/80 px-2.5 py-1 text-[11px] font-mono text-cyan-200 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span>
                {multiplayerRoom.roomName} ({multiplayerRoom.players.length})
              </span>
            </button>
          )}
          {clearedCount > 0 && (
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-slate-300 tabular-nums">
                Progres: {clearedCount}/34 Node
              </span>
              <button
                onClick={onResetProgress}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/90 hover:bg-slate-800 px-2.5 py-1 text-[11px] font-mono text-slate-300 cursor-pointer"
                title="Mulai ulang progres dari Bandit 0"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Center-Left Hero Title Lockup over Calm Negative Space */}
      <div className="max-w-2xl space-y-3 sm:space-y-5 my-auto">
        <div className="flex items-center gap-3.5 sm:gap-4">
          <img
            src={banditZIcon}
            alt="Ikon Bandit Z Hacking"
            referrerPolicy="no-referrer"
            className="w-16 h-16 sm:w-22 sm:h-22 rounded-xl border border-rose-500/70 bg-[#05080d] object-cover shadow-2xl shrink-0"
          />

          {/* Bespoke Inline SVG Title Lockup */}
          <svg
            viewBox="0 0 640 155"
            className="w-full max-w-[330px] sm:max-w-[460px] h-auto drop-shadow-2xl"
            role="img"
            aria-label="BANDIT BREACH 3D"
          >
            <defs>
              <linearGradient id="banditGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="50%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#22c55e" />
              </linearGradient>
            </defs>
            <rect
              x="2"
              y="8"
              width="6"
              height="136"
              fill="url(#banditGrad)"
              rx="2"
            />
            <text
              x="24"
              y="58"
              fill="#94a3b8"
              fontFamily="monospace"
              fontSize="16"
              fontWeight="700"
              letterSpacing="6"
            >
              OVERTHEWIRE // 3D CYBER INFILTRATION
            </text>
            <text
              x="22"
              y="114"
              fill="url(#banditGrad)"
              fontFamily="system-ui, sans-serif"
              fontSize="58"
              fontWeight="900"
              letterSpacing="3"
            >
              BANDIT BREACH
            </text>
            <text
              x="24"
              y="142"
              fill="#cbd5e1"
              fontFamily="monospace"
              fontSize="15"
              letterSpacing="2"
            >
              TERMINAL LAPTOP OPERATIVE · LEVEL 00 HINGGA HABIS
            </text>
          </svg>
        </div>

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
          Menyusup ke dalam Data Citadel 3D, hindari patroli Sentinel Drone dan sapuan laser,
          lalu retas setiap node server menggunakan terminal Linux di laptop taktis kamu dari{' '}
          <span className="text-emerald-400 font-mono font-semibold">Bandit 00</span> hingga{' '}
          <span className="text-rose-400 font-mono font-semibold">Bandit 34</span>.
        </p>

        {/* Primary Start CTA + Multiplayer WiFi/Hotspot + Sector Jump */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onStart}
            className="inline-flex items-center gap-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-7 py-3.5 text-sm sm:text-base font-mono font-extrabold text-slate-950 shadow-xl cursor-pointer transition-transform active:scale-95"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>
              {highestUnlockedLevel > 0
                ? `LANJUTKAN (BANDIT ${String(highestUnlockedLevel).padStart(2, '0')})`
                : 'MULAI MISI [ENTER]'}
            </span>
          </button>

          <button
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/70 bg-cyan-950/85 hover:bg-cyan-900 px-4 py-3.5 text-xs sm:text-sm font-mono font-bold text-cyan-200 shadow-lg cursor-pointer transition-colors"
          >
            <Globe className="w-4 h-4 text-emerald-400" />
            <span>
              {multiplayerRoom
                ? `SQUAD: ${multiplayerRoom.roomName} (${multiplayerRoom.players.length})`
                : 'MULTIPLAYER ONLINE / WIFI'}
            </span>
          </button>

          {highestUnlockedLevel < 27 && (
            <button
              onClick={onUnlockAllSectors}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0b121c]/90 hover:bg-slate-800 px-4 py-3.5 text-xs font-mono text-slate-300 cursor-pointer transition-colors"
            >
              <Unlock className="w-4 h-4 text-cyan-400" />
              <span>Buka Semua Sektor</span>
            </button>
          )}
        </div>

        {/* Sector Selection Pills */}
        <div className="flex flex-wrap gap-2 pt-1">
          {SECTORS.map((sec) => {
            const unlocked = highestUnlockedLevel >= sec.levelRange[0];
            return (
              <button
                key={sec.id}
                disabled={!unlocked}
                onClick={() => onSelectSector(sec.id)}
                className={`rounded-lg border px-3 py-1.5 text-left font-mono text-xs transition-colors ${
                  unlocked
                    ? 'border-slate-700 bg-[#0a111a]/90 hover:border-emerald-500/60 text-slate-200 cursor-pointer'
                    : 'border-slate-800/60 bg-[#070b11]/70 text-slate-600 cursor-not-allowed'
                }`}
              >
                <div className="font-bold">{sec.name}</div>
                <div className="text-[10px] text-slate-400">
                  Bandit {sec.levelRange[0]}–{sec.levelRange[1]}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="font-mono text-xs text-slate-400 tracking-wide">
        WASD Gerak · Spasi Lompat · Shift Dash · F Pulsa EMP · E/Tab Terminal Laptop · Esc Jeda
      </div>
    </div>
  );
};
