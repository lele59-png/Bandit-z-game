import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  CircleDot,
  Move,
  RotateCcw,
  Swords,
  Terminal,
  Wind,
  Zap,
} from 'lucide-react';
import {
  HUD_BUTTON_META,
  MAX_BUTTON_SCALE,
  MIN_BUTTON_SCALE,
  clampPct,
  clampScale,
  clientPointToHudPct,
  getVisibleHudButtonIds,
  resolveHudButtonLayout,
} from '../game/hudLayout';
import { ControlSettings, HudButtonId, MovementControlMode } from '../game/types';

interface HudLayoutEditorProps {
  isOpen: boolean;
  isPortrait: boolean;
  settings: ControlSettings;
  onChange: (next: ControlSettings) => void;
  onClose: () => void;
  onBackToSettings?: () => void;
}

export const HudLayoutEditor: React.FC<HudLayoutEditorProps> = ({
  isOpen,
  isPortrait,
  settings,
  onChange,
  onClose,
  onBackToSettings,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 800, h: 420 });
  const [selectedId, setSelectedId] = useState<HudButtonId>('KeyW');
  const dragStateRef = useRef<{
    id: HudButtonId;
    pointerId: number;
    offsetXPct: number;
    offsetYPct: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const measure = () => {
      const el = stageRef.current;
      if (!el) return;
      const w = el.clientWidth || 800;
      const h = el.clientHeight || 420;
      setStageSize({ w, h });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [isOpen, isPortrait]);

  if (!isOpen) return null;

  const visibleIds = getVisibleHudButtonIds(settings.movementMode);
  const safeSelectedId: HudButtonId = visibleIds.includes(selectedId)
    ? selectedId
    : visibleIds[0];

  const switchMovementMode = (mode: MovementControlMode) => {
    onChange({ ...settings, movementMode: mode });
    if (mode === 'joystick') setSelectedId('joystick');
    else if (selectedId === 'joystick') setSelectedId('KeyW');
  };

  const selectedLayout = resolveHudButtonLayout(
    safeSelectedId,
    settings,
    stageSize.w,
    stageSize.h
  );

  const updateButtonLayout = (
    id: HudButtonId,
    patch: { xPct?: number; yPct?: number; scale?: number }
  ) => {
    const currentResolved = resolveHudButtonLayout(
      id,
      settings,
      stageSize.w,
      stageSize.h
    );
    const prevCustom = settings.buttonLayout ?? {};
    onChange({
      ...settings,
      buttonLayout: {
        ...prevCustom,
        [id]: {
          xPct: clampPct(patch.xPct ?? prevCustom[id]?.xPct ?? currentResolved.xPct),
          yPct: clampPct(patch.yPct ?? prevCustom[id]?.yPct ?? currentResolved.yPct),
          scale:
            patch.scale !== undefined
              ? clampScale(patch.scale)
              : prevCustom[id]?.scale,
        },
      },
    });
  };

  const handleGlobalScaleChange = (nextScale: number) => {
    const clamped = clampScale(nextScale);
    const cleanedLayout: NonNullable<ControlSettings['buttonLayout']> = {};
    if (settings.buttonLayout) {
      for (const [k, v] of Object.entries(settings.buttonLayout)) {
        if (v) {
          cleanedLayout[k as HudButtonId] = {
            xPct: v.xPct,
            yPct: v.yPct,
          };
        }
      }
    }
    onChange({
      ...settings,
      buttonScale: clamped,
      buttonLayout: cleanedLayout,
    });
  };

  const handleResetLayout = () => {
    onChange({
      ...settings,
      buttonScale: 1.0,
      buttonLayout: {},
    });
  };

  const handleButtonPointerDown = (
    id: HudButtonId,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);

    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    const pointerPct = clientPointToHudPct(e.clientX, e.clientY, rect, isPortrait);
    const cur = resolveHudButtonLayout(id, settings, stageSize.w, stageSize.h);

    dragStateRef.current = {
      id,
      pointerId: e.pointerId,
      offsetXPct: cur.xPct - pointerPct.xPct,
      offsetYPct: cur.yPct - pointerPct.yPct,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleButtonPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    const pointerPct = clientPointToHudPct(e.clientX, e.clientY, rect, isPortrait);
    updateButtonLayout(drag.id, {
      xPct: pointerPct.xPct + drag.offsetXPct,
      yPct: pointerPct.yPct + drag.offsetYPct,
    });
  };

  const handleButtonPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const renderIcon = (id: HudButtonId, sizePx: number) => {
    const iconPx = Math.max(16, Math.round(sizePx * 0.36));
    const style = { width: iconPx, height: iconPx };
    if (id === 'KeyW') return <ArrowUp style={style} />;
    if (id === 'KeyA') return <ArrowLeft style={style} />;
    if (id === 'KeyS') return <ArrowDown style={style} />;
    if (id === 'KeyD') return <ArrowRight style={style} />;
    if (id === 'joystick') return <CircleDot style={style} />;
    if (id === 'attack') return <Swords style={style} />;
    if (id === 'emp') return <Zap style={style} />;
    if (id === 'hack') return <Terminal style={style} />;
    if (id === 'dash') return <Wind style={style} />;
    return <ArrowUp style={style} />;
  };

  return (
    <div
      ref={stageRef}
      className="absolute inset-0 z-[60] bg-[#04080f]/88 overflow-hidden select-none touch-none"
    >
      {/* Subtle alignment grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, #334155 1px, transparent 1px), linear-gradient(to bottom, #334155 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      {/* Faint HUD Safe-Zone Guides (Top-Left Status, Top-Center Radar, Bottom Dock) */}
      <div className="pointer-events-none absolute top-3 left-3 w-[178px] sm:w-[215px] h-[96px] rounded-xl border border-dashed border-slate-600/45 bg-slate-900/20 flex items-center justify-center font-mono text-[10px] text-slate-500">
        STATUS
      </div>
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-[260px] sm:w-[340px] h-[44px] rounded-xl border border-dashed border-slate-600/45 bg-slate-900/20 flex items-center justify-center font-mono text-[10px] text-slate-500">
        PANEL SEKTOR
      </div>

      {/* Top-Center Floating Control Toolbar */}
      <div className="relative z-20 mx-auto mt-2.5 max-w-2xl px-3">
        <div className="rounded-xl border border-emerald-600/70 bg-[#080f18]/95 px-3 py-2 shadow-2xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {onBackToSettings && (
                <button
                  type="button"
                  onClick={onBackToSettings}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2 py-1 font-mono text-[11px] font-bold text-slate-200 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Settings</span>
                </button>
              )}
              <Move className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="font-mono text-xs font-bold text-slate-100">
                ATUR KEDUDUKAN TOMBOL DI SKRIN
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-lg border border-slate-700 bg-slate-900 p-0.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => switchMovementMode('dpad')}
                  className={`rounded px-2 py-0.5 cursor-pointer ${
                    settings.movementMode === 'dpad'
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  D-Pad
                </button>
                <button
                  type="button"
                  onClick={() => switchMovementMode('joystick')}
                  className={`rounded px-2 py-0.5 cursor-pointer ${
                    settings.movementMode === 'joystick'
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'text-slate-300'
                  }`}
                >
                  Joystick
                </button>
              </div>
              <button
                type="button"
                onClick={handleResetLayout}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2 py-1 font-mono text-[11px] text-slate-300 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-2.5 py-1 font-mono text-[11px] font-extrabold text-slate-950 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Selesai</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-slate-800 pt-1.5">
            {/* Selected Button Size & Position Readout */}
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-cyan-300 font-bold shrink-0">
                {HUD_BUTTON_META[safeSelectedId].label} ({Math.round(selectedLayout.xPct)}%,
                {Math.round(selectedLayout.yPct)}%):
              </span>
              <input
                type="range"
                min={MIN_BUTTON_SCALE}
                max={MAX_BUTTON_SCALE}
                step={0.05}
                value={selectedLayout.scale}
                onChange={(e) =>
                  updateButtonLayout(safeSelectedId, { scale: Number(e.target.value) })
                }
                className="flex-1 accent-cyan-400 cursor-pointer"
              />
              <span className="font-mono text-[10px] font-bold text-slate-100 tabular-nums w-9 text-right">
                {Math.round(selectedLayout.scale * 100)}%
              </span>
            </div>

            {/* All Buttons Global Scale */}
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-emerald-300 font-bold shrink-0">
                SEMUA TOMBOL:
              </span>
              <input
                type="range"
                min={MIN_BUTTON_SCALE}
                max={MAX_BUTTON_SCALE}
                step={0.05}
                value={settings.buttonScale}
                onChange={(e) => handleGlobalScaleChange(Number(e.target.value))}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="font-mono text-[10px] font-bold text-slate-100 tabular-nums w-9 text-right">
                {Math.round(settings.buttonScale * 100)}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Draggable Buttons & Joystick Canvas */}
      {visibleIds.map((id) => {
        const layout = resolveHudButtonLayout(id, settings, stageSize.w, stageSize.h);
        const isSelected = safeSelectedId === id;
        const meta = HUD_BUTTON_META[id];
        const isJoystick = id === 'joystick';
        const fontSizePx = Math.max(9, Math.round(layout.sizePx * (isJoystick ? 0.12 : 0.2)));

        return (
          <button
            key={id}
            type="button"
            onPointerDown={(e) => handleButtonPointerDown(id, e)}
            onPointerMove={handleButtonPointerMove}
            onPointerUp={handleButtonPointerEnd}
            onPointerCancel={handleButtonPointerEnd}
            style={{
              left: `${layout.xPct}%`,
              top: `${layout.yPct}%`,
              width: layout.sizePx,
              height: layout.sizePx,
              transform: 'translate(-50%, -50%)',
              fontSize: fontSizePx,
            }}
            className={`absolute z-10 border-2 border-dashed flex flex-col items-center justify-center gap-0.5 font-mono font-bold shadow-xl cursor-grab active:cursor-grabbing touch-none select-none transition-colors ${
              isJoystick ? 'rounded-full' : 'rounded-2xl'
            } ${
              isSelected
                ? 'border-amber-400 bg-emerald-950/90 text-amber-200 ring-2 ring-amber-400/50'
                : meta.group === 'move'
                ? 'border-emerald-400/80 bg-[#0b1522]/90 text-slate-100'
                : 'border-cyan-400/80 bg-[#091824]/90 text-cyan-200'
            }`}
          >
            {renderIcon(id, isJoystick ? Math.round(layout.sizePx * 0.52) : layout.sizePx)}
            <span className="leading-none">
              {isJoystick
                ? 'JOYSTICK'
                : meta.group === 'move'
                ? id.replace('Key', '')
                : meta.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
