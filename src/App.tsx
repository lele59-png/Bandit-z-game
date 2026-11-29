/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverModal, PauseModal, VictoryModal } from './components/GameModals';
import { LaptopTerminal } from './components/LaptopTerminal';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/GameEngine';
import { HudSnapshot, SaveProgress } from './game/types';

const SAVE_KEY = 'bandit_breach_3d_save_v1';

function loadSavedProgress(): SaveProgress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveProgress>;
      return {
        highestUnlockedLevel: parsed.highestUnlockedLevel ?? 0,
        clearedLevels: Array.isArray(parsed.clearedLevels) ? parsed.clearedLevels : [],
        score: parsed.score ?? 0,
        unlockedPasswords: parsed.unlockedPasswords ?? {},
      };
    }
  } catch {
    // Ignore storage parse error
  }
  return {
    highestUnlockedLevel: 0,
    clearedLevels: [],
    score: 0,
    unlockedPasswords: {},
  };
}

function tryLockLandscapeOrientation() {
  try {
    const orient = screen.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      orient.lock('landscape').catch(() => {});
    }
  } catch {
    // Orientation lock may not be supported without fullscreen
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const initialSave = useRef<SaveProgress>(loadSavedProgress());

  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    hp: 100,
    maxHp: 100,
    empCharge: 100,
    maxEmpCharge: 100,
    dashCooldown: 0,
    score: initialSave.current.score,
    currentSector: 1,
    activeLevel: initialSave.current.highestUnlockedLevel,
    highestUnlockedLevel: initialSave.current.highestUnlockedLevel,
    clearedLevels: initialSave.current.clearedLevels,
    nearbyNodeLevel: null,
    nearbyGateBlocked: false,
    statusMessage: '',
    muted: false,
  });

  const [terminalLevel, setTerminalLevel] = useState<number>(
    initialSave.current.highestUnlockedLevel
  );

  // Enforce permanent landscape container geometry when device/window is portrait
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  // Persist save progress whenever clearedLevels, highestUnlockedLevel, or score changes
  useEffect(() => {
    try {
      const data: SaveProgress = {
        highestUnlockedLevel: hud.highestUnlockedLevel,
        clearedLevels: hud.clearedLevels,
        score: hud.score,
        unlockedPasswords: {},
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota error
    }
  }, [hud.highestUnlockedLevel, hud.clearedLevels, hud.score]);

  // Mount Three.js engine once in isolated container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine(mountEl, initialSave.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onOpenTerminal: (lvl) => {
        setTerminalLevel(lvl);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    tryLockLandscapeOrientation();
    engineRef.current?.startNewGame();
  }, []);

  const handleSelectSector = useCallback((sectorId: number) => {
    tryLockLandscapeOrientation();
    engineRef.current?.jumpToSector(sectorId);
  }, []);

  const handleOpenTerminal = useCallback((lvl: number) => {
    setTerminalLevel(lvl);
    engineRef.current?.openTerminalMode(lvl);
  }, []);

  const handleCloseTerminal = useCallback(() => {
    engineRef.current?.closeTerminalMode();
  }, []);

  const handleLevelSolved = useCallback((lvl: number) => {
    engineRef.current?.markLevelSolved(lvl);
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!engineRef.current) return;
    engineRef.current.setMuted(!hud.muted);
  }, [hud.muted]);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleRetry = useCallback(() => {
    engineRef.current?.retrySector();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleUnlockAll = useCallback(() => {
    engineRef.current?.unlockAllProgress();
  }, []);

  const handleResetProgress = useCallback(() => {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // Ignore
    }
    engineRef.current?.resetProgress();
  }, []);

  const landscapeStyle: React.CSSProperties = isPortrait
    ? {
        position: 'fixed',
        top: '50%',
        left: '50%',
        width: '100dvh',
        height: '100dvw',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        transformOrigin: 'center center',
      }
    : {
        position: 'relative',
        width: '100vw',
        height: '100vh',
      };

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#05080d]">
      <div style={landscapeStyle} className="overflow-hidden bg-[#05080d]">
        {/* Isolated Three.js WebGL Mount Container */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {/* Title Screen */}
        {hud.phase === 'title' && (
          <TitleScreen
            highestUnlockedLevel={hud.highestUnlockedLevel}
            clearedCount={hud.clearedLevels.length}
            onStart={handleStart}
            onSelectSector={handleSelectSector}
            onUnlockAllSectors={handleUnlockAll}
            onResetProgress={handleResetProgress}
          />
        )}

        {/* Active Gameplay HUD */}
        {hud.phase === 'playing' && (
          <GameHUD
            hud={hud}
            onOpenTerminal={handleOpenTerminal}
            onToggleMute={handleToggleMute}
            onPause={handlePause}
            onSelectSector={handleSelectSector}
          />
        )}

        {/* Tactical Cyber-Laptop Terminal */}
        {hud.phase === 'terminal' && (
          <LaptopTerminal
            level={terminalLevel}
            clearedLevels={hud.clearedLevels}
            onClose={handleCloseTerminal}
            onSolved={handleLevelSolved}
          />
        )}

        {/* Pause Modal */}
        {hud.phase === 'paused' && (
          <PauseModal
            score={hud.score}
            clearedCount={hud.clearedLevels.length}
            onResume={handleResume}
            onRetry={handleRetry}
            onTitle={handleReturnTitle}
          />
        )}

        {/* Game Over Modal */}
        {hud.phase === 'gameover' && (
          <GameOverModal
            score={hud.score}
            clearedCount={hud.clearedLevels.length}
            onRetry={handleRetry}
            onTitle={handleReturnTitle}
          />
        )}

        {/* Victory Modal (Bandit 0 -> 34 Completed) */}
        {hud.phase === 'victory' && (
          <VictoryModal
            score={hud.score}
            clearedCount={hud.clearedLevels.length}
            onRetry={handleResetProgress}
            onTitle={handleReturnTitle}
          />
        )}
      </div>
    </div>
  );
}
