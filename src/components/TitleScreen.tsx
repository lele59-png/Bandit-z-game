import React, { useEffect } from 'react';
import { Play, RotateCcw, Unlock } from 'lucide-react';
import { SECTORS } from '../game/banditLevels';

interface TitleScreenProps {
  highestUnlockedLevel: number;
  clearedCount: number;
  onStart: () => void;
  onSelectSector: (sectorId: number) => void;
  onUnlockAllSectors: () => void;
  onResetProgress: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  highestUnlockedLevel,
  clearedCount,
  onStart,
  onSelectSector,
  onUnlockAllSectors,
  onResetProgress,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-4 sm:p-8 bg-gradient-to-t from-[#05080d]/90 via-[#05080d]/35 to-[#05080d]/70 overflow-y-auto">
      {/* Top Bar: Minimal Lore Tag */}
      <div className="flex items-center justify-between">
        <div className="font-mono text-xs tracking-widest text-emerald-400/90 uppercase">
          OVERTHEWIRE // PROTOKOL BANDIT 00 → 34
        </div>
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

      {/* Center-Left Hero Title Lockup over Calm Negative Space */}
      <div className="max-w-2xl space-y-3 sm:space-y-5 my-auto">
        {/* Bespoke Inline SVG Title Lockup */}
        <svg
          viewBox="0 0 640 155"
          className="w-full max-w-[380px] sm:max-w-[520px] h-auto drop-shadow-2xl"
          role="img"
          aria-label="BANDIT BREACH 3D"
        >
          <defs>
            <linearGradient id="banditGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10b981" />
              <stop offset="55%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#a855f7" />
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

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
          Menyusup ke dalam Data Citadel 3D, hindari patroli Sentinel Drone dan sapuan laser,
          lalu retas setiap node server menggunakan terminal Linux di laptop taktis kamu dari{' '}
          <span className="text-emerald-400 font-mono font-semibold">Bandit 00</span> hingga{' '}
          <span className="text-rose-400 font-mono font-semibold">Bandit 34</span>.
        </p>

        {/* Primary Start CTA + Optional Sector Jump */}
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
