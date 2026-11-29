import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Laptop,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SECTORS, getLevelData } from '../game/banditLevels';
import { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onOpenTerminal: (level: number) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectSector: (sectorId: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onOpenTerminal,
  onToggleMute,
  onPause,
  onSelectSector,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const currentLvlData = getLevelData(hud.activeLevel);
  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / hud.maxHp) * 100)));
  const empPct = Math.max(
    0,
    Math.min(100, Math.round((hud.empCharge / hud.maxEmpCharge) * 100))
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Operative Status + Progress */}
        <div className="pointer-events-auto rounded-xl border border-slate-700/80 bg-[#080d14]/90 px-3.5 py-2.5 shadow-lg space-y-2 min-w-[230px]">
          <div className="flex items-center justify-between gap-4">
            <div className="font-mono text-xs font-bold tracking-wider text-emerald-400">
              BANDIT {String(hud.activeLevel).padStart(2, '0')} / 33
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
        </div>

        {/* Top-Right: Compact Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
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

          <button
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Aktifkan Audio' : 'Bisukan Audio'}
            className="rounded-lg border border-slate-700 bg-[#080d14]/90 hover:bg-slate-800 p-2 text-slate-200 shadow-lg cursor-pointer transition-colors"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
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

      {/* Bottom Perimeter: Contextual Prompt + Collapsible Dock */}
      <div className="flex flex-col items-center gap-2">
        {/* Contextual Status / Proximity Prompt */}
        {(hud.nearbyNodeLevel !== null || hud.statusMessage) && (
          <div className="rounded-lg border border-emerald-500/60 bg-[#07120e]/95 px-4 py-1.5 text-xs font-mono text-emerald-200 shadow-lg">
            {hud.nearbyNodeLevel !== null ? (
              <span>
                Tekan <strong className="text-emerald-400">[E]</strong> atau{' '}
                <strong className="text-emerald-400">[TAB]</strong> untuk mengakses Terminal Bandit{' '}
                {String(hud.nearbyNodeLevel).padStart(2, '0')}
              </span>
            ) : (
              <span>{hud.statusMessage}</span>
            )}
          </div>
        )}

        {/* Collapsible Bottom Dock */}
        <div className="pointer-events-auto flex flex-col items-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-slate-700 bg-[#0a1019]/92 px-3 py-0.5 text-[11px] font-mono text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Tampilkan Panel</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Sembunyikan</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-xl border border-slate-700/80 bg-[#080d14]/94 px-3.5 py-2 shadow-xl max-w-[94vw]">
              <div className="text-[11px] font-mono text-slate-300 border-r border-slate-700 pr-3 hidden md:block">
                <span className="text-cyan-400 font-bold">MISI:</span> {currentLvlData.goalId}
              </div>

              <div className="flex items-center gap-1">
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

              <div className="text-[11px] font-mono text-slate-400 hidden lg:block border-l border-slate-700 pl-3">
                WASD Gerak · Spasi Lompat · Shift Dash · F EMP · E/Tab Laptop · Drag Orbit Kamera
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
