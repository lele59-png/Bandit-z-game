import React from 'react';
import { ArrowLeft, Award, Play, RotateCcw, Skull, Sliders } from 'lucide-react';

interface ModalProps {
  score: number;
  clearedCount: number;
  onResume?: () => void;
  onOpenSettings?: () => void;
  onRetry: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<ModalProps> = ({
  score,
  clearedCount,
  onResume,
  onOpenSettings,
  onRetry,
  onTitle,
}) => (
  <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#04070c]/80 p-4">
    <div className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0b111a] p-6 shadow-2xl space-y-5">
      <div>
        <div className="font-mono text-xs text-cyan-400 tracking-wider">SISTEM DIJEDA</div>
        <h2 className="text-2xl font-extrabold text-slate-100 mt-1">Operasi Ditangguhkan</h2>
      </div>

      <div className="grid grid-cols-2 gap-3 font-mono text-xs">
        <div className="rounded-lg border border-slate-800 bg-[#070b12] p-3">
          <div className="text-slate-400">NODE SELESAI</div>
          <div className="text-lg font-bold text-emerald-400 tabular-nums mt-0.5">
            {clearedCount} / 34
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b12] p-3">
          <div className="text-slate-400">SKOR TOTAL</div>
          <div className="text-lg font-bold text-amber-300 tabular-nums mt-0.5">{score}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {onResume && (
          <button
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 font-mono text-sm font-bold text-slate-950 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>LANJUTKAN [ESC]</span>
          </button>
        )}
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-cyan-600/70 bg-cyan-950/70 hover:bg-cyan-900 px-4 py-2.5 font-mono text-sm font-bold text-cyan-200 cursor-pointer"
          >
            <Sliders className="w-4 h-4" />
            <span>PENGATURAN FPS, GRAFIK &amp; KONTROL</span>
          </button>
        )}
        <button
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-4 py-2.5 font-mono text-sm text-slate-200 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>ULANGI SEKTOR INI</span>
        </button>
        <button
          onClick={onTitle}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-4 py-2 font-mono text-xs text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>KEMBALI KE MENU UTAMA</span>
        </button>
      </div>
    </div>
  </div>
);

export const GameOverModal: React.FC<ModalProps> = ({
  score,
  clearedCount,
  onRetry,
  onTitle,
}) => (
  <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090306]/85 p-4">
    <div className="w-full max-w-md rounded-xl border border-rose-800/80 bg-[#12080c] p-6 shadow-2xl space-y-5">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-400">
          <Skull className="w-6 h-6" />
        </div>
        <div>
          <div className="font-mono text-xs text-rose-400 tracking-wider">KONEKSI TERPUTUS</div>
          <h2 className="text-2xl font-extrabold text-slate-100">Integritas Habis</h2>
        </div>
      </div>

      <p className="text-sm text-slate-300">
        Operative dilumpuhkan oleh sistem pertahanan Citadel. Progres level terminal kamu tetap aman—coba infiltrasi ulang sektor ini!
      </p>

      <div className="grid grid-cols-2 gap-3 font-mono text-xs">
        <div className="rounded-lg border border-rose-900/50 bg-[#0b0508] p-3">
          <div className="text-slate-400">NODE SELESAI</div>
          <div className="text-lg font-bold text-emerald-400 tabular-nums">{clearedCount} / 34</div>
        </div>
        <div className="rounded-lg border border-rose-900/50 bg-[#0b0508] p-3">
          <div className="text-slate-400">SKOR</div>
          <div className="text-lg font-bold text-amber-300 tabular-nums">{score}</div>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-500 hover:bg-rose-400 px-4 py-2.5 font-mono text-sm font-bold text-slate-950 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>REBOOT OPERATIVE</span>
        </button>
        <button
          onClick={onTitle}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 hover:bg-slate-800 px-4 py-2 font-mono text-xs text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>KEMBALI KE MENU UTAMA</span>
        </button>
      </div>
    </div>
  </div>
);

export const VictoryModal: React.FC<ModalProps> = ({
  score,
  clearedCount,
  onRetry,
  onTitle,
}) => (
  <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#030b08]/85 p-4">
    <div className="w-full max-w-lg rounded-xl border border-emerald-600/80 bg-[#071510] p-6 shadow-2xl space-y-5">
      <div className="flex items-center gap-3">
        <div className="p-3 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-400">
          <Award className="w-7 h-7" />
        </div>
        <div>
          <div className="font-mono text-xs text-emerald-400 tracking-wider">
            BANDIT 00 → 34 TAMAT!
          </div>
          <h2 className="text-2xl font-extrabold text-slate-100">
            CITADEL ROOT MASTERED
          </h2>
        </div>
      </div>

      <p className="text-sm text-slate-200 leading-relaxed">
        Luar biasa! Kamu berhasil menaklukkan seluruh 34 tantangan OverTheWire Bandit mulai dari
        membaca file dasar hingga Git forensics, UpperShell escape, dan mendekripsi inti Bandit 34!
      </p>

      <div className="grid grid-cols-2 gap-3 font-mono text-xs">
        <div className="rounded-lg border border-emerald-900/60 bg-[#040d0a] p-3">
          <div className="text-slate-400">TOTAL NODE</div>
          <div className="text-xl font-bold text-emerald-400 tabular-nums">{clearedCount} / 34</div>
        </div>
        <div className="rounded-lg border border-emerald-900/60 bg-[#040d0a] p-3">
          <div className="text-slate-400">SKOR AKHIR</div>
          <div className="text-xl font-bold text-amber-300 tabular-nums">{score}</div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          onClick={onRetry}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 font-mono text-sm font-bold text-slate-950 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>MAIN ULANG</span>
        </button>
        <button
          onClick={onTitle}
          className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2.5 font-mono text-sm text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>MENU UTAMA</span>
        </button>
      </div>
    </div>
  </div>
);
