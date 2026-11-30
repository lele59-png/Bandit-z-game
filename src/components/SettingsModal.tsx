import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CircleDot,
  Compass,
  Crosshair,
  Eye,
  Gamepad2,
  Gauge,
  Maximize2,
  Monitor,
  MousePointer2,
  Move,
  RotateCcw,
  Sliders,
  Sparkles,
  Swords,
  Terminal,
  Video,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  BASE_HUD_BUTTON_PX,
  HUD_BUTTON_META,
  MAX_BUTTON_SCALE,
  MIN_BUTTON_SCALE,
  clampPct,
  clampScale,
  clientPointToHudPct,
  getDefaultButtonPosition,
  getVisibleHudButtonIds,
  resolveHudButtonLayout,
} from '../game/hudLayout';
import {
  CameraMode,
  ControlSettings,
  DEFAULT_CONTROL_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  FpsLimitOption,
  GRAPHICS_PRESETS,
  GraphicsPreset,
  GraphicsSettings,
  HudButtonId,
  MovementControlMode,
  ShadowQuality,
  ViewDistanceOption,
} from '../game/types';

interface SettingsModalProps {
  isOpen: boolean;
  isPortrait: boolean;
  onClose: () => void;
  settings: ControlSettings;
  onChange: (next: ControlSettings) => void;
  graphics: GraphicsSettings;
  onGraphicsChange: (next: GraphicsSettings) => void;
  currentFps?: number;
  onRecenterGyro: () => void;
  onOpenLayoutEditor: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  isPortrait,
  onClose,
  settings,
  onChange,
  graphics,
  onGraphicsChange,
  currentFps = 0,
  onRecenterGyro,
  onOpenLayoutEditor,
}) => {
  const [activeTab, setActiveTab] = useState<'graphics' | 'general' | 'positions'>('graphics');
  const [selectedBtn, setSelectedBtn] = useState<HudButtonId>('KeyW');
  const [gyroNotice, setGyroNotice] = useState<string | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: HudButtonId;
    pointerId: number;
    offsetXPct: number;
    offsetYPct: number;
  } | null>(null);

  if (!isOpen) return null;

  const handleToggleGyro = async () => {
    if (settings.gyroEnabled) {
      setGyroNotice(null);
      onChange({ ...settings, gyroEnabled: false });
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setGyroNotice('Sensor gyroscope tidak terdeteksi di perangkat atau browser ini.');
      return;
    }

    const DevOrient = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DevOrient.requestPermission === 'function') {
      try {
        const perm = await DevOrient.requestPermission();
        if (perm !== 'granted') {
          setGyroNotice('Izin sensor gyro ditolak oleh browser.');
          return;
        }
      } catch {
        setGyroNotice('Gagal meminta izin sensor gyro.');
        return;
      }
    }

    setGyroNotice('Sensor gyro aktif! Gerakkan HP untuk mengarahkan kamera.');
    onChange({ ...settings, gyroEnabled: true });
  };

  const previewBtnSize = Math.round(BASE_HUD_BUTTON_PX * settings.buttonScale);
  const buttonScalePct = Math.round(settings.buttonScale * 100);

  const applyGlobalButtonScale = (nextScale: number) => {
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
      buttonScale: clampScale(nextScale),
      buttonLayout: cleanedLayout,
    });
  };

  const updateSingleButton = (
    id: HudButtonId,
    patch: { xPct?: number; yPct?: number; scale?: number }
  ) => {
    const current = resolveHudButtonLayout(id, settings, 800, 420);
    const prevCustom = settings.buttonLayout ?? {};
    onChange({
      ...settings,
      buttonLayout: {
        ...prevCustom,
        [id]: {
          xPct: clampPct(patch.xPct ?? prevCustom[id]?.xPct ?? current.xPct),
          yPct: clampPct(patch.yPct ?? prevCustom[id]?.yPct ?? current.yPct),
          scale:
            patch.scale !== undefined
              ? clampScale(patch.scale)
              : prevCustom[id]?.scale,
        },
      },
    });
  };

  const resetSingleButton = (id: HudButtonId) => {
    const nextLayout = { ...(settings.buttonLayout ?? {}) };
    delete nextLayout[id];
    onChange({
      ...settings,
      buttonLayout: nextLayout,
    });
  };

  const handlePreviewPointerDown = (
    id: HudButtonId,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedBtn(id);

    const box = previewRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const ptr = clientPointToHudPct(e.clientX, e.clientY, rect, isPortrait);
    const cur = resolveHudButtonLayout(id, settings, 800, 420);

    dragRef.current = {
      id,
      pointerId: e.pointerId,
      offsetXPct: cur.xPct - ptr.xPct,
      offsetYPct: cur.yPct - ptr.yPct,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const box = previewRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const ptr = clientPointToHudPct(e.clientX, e.clientY, rect, isPortrait);
    updateSingleButton(drag.id, {
      xPct: Math.round((ptr.xPct + drag.offsetXPct) * 10) / 10,
      yPct: Math.round((ptr.yPct + drag.offsetYPct) * 10) / 10,
    });
  };

  const handlePreviewPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const renderMiniIcon = (id: HudButtonId, sizePx: number) => {
    const iconPx = Math.max(10, Math.round(sizePx * 0.36));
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

  const visibleButtonIds = getVisibleHudButtonIds(settings.movementMode);
  const safeSelectedBtn: HudButtonId = visibleButtonIds.includes(selectedBtn)
    ? selectedBtn
    : visibleButtonIds[0];

  const switchMovementMode = (mode: MovementControlMode) => {
    onChange({ ...settings, movementMode: mode });
    if (mode === 'joystick') {
      setSelectedBtn('joystick');
    } else if (selectedBtn === 'joystick') {
      setSelectedBtn('KeyW');
    }
  };

  const selectedLayout = resolveHudButtonLayout(safeSelectedBtn, settings, 800, 420);
  const selectedDefault = getDefaultButtonPosition(safeSelectedBtn, settings, 800, 420);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04070c]/90 p-2.5 sm:p-4">
      <div className="w-full max-w-4xl max-h-[94%] flex flex-col rounded-xl border border-emerald-700/70 bg-[#080e16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#05090f] px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 font-mono text-xs font-bold text-slate-200 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <Sliders className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <div className="font-mono text-xs sm:text-sm font-bold text-slate-100">
                PENGATURAN FPS, GRAFIK &amp; KONTROL
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] text-slate-400">
                Optimalkan FPS agar bebas lag, kualitas grafik 3D, posisi tombol, &amp; gyro
              </div>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 p-1.5 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Settings Tab Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#070c14] px-4 py-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('graphics')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'graphics'
                ? 'border-amber-400 bg-amber-400 text-slate-950'
                : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>FPS &amp; Grafik</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'general'
                ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Ukuran &amp; Gyro</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('positions')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'positions'
                ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            <span>Kedudukan Setiap Tombol</span>
          </button>
        </div>

        {activeTab === 'graphics' ? (
          /* Tab 0: FPS & Graphics Settings */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left Column: Quality Presets + FPS Limiter */}
            <div className="space-y-4">
              {/* Quick Graphics Presets */}
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                    <Monitor className="w-4 h-4" /> PRESET KUALITAS GRAFIK
                  </span>
                  <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                    {graphics.preset === 'low'
                      ? 'Ringan'
                      : graphics.preset === 'medium'
                      ? 'Seimbang'
                      : graphics.preset === 'high'
                      ? 'Tinggi'
                      : 'Kustom'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  {(
                    [
                      {
                        id: 'low' as Exclude<GraphicsPreset, 'custom'>,
                        title: 'Ringan',
                        desc: 'Anti-Lag',
                      },
                      {
                        id: 'medium' as Exclude<GraphicsPreset, 'custom'>,
                        title: 'Seimbang',
                        desc: 'Lancar 60Hz',
                      },
                      {
                        id: 'high' as Exclude<GraphicsPreset, 'custom'>,
                        title: 'Tinggi',
                        desc: 'HD + Bloom',
                      },
                    ] as const
                  ).map((p) => {
                    const active = graphics.preset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          onGraphicsChange({
                            ...graphics,
                            ...GRAPHICS_PRESETS[p.id],
                            targetFps: p.id === 'low' ? 30 : graphics.targetFps,
                          })
                        }
                        className={`rounded-lg border px-2.5 py-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="font-bold">{p.title}</div>
                        <div className="text-[10px] text-slate-400">{p.desc}</div>
                      </button>
                    );
                  })}
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Pilih <strong className="text-emerald-300">Ringan (Anti-Lag)</strong> jika
                  game terasa patah-patah di HP atau laptop spek rendah.
                </p>
              </div>

              {/* Target FPS Cap & Live Counter Toggle */}
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-400">
                    <Gauge className="w-4 h-4" /> BATAS TARGET FPS
                  </span>
                  <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                    {currentFps > 0 ? `LIVE: ${currentFps} FPS` : 'SIAP'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px]">
                  {(
                    [
                      { val: 30 as FpsLimitOption, label: '30 FPS', sub: 'Hemat' },
                      { val: 45 as FpsLimitOption, label: '45 FPS', sub: 'Stabil' },
                      { val: 60 as FpsLimitOption, label: '60 FPS', sub: 'Mulus' },
                      { val: 0 as FpsLimitOption, label: 'Maks', sub: 'Auto' },
                    ] as const
                  ).map((opt) => {
                    const active = graphics.targetFps === opt.val;
                    return (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          onGraphicsChange({ ...graphics, targetFps: opt.val })
                        }
                        className={`rounded-lg border px-2 py-2 text-center cursor-pointer transition-colors ${
                          active
                            ? 'border-emerald-500 bg-emerald-950/70 text-emerald-200 font-bold'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <div>{opt.label}</div>
                        <div className="text-[9px] text-slate-400 font-normal">
                          {opt.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between rounded border border-slate-800/80 bg-[#03060b] px-3 py-2">
                  <span className="font-mono text-[11px] text-slate-300">
                    Tampilkan Penghitung FPS di Layar
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onGraphicsChange({ ...graphics, showFps: !graphics.showFps })
                    }
                    className={`rounded border px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                      graphics.showFps
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {graphics.showFps ? 'TAMPIL' : 'SEMBUNYI'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Fine-grained Graphics Sliders & Toggles */}
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-400">
                    <Sparkles className="w-4 h-4" /> DETAIL GRAFIK 3D
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    Perubahan langsung aktif
                  </span>
                </div>

                {/* Render Resolution Scale */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-300">Skala Resolusi Render</span>
                    <span className="font-bold text-cyan-300 tabular-nums">
                      {Math.round(graphics.resolutionScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={1.5}
                    step={0.1}
                    value={graphics.resolutionScale}
                    onChange={(e) =>
                      onGraphicsChange({
                        ...graphics,
                        preset: 'custom',
                        resolutionScale: Number(e.target.value),
                      })
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>50% (Ringan)</span>
                    <span>100% (Normal)</span>
                    <span>150% (Tajam)</span>
                  </div>
                </div>

                {/* Shadows */}
                <div className="space-y-1.5">
                  <div className="font-mono text-[11px] text-slate-300">
                    Bayangan Dinamis (Shadows)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                    {(
                      [
                        { val: 'off' as ShadowQuality, label: 'Mati (Cepat)' },
                        { val: 'low' as ShadowQuality, label: 'Sedang' },
                        { val: 'high' as ShadowQuality, label: 'Tinggi' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.val}
                        type="button"
                        onClick={() =>
                          onGraphicsChange({
                            ...graphics,
                            preset: 'custom',
                            shadows: s.val,
                          })
                        }
                        className={`rounded border py-1.5 cursor-pointer transition-colors ${
                          graphics.shadows === s.val
                            ? 'border-cyan-400 bg-cyan-950/70 text-cyan-200 font-bold'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bloom & Particles Toggles */}
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      onGraphicsChange({
                        ...graphics,
                        preset: 'custom',
                        bloom: !graphics.bloom,
                      })
                    }
                    className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                      graphics.bloom
                        ? 'border-amber-400/80 bg-amber-950/60 text-amber-200 font-bold'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div>Efek Bloom</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      {graphics.bloom ? 'Aktif (Berat)' : 'Mati (Cepat)'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onGraphicsChange({
                        ...graphics,
                        preset: 'custom',
                        particles: !graphics.particles,
                      })
                    }
                    className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                      graphics.particles
                        ? 'border-emerald-500/80 bg-emerald-950/60 text-emerald-200 font-bold'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div>Partikel Debu</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      {graphics.particles ? 'Aktif' : 'Mati'}
                    </div>
                  </button>
                </div>

                {/* View Distance */}
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                    <Eye className="w-3.5 h-3.5 text-slate-400" />
                    <span>Jarak Pandang (Draw Distance)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                    {(
                      [
                        { val: 'near' as ViewDistanceOption, label: 'Dekat' },
                        { val: 'medium' as ViewDistanceOption, label: 'Sedang' },
                        { val: 'far' as ViewDistanceOption, label: 'Jauh' },
                      ] as const
                    ).map((vd) => (
                      <button
                        key={vd.val}
                        type="button"
                        onClick={() =>
                          onGraphicsChange({
                            ...graphics,
                            preset: 'custom',
                            viewDistance: vd.val,
                          })
                        }
                        className={`rounded border py-1.5 cursor-pointer transition-colors ${
                          graphics.viewDistance === vd.val
                            ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200 font-bold'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        {vd.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onGraphicsChange({ ...DEFAULT_GRAPHICS_SETTINGS })}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2.5 font-mono text-xs text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Grafik</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2.5 font-mono text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  SIMPAN &amp; TUTUP
                </button>
              </div>
            </div>
          </div>
        ) : activeTab === 'general' ? (
          /* Tab 1: General Size, Sensitivity & Gyro */
          <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left Column: Movement Mode + Button Size + Touch/Mouse Sensitivity */}
            <div className="space-y-4">
              {/* Camera Mode: Third-Person (Steady) vs First-Person (Player Eyes) */}
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-400">
                    <Video className="w-4 h-4" /> MODE KAMERA [V]
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                    {settings.cameraMode === 'first_person' ? 'Mata Player (FPS)' : 'Kamera Luar (TPS)'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => onChange({ ...settings, cameraMode: 'third_person' as CameraMode })}
                    className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                      settings.cameraMode === 'third_person'
                        ? 'border-cyan-400 bg-cyan-950/70 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Kamera Luar</div>
                    <div className="text-[10px] text-slate-400">Diam saat jalan, geser untuk putar</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...settings, cameraMode: 'first_person' as CameraMode })}
                    className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                      settings.cameraMode === 'first_person'
                        ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Mata Player</div>
                    <div className="text-[10px] text-slate-400">Pandangan langsung (FPS)</div>
                  </button>
                </div>
              </div>

              {/* Movement Control Mode: D-Pad vs 360° Analog Joystick */}
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-400">
                    <CircleDot className="w-4 h-4" /> TIPE KONTROL GERAK
                  </span>
                  <span className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                    {settings.movementMode === 'joystick' ? 'Joystick 360°' : 'Tombol D-Pad'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => switchMovementMode('dpad')}
                    className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                      settings.movementMode === 'dpad'
                        ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Tombol D-Pad</div>
                    <div className="text-[10px] text-slate-400">Tombol W / A / S / D</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMovementMode('joystick')}
                    className={`rounded-lg border px-3 py-2 text-left cursor-pointer transition-colors ${
                      settings.movementMode === 'joystick'
                        ? 'border-cyan-400 bg-cyan-950/70 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="font-bold">Joystick Analog</div>
                    <div className="text-[10px] text-slate-400">Stik bebas 360°</div>
                  </button>
                </div>
              </div>

              {/* Movement Button Size */}
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-400">
                    <Gamepad2 className="w-4 h-4" /> BESAR TOMBOL / JOYSTICK
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-100 tabular-nums">
                    {buttonScalePct}%
                  </span>
                </div>

                <input
                  type="range"
                  min={MIN_BUTTON_SCALE}
                  max={MAX_BUTTON_SCALE}
                  step={0.05}
                  value={settings.buttonScale}
                  onChange={(e) => applyGlobalButtonScale(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                  {[
                    { label: 'Kecil (80%)', val: 0.8 },
                    { label: 'Normal (100%)', val: 1.0 },
                    { label: 'Besar (160%)', val: 1.6 },
                    { label: 'Penuh (230%)', val: 2.3 },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => applyGlobalButtonScale(preset.val)}
                      className={`rounded border px-2 py-1.5 cursor-pointer transition-colors ${
                        Math.abs(settings.buttonScale - preset.val) < 0.04
                          ? 'border-emerald-500 bg-emerald-950/70 text-emerald-200 font-bold'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('positions')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-600/80 bg-cyan-950/70 hover:bg-cyan-900 px-3 py-2 font-mono text-[11px] font-bold text-cyan-200 cursor-pointer transition-colors"
                  >
                    <Move className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Atur Posisi di Sini</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenLayoutEditor}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-600/70 bg-emerald-950/60 hover:bg-emerald-900 px-3 py-2 font-mono text-[11px] font-bold text-emerald-200 cursor-pointer transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Geser Layar Penuh</span>
                  </button>
                </div>

                {/* Live Size Preview */}
                <div className="flex items-center justify-between rounded border border-slate-800/80 bg-[#03060b] px-3 py-2">
                  <span className="font-mono text-[11px] text-slate-400">
                    Pratinjau ({previewBtnSize}px):
                  </span>
                  {settings.movementMode === 'joystick' ? (
                    <div
                      style={{
                        width: Math.min(92, Math.round(previewBtnSize * 1.15)),
                        height: Math.min(92, Math.round(previewBtnSize * 1.15)),
                      }}
                      className="rounded-full border-2 border-cyan-500/70 bg-[#0b1520] flex items-center justify-center transition-all"
                    >
                      <div className="w-5 h-5 rounded-full border border-emerald-400 bg-emerald-500/40" />
                    </div>
                  ) : (
                    <div
                      style={{ width: previewBtnSize, height: previewBtnSize }}
                      className="rounded-xl border border-emerald-500/70 bg-[#0b1520] text-emerald-300 font-mono text-xs font-bold flex items-center justify-center transition-all"
                    >
                      W
                    </div>
                  )}
                </div>
              </div>

              {/* Look Sensitivity */}
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-400">
                    <MousePointer2 className="w-4 h-4" /> SENSITIVITAS KAMERA
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-100 tabular-nums">
                    {settings.lookSensitivity.toFixed(1)}x
                  </span>
                </div>

                <input
                  type="range"
                  min={0.4}
                  max={2.5}
                  step={0.1}
                  value={settings.lookSensitivity}
                  onChange={(e) =>
                    onChange({ ...settings, lookSensitivity: Number(e.target.value) })
                  }
                  className="w-full accent-cyan-400 cursor-pointer"
                />

                <div className="flex justify-between font-mono text-[10px] text-slate-400">
                  <span>Pelan (0.4x)</span>
                  <span>Standar (1.0x)</span>
                  <span>Cepat (2.5x)</span>
                </div>
              </div>
            </div>

            {/* Right Column: Gyroscope Settings */}
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
                    <Compass className="w-4 h-4" /> GYROSCOPE (KONTROL GERAK HP)
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleGyro}
                    className={`rounded-lg border px-3 py-1 font-mono text-xs font-bold cursor-pointer transition-colors ${
                      settings.gyroEnabled
                        ? 'border-emerald-500 bg-emerald-500 text-slate-950'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.gyroEnabled ? 'AKTIF' : 'NONAKTIF'}
                  </button>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Putar atau miringkan HP dalam mode landskap untuk menggerakkan kamera 3D
                  tanpa harus menggeser layar.
                </p>

                {gyroNotice && (
                  <div className="rounded border border-cyan-800/70 bg-cyan-950/50 px-2.5 py-1.5 font-mono text-[11px] text-cyan-200">
                    {gyroNotice}
                  </div>
                )}

                {/* Gyro Sensitivity */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-slate-300">
                      Sensitivitas Gyro
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {settings.gyroSensitivity.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={2.5}
                    step={0.1}
                    disabled={!settings.gyroEnabled}
                    value={settings.gyroSensitivity}
                    onChange={(e) =>
                      onChange({ ...settings, gyroSensitivity: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400 cursor-pointer disabled:opacity-40"
                  />
                </div>

                {/* Invert Gyro Y + Recenter */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!settings.gyroEnabled}
                    onClick={() =>
                      onChange({ ...settings, gyroInvertY: !settings.gyroInvertY })
                    }
                    className={`flex-1 rounded-lg border px-2.5 py-2 font-mono text-[11px] cursor-pointer disabled:opacity-40 transition-colors ${
                      settings.gyroInvertY
                        ? 'border-amber-500/70 bg-amber-950/70 text-amber-200 font-bold'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    Balik Sumbu Y: {settings.gyroInvertY ? 'YA' : 'TIDAK'}
                  </button>

                  <button
                    type="button"
                    onClick={onRecenterGyro}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-700/70 bg-cyan-950/70 hover:bg-cyan-900 px-3 py-2 font-mono text-[11px] font-bold text-cyan-200 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Kalibrasi Kamera</span>
                  </button>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onChange({ ...DEFAULT_CONTROL_SETTINGS, buttonLayout: {} })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3.5 py-2.5 font-mono text-xs text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Default</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2.5 font-mono text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  SIMPAN &amp; TUTUP
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Tab 2: Per-Button Position & Size Editor directly inside Settings */
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4">
            {/* Left 7 cols: Interactive Mini-Screen Drag Preview */}
            <div className="sm:col-span-7 flex flex-col gap-2 min-h-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-cyan-300 truncate">
                  SERET TOMBOL DI SKRIN PRATINJAU
                </span>
                <button
                  type="button"
                  onClick={onOpenLayoutEditor}
                  className="inline-flex items-center gap-1 rounded border border-emerald-600/70 bg-emerald-950/70 hover:bg-emerald-900 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200 cursor-pointer shrink-0"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Atur di Skrin Penuh</span>
                </button>
              </div>

              <div
                ref={previewRef}
                className="relative w-full aspect-[16/9] max-h-[215px] sm:max-h-[260px] rounded-xl border-2 border-slate-700 bg-[#04080e] overflow-hidden select-none touch-none"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(51,65,85,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(51,65,85,0.22) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                }}
              >
                {/* Faint reference HUD zones */}
                <div className="pointer-events-none absolute top-2 left-2 w-14 h-6 rounded border border-slate-700/50 bg-slate-900/40" />
                <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 w-16 h-6 rounded border border-emerald-800/40 bg-emerald-950/30" />
                <div className="pointer-events-none absolute top-2 right-2 w-20 h-5 rounded border border-slate-700/50 bg-slate-900/40" />

                {visibleButtonIds.map((id) => {
                  const lay = resolveHudButtonLayout(id, settings, 800, 420);
                  const isSel = safeSelectedBtn === id;
                  const meta = HUD_BUTTON_META[id];
                  const miniPx = Math.max(20, Math.round(lay.sizePx * 0.48));
                  const isJoystick = id === 'joystick';

                  return (
                    <button
                      key={id}
                      type="button"
                      onPointerDown={(e) => handlePreviewPointerDown(id, e)}
                      onPointerMove={handlePreviewPointerMove}
                      onPointerUp={handlePreviewPointerEnd}
                      onPointerCancel={handlePreviewPointerEnd}
                      style={{
                        left: `${lay.xPct}%`,
                        top: `${lay.yPct}%`,
                        width: miniPx,
                        height: miniPx,
                        transform: 'translate(-50%, -50%)',
                        fontSize: Math.max(7, Math.round(miniPx * (isJoystick ? 0.14 : 0.22))),
                      }}
                      className={`absolute border-2 flex flex-col items-center justify-center font-mono font-bold shadow-lg cursor-grab active:cursor-grabbing touch-none select-none transition-colors ${
                        isJoystick ? 'rounded-full' : 'rounded-lg'
                      } ${
                        isSel
                          ? 'z-20 border-amber-400 bg-emerald-900/95 text-amber-200 ring-2 ring-amber-400/50'
                          : meta.group === 'move'
                          ? 'z-10 border-emerald-500/80 bg-[#0b1522]/90 text-slate-100'
                          : 'z-10 border-cyan-500/80 bg-[#091824]/90 text-cyan-200'
                      }`}
                    >
                      {renderMiniIcon(id, isJoystick ? Math.round(miniPx * 0.55) : miniPx)}
                      <span className="leading-none">
                        {isJoystick
                          ? 'STICK'
                          : meta.group === 'move'
                          ? id.replace('Key', '')
                          : meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="font-mono text-[10px] text-slate-400">
                Geser ikon di atas atau gunakan "Atur di Skrin Penuh" untuk geser langsung 1:1 di layar game.
              </div>
            </div>

            {/* Right 5 cols: Button Picker + X/Y/Size Sliders */}
            <div className="sm:col-span-5 flex flex-col gap-2.5">
              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-emerald-400">
                    PILIH KONTROL
                  </span>
                  <div className="flex items-center gap-1 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => switchMovementMode('dpad')}
                      className={`rounded border px-2 py-0.5 cursor-pointer ${
                        settings.movementMode === 'dpad'
                          ? 'border-emerald-400 bg-emerald-500 text-slate-950 font-bold'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      D-Pad
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMovementMode('joystick')}
                      className={`rounded border px-2 py-0.5 cursor-pointer ${
                        settings.movementMode === 'joystick'
                          ? 'border-cyan-400 bg-cyan-500 text-slate-950 font-bold'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      Joystick
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {visibleButtonIds.map((id) => {
                    const active = safeSelectedBtn === id;
                    const shortName =
                      id === 'joystick'
                        ? 'STICK'
                        : HUD_BUTTON_META[id].group === 'move'
                        ? id.replace('Key', '')
                        : HUD_BUTTON_META[id].label;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedBtn(id)}
                        className={`rounded-lg border py-1.5 font-mono text-[11px] font-bold cursor-pointer transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        {shortName}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="font-mono text-xs font-bold text-amber-300">
                    {HUD_BUTTON_META[safeSelectedBtn].label}
                  </span>
                  <button
                    type="button"
                    onClick={() => resetSingleButton(safeSelectedBtn)}
                    className="font-mono text-[10px] text-slate-400 hover:text-emerald-300 underline cursor-pointer"
                  >
                    Reset Tombol Ini
                  </button>
                </div>

                {/* X Position */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-300">Posisi Kiri ↔ Kanan (X)</span>
                    <span className="text-cyan-300 font-bold tabular-nums">
                      {Math.round(selectedLayout.xPct)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={96}
                    step={0.5}
                    value={selectedLayout.xPct}
                    onChange={(e) =>
                      updateSingleButton(safeSelectedBtn, { xPct: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                {/* Y Position */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-300">Posisi Atas ↕ Bawah (Y)</span>
                    <span className="text-cyan-300 font-bold tabular-nums">
                      {Math.round(selectedLayout.yPct)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={96}
                    step={0.5}
                    value={selectedLayout.yPct}
                    onChange={(e) =>
                      updateSingleButton(safeSelectedBtn, { yPct: Number(e.target.value) })
                    }
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                {/* Individual Size */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-slate-300">Besar Kontrol Ini</span>
                    <span className="text-emerald-300 font-bold tabular-nums">
                      {Math.round(selectedLayout.scale * 100)}% ({selectedLayout.sizePx}px)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={MIN_BUTTON_SCALE}
                    max={MAX_BUTTON_SCALE}
                    step={0.05}
                    value={selectedLayout.scale}
                    onChange={(e) =>
                      updateSingleButton(safeSelectedBtn, { scale: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>

                <div className="font-mono text-[10px] text-slate-500">
                  Default posisi: X {Math.round(selectedDefault.xPct)}% · Y{' '}
                  {Math.round(selectedDefault.yPct)}%
                </div>
              </div>

              <div className="flex items-center gap-2 mt-auto">
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...settings,
                      buttonLayout: {},
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2.5 font-mono text-xs text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Semua Posisi</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2.5 font-mono text-xs font-extrabold text-slate-950 cursor-pointer"
                >
                  SIMPAN &amp; TUTUP
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
