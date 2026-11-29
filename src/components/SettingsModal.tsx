import React, { useState } from 'react';
import {
  ArrowLeft,
  Compass,
  Crosshair,
  Gamepad2,
  MousePointer2,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { ControlSettings, DEFAULT_CONTROL_SETTINGS } from '../game/types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ControlSettings;
  onChange: (next: ControlSettings) => void;
  onRecenterGyro: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onChange,
  onRecenterGyro,
}) => {
  const [gyroNotice, setGyroNotice] = useState<string | null>(null);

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

  const previewBtnSize = Math.round(44 * settings.buttonScale);
  const buttonScalePct = Math.round(settings.buttonScale * 100);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04070c]/90 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92%] flex flex-col rounded-xl border border-emerald-700/70 bg-[#080e16] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#05090f] px-4 py-3 shrink-0">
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
                PENGATURAN KONTROL &amp; GYROSCOPE
              </div>
              <div className="font-mono text-[11px] text-slate-400">
                Atur ukuran tombol gerak, sensitivitas kamera, dan sensor gyro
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

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Left Column: Button Size + Touch/Mouse Sensitivity */}
          <div className="space-y-4">
            {/* Movement Button Size */}
            <div className="rounded-lg border border-slate-800 bg-[#050a10] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-400">
                  <Gamepad2 className="w-4 h-4" /> BESAR TOMBOL GERAK
                </span>
                <span className="font-mono text-xs font-bold text-slate-100 tabular-nums">
                  {buttonScalePct}%
                </span>
              </div>

              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={settings.buttonScale}
                onChange={(e) =>
                  onChange({ ...settings, buttonScale: Number(e.target.value) })
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />

              <div className="flex items-center gap-2 font-mono text-[11px]">
                {[
                  { label: 'Kecil (80%)', val: 0.8 },
                  { label: 'Normal (100%)', val: 1.0 },
                  { label: 'Besar (130%)', val: 1.3 },
                ].map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => onChange({ ...settings, buttonScale: preset.val })}
                    className={`flex-1 rounded border px-2 py-1 cursor-pointer transition-colors ${
                      Math.abs(settings.buttonScale - preset.val) < 0.03
                        ? 'border-emerald-500 bg-emerald-950/70 text-emerald-200 font-bold'
                        : 'border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Live Size Preview */}
              <div className="flex items-center justify-between rounded border border-slate-800/80 bg-[#03060b] px-3 py-2">
                <span className="font-mono text-[11px] text-slate-400">
                  Pratinjau ukuran tombol:
                </span>
                <div
                  style={{ width: previewBtnSize, height: previewBtnSize }}
                  className="rounded-xl border border-emerald-500/70 bg-[#0b1520] text-emerald-300 font-mono text-xs font-bold flex items-center justify-center transition-all"
                >
                  W
                </div>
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
                onClick={() => onChange({ ...DEFAULT_CONTROL_SETTINGS })}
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
      </div>
    </div>
  );
};
