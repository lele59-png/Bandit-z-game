import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Terminal as TerminalIcon,
  X,
} from 'lucide-react';
import banditZIcon from '../assets/images/bandit_z_icon_1795989854924.jpg';
import { audio } from '../game/audio';
import {
  BANDIT_LEVELS,
  getLevelData,
  getLevelSolution,
  getSectorForLevel,
} from '../game/banditLevels';
import { BanditShellSession, TerminalLine } from '../game/shellEngine';

interface LaptopTerminalProps {
  level: number;
  clearedLevels: number[];
  onClose: () => void;
  onSolved: (level: number) => void;
}

export const LaptopTerminal: React.FC<LaptopTerminalProps> = ({
  level,
  clearedLevels,
  onClose,
  onSolved,
}) => {
  const levelData = useMemo(() => getLevelData(level), [level]);
  const levelSolution = useMemo(() => getLevelSolution(level), [level]);
  const sectorData = useMemo(() => getSectorForLevel(level), [level]);

  const sessionRef = useRef<BanditShellSession>(new BanditShellSession(levelData));
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const [prompt, setPrompt] = useState('');
  const [revealedHints, setRevealedHints] = useState<number>(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showAnswerBook, setShowAnswerBook] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const solvedSentRef = useRef<boolean>(false);
  const solveTimerRef = useRef<number | null>(null);

  const handleCopyText = async (text: string, tag: string) => {
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {
      // Fallback below
    }
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedId(tag);
      window.setTimeout(() => setCopiedId((prev) => (prev === tag ? null : prev)), 1500);
    }
  };

  // Re-initialize shell session whenever target level changes
  useEffect(() => {
    if (solveTimerRef.current !== null) {
      window.clearTimeout(solveTimerRef.current);
      solveTimerRef.current = null;
    }
    solvedSentRef.current = false;
    const sess = new BanditShellSession(levelData);
    sessionRef.current = sess;
    setPrompt(sess.getPrompt());
    setRevealedHints(0);
    setShowAnswer(false);
    setPasswordInput('');
    setAuthError('');
    setLines([
      {
        id: 1,
        kind: 'system',
        text: `=== TACTICAL CYBER-LAPTOP // OTW BANDIT NODE ${String(level).padStart(2, '0')} ===`,
      },
      {
        id: 2,
        kind: 'info',
        text: `Terhubung ke ssh bandit${level}@bandit.labs.overthewire.org -p 2220`,
      },
      {
        id: 3,
        kind: 'output',
        text: `Misi: ${levelData.goalId}. Ketik \`help\`, \`mission\`, atau \`hint\` jika butuh bantuan.`,
      },
    ]);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(focusTimer);
      if (solveTimerRef.current !== null) {
        window.clearTimeout(solveTimerRef.current);
        solveTimerRef.current = null;
      }
    };
  }, [level, levelData]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const appendLines = (newLines: Omit<TerminalLine, 'id'>[]) => {
    setLines((prev) => {
      let nextId = prev.length > 0 ? prev[prev.length - 1].id + 1 : 1;
      return [...prev, ...newLines.map((l) => ({ ...l, id: nextId++ }))];
    });
  };

  const handleRunCommand = (rawCmd: string) => {
    const sess = sessionRef.current;
    const curPrompt = sess.getPrompt();
    const res = sess.execute(rawCmd);

    if (res.clearScreen) {
      setLines([]);
    } else {
      appendLines([
        { kind: 'input', text: `${curPrompt} ${rawCmd}` },
        ...res.lines,
      ]);
    }

    setPrompt(sess.getPrompt());
    if (rawCmd.trim()) {
      setHistory((prev) => [rawCmd, ...prev.slice(0, 49)]);
      setHistIdx(-1);
    }

    if (res.solvedPassword) {
      if (!solvedSentRef.current) {
        solvedSentRef.current = true;
        audio.playAccessGranted();
        solveTimerRef.current = window.setTimeout(() => {
          solveTimerRef.current = null;
          onSolved(level);
        }, 480);
      }
    } else if (res.lines.some((l) => l.kind === 'error')) {
      audio.playError();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const cmd = input;
      setInput('');
      handleRunCommand(cmd);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length > 0) {
        const nextIdx = Math.min(history.length - 1, histIdx + 1);
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx > 0) {
        const nextIdx = histIdx - 1;
        setHistIdx(nextIdx);
        setInput(history[nextIdx]);
      } else {
        setHistIdx(-1);
        setInput('');
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const candidates = sessionRef.current.getAutocompleteCandidates(input);
      if (candidates.length === 1) {
        const parts = input.split(/\s+/);
        parts[parts.length - 1] = candidates[0];
        setInput(parts.join(' '));
      } else if (candidates.length > 1) {
        appendLines([{ kind: 'info', text: candidates.join('   ') }]);
      }
      return;
    }

    if (e.key.length === 1) {
      audio.playKeyClick();
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (solvedSentRef.current) return;
    const attempt = passwordInput.trim();
    if (!attempt) return;
    if (attempt === levelData.password) {
      solvedSentRef.current = true;
      setAuthError('');
      audio.playAccessGranted();
      appendLines([
        { kind: 'success', text: `AUTENTIKASI BERHASIL! Membuka akses ke Bandit ${String(level + 1).padStart(2, '0')}...` },
      ]);
      solveTimerRef.current = window.setTimeout(() => {
        solveTimerRef.current = null;
        onSolved(level);
      }, 450);
    } else {
      audio.playError();
      setAuthError('Password salah. Periksa output terminal di sebelah kiri.');
    }
  };

  const isCleared = clearedLevels.includes(level);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#03060a]/80 p-2 sm:p-4">
      {/* Ruggedized Cyber-Laptop Frame */}
      <div className="flex flex-col w-full max-w-6xl h-[92%] max-h-[780px] rounded-xl border-2 border-slate-700 bg-[#0b1018] shadow-2xl overflow-hidden">
        {/* Laptop Top Bezel */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#121923] border-b border-slate-700/80">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono font-bold border border-slate-600 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali</span>
            </button>
            <img
              src={banditZIcon}
              alt="Bandit Z Hacking"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg border border-rose-500/60 bg-[#05080d] object-cover shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold tracking-wider text-emerald-400">
                  {sectorData.name}
                </span>
                {isCleared && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded">
                    <CheckCircle2 className="w-3 h-3" /> SELESAI
                  </span>
                )}
              </div>
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                {levelData.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAnswerBook((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                showAnswerBook
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>{showAnswerBook ? 'KEMBALI KE TERMINAL' : 'BUKU JAWAPAN (00–33)'}</span>
            </button>

            <button
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono border border-slate-600 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>TUTUP [ESC]</span>
            </button>
          </div>
        </div>

        {showAnswerBook ? (
          <div className="flex-1 overflow-y-auto terminal-scroll bg-[#070d14] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <h3 className="text-sm font-mono font-bold text-amber-300">
                  SENARAI LENGKAP JAWAPAN OVERTHEWIRE BANDIT (00 → 33)
                </h3>
                <p className="text-xs text-slate-400">
                  Rujukan langkah perintah Linux dan kata laluan bagi setiap level.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BANDIT_LEVELS.map((lvl) => {
                const sol = getLevelSolution(lvl.level);
                const isCurrent = lvl.level === level;
                return (
                  <div
                    key={lvl.level}
                    className={`rounded-lg border p-3 space-y-2 ${
                      isCurrent
                        ? 'border-emerald-500/70 bg-emerald-950/20'
                        : 'border-slate-800 bg-[#0b121c]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        {lvl.title}
                      </span>
                      {isCurrent && (
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordInput(lvl.password);
                            setAuthError('');
                            setShowAnswerBook(false);
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-[10px] font-mono font-bold text-slate-950 cursor-pointer"
                        >
                          Isi Level Ini
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">{sol.note}</p>
                    <div className="space-y-1">
                      {sol.steps.map((st, idx) => (
                        <div
                          key={idx}
                          className="px-2 py-1 rounded bg-[#050b08] border border-slate-800 font-mono text-[11px] text-emerald-300 break-all"
                        >
                          $ {st}
                        </div>
                      ))}
                    </div>
                    <div className="pt-1 text-[11px] font-mono text-amber-300 break-all">
                      Password: <span className="font-bold select-all">{lvl.password}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
        /* Laptop Main Dual-Pane Screen (Permanent Landscape Side-by-Side) */
        <div className="flex-1 flex flex-row min-h-0">
          {/* Left: Interactive Linux Bash Terminal */}
          <div
            className="flex-1 flex flex-col bg-[#050b08] min-h-0 border-r border-slate-800"
            onClick={() => {
              const sel = window.getSelection()?.toString();
              if (!sel) inputRef.current?.focus();
            }}
          >
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#0a140f] border-b border-emerald-900/50 text-[11px] font-mono text-emerald-500/80">
              <div className="flex items-center gap-2 truncate">
                <TerminalIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">bash — bandit{level}@bandit.labs.overthewire.org</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden lg:inline">Blok teks untuk salin · TAB: Autocomplete</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyText(lines.map((l) => l.text).join('\n'), 'all-log');
                  }}
                  className="inline-flex items-center gap-1 rounded border border-emerald-700/70 bg-emerald-950/70 hover:bg-emerald-900 px-2 py-0.5 text-[10px] font-mono text-emerald-200 cursor-pointer"
                  title="Salin semua isi terminal"
                >
                  {copiedId === 'all-log' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Salin Log</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-3.5 font-mono text-xs sm:text-sm leading-relaxed terminal-scroll space-y-1 select-text cursor-text"
            >
              {lines.map((line) => {
                const lineKey = `line-${line.id}`;
                return (
                  <div
                    key={line.id}
                    className="group flex items-start justify-between gap-2 rounded px-1 -mx-1 hover:bg-emerald-950/30"
                  >
                    <div
                      className={
                        line.kind === 'input'
                          ? 'text-slate-100 font-semibold whitespace-pre-wrap break-all select-text'
                          : line.kind === 'success'
                          ? 'text-emerald-400 font-semibold whitespace-pre-wrap break-all select-text'
                          : line.kind === 'error'
                          ? 'text-rose-400 whitespace-pre-wrap break-all select-text'
                          : line.kind === 'info'
                          ? 'text-cyan-300 whitespace-pre-wrap break-all select-text'
                          : line.kind === 'system'
                          ? 'text-amber-300 font-bold whitespace-pre-wrap break-all select-text'
                          : 'text-emerald-200/90 whitespace-pre-wrap break-all select-text'
                      }
                    >
                      {line.text}
                    </div>
                    {line.text.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopyText(line.text, lineKey);
                        }}
                        title="Salin baris ini"
                        aria-label="Salin baris ini"
                        className="opacity-70 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#08120d] hover:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 shrink-0 cursor-pointer select-none transition-opacity"
                      >
                        {copiedId === lineKey ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Prompt Input */}
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#08120d] border-t border-emerald-900/60 font-mono text-xs sm:text-sm">
              <span className="text-emerald-400 font-bold shrink-0">{prompt}</span>
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ketik perintah Linux (contoh: ls, cat readme, hint)..."
                spellCheck={false}
                autoComplete="off"
                className="flex-1 bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Right: Mission Briefing, Suggested Tools & Hints */}
          <div className="w-[260px] sm:w-[310px] lg:w-[360px] shrink-0 flex flex-col bg-[#0d141f] min-h-0 overflow-y-auto terminal-scroll p-3 sm:p-4 space-y-3 sm:space-y-4 select-text">
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-400 mb-1">
                Target Operasi
              </div>
              <p className="text-sm font-semibold text-slate-100">{levelData.goalId}</p>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                {levelData.briefing}
              </p>
            </div>

            {/* Quick Command Chips */}
            <div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                Referensi Perintah Level Ini
              </div>
              <div className="flex flex-wrap gap-1.5">
                {levelData.commandsSuggested.map((cmd, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (!cmd.includes('<')) {
                        setInput(cmd);
                        inputRef.current?.focus();
                      }
                    }}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-mono text-emerald-300 text-left cursor-pointer transition-colors"
                    title="Klik untuk menyalin ke input terminal"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>

            {/* Progressive 3-Tier Hints */}
            <div className="border border-slate-800 rounded-lg bg-[#090f18] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300">
                  <HelpCircle className="w-3.5 h-3.5" />
                  Petunjuk Taktis ({revealedHints}/3)
                </span>
                {revealedHints < 3 && (
                  <button
                    type="button"
                    onClick={() => setRevealedHints((h) => Math.min(3, h + 1))}
                    className="px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-mono cursor-pointer"
                  >
                    Buka Hint
                  </button>
                )}
              </div>
              {revealedHints === 0 ? (
                <p className="text-xs text-slate-500">
                  Klik "Buka Hint" atau ketik `hint` di terminal jika kesulitan.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {levelData.hints.slice(0, revealedHints).map((h, i) => (
                    <div
                      key={i}
                      className="text-xs text-amber-100/90 bg-amber-950/30 border border-amber-800/40 rounded p-2 font-mono"
                    >
                      {i + 1}. {h}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Jawapan Level Section */}
            <div className="border border-cyan-900/60 rounded-lg bg-[#07121a] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-cyan-300 font-bold">
                  <KeyRound className="w-3.5 h-3.5" />
                  Jawapan Level {String(level).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAnswer((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono cursor-pointer"
                >
                  {showAnswer ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showAnswer ? 'Tutup' : 'Tunjuk Jawapan'}</span>
                </button>
              </div>
              {!showAnswer ? (
                <p className="text-xs text-slate-400">
                  Klik "Tunjuk Jawapan" atau taip <code className="text-cyan-300">jawapan</code> di terminal.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-[11px] text-slate-300">{levelSolution.note}</p>
                  <div className="space-y-1">
                    {levelSolution.steps.map((step, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setInput(step);
                          inputRef.current?.focus();
                        }}
                        className="w-full text-left px-2 py-1 rounded bg-[#040a07] hover:bg-slate-800 border border-slate-800 font-mono text-[11px] text-emerald-300 break-all cursor-pointer"
                        title="Klik untuk salin ke terminal"
                      >
                        {i + 1}. {step}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded bg-[#040a07] border border-emerald-800/70 px-2 py-1.5">
                    <span className="font-mono text-[11px] text-amber-300 break-all select-all">
                      {levelData.password}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPasswordInput(levelData.password);
                        setAuthError('');
                      }}
                      className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-mono text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      Isi Password
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Password / SSH Auth Submission Box */}
            <form
              onSubmit={handlePasswordSubmit}
              className="mt-auto border border-emerald-800/60 rounded-lg bg-[#071510] p-3 space-y-2"
            >
              <label className="flex items-center gap-1.5 text-xs font-mono font-bold text-emerald-400">
                <KeyRound className="w-3.5 h-3.5" />
                {level === 33
                  ? 'SUBMIT MASTER ROOT KEY (TAMAT)'
                  : `AUTENTIKASI KE BANDIT ${String(level + 1).padStart(2, '0')}`}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setAuthError('');
                  }}
                  placeholder="Tempel password hasil temuan..."
                  spellCheck={false}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#040a07] border border-emerald-700/70 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs font-mono cursor-pointer transition-colors shrink-0"
                >
                  <span>SSH</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {authError && (
                <p className="text-[11px] font-mono text-rose-400">{authError}</p>
              )}
            </form>
          </div>
        </div>
        )}
      </div>
    </div>
  );
};
