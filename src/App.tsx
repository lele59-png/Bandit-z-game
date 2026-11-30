/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameOverModal, PauseModal, VictoryModal } from './components/GameModals';
import { HudLayoutEditor } from './components/HudLayoutEditor';
import { LaptopTerminal } from './components/LaptopTerminal';
import { MultiplayerModal } from './components/MultiplayerModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { GameEngine } from './game/GameEngine';
import { clampPct, clampScale } from './game/hudLayout';
import { ConnectionStatus, multiplayer } from './game/multiplayer';
import {
  ControlSettings,
  DEFAULT_CONTROL_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  FpsLimitOption,
  GraphicsPreset,
  GraphicsSettings,
  HudButtonId,
  HudButtonLayout,
  HudSnapshot,
  RoomSnapshot,
  SaveProgress,
  ShadowQuality,
  ViewDistanceOption,
} from './game/types';

const SAVE_KEY = 'bandit_breach_3d_save_v1';
const CALLSIGN_KEY = 'bandit_player_name_v1';
const SETTINGS_KEY = 'bandit_control_settings_v1';
const GRAPHICS_KEY = 'bandit_graphics_settings_v1';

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

function loadSavedCallsign(): string {
  try {
    const saved = localStorage.getItem(CALLSIGN_KEY);
    if (saved && saved.trim().length > 0) return saved.trim().slice(0, 20);
  } catch {
    // Ignore
  }
  return `Operative-${Math.floor(10 + Math.random() * 89)}`;
}

function loadSavedControlSettings(): ControlSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ControlSettings>;
      const parsedLayout: Partial<Record<HudButtonId, HudButtonLayout>> = {};
      if (parsed.buttonLayout && typeof parsed.buttonLayout === 'object') {
        for (const [k, v] of Object.entries(parsed.buttonLayout)) {
          if (v && typeof v.xPct === 'number' && typeof v.yPct === 'number') {
            parsedLayout[k as HudButtonId] = {
              xPct: clampPct(v.xPct),
              yPct: clampPct(v.yPct),
              scale: typeof v.scale === 'number' ? clampScale(v.scale) : undefined,
            };
          }
        }
      }
      return {
        movementMode:
          parsed.movementMode === 'joystick' ? 'joystick' : 'dpad',
        cameraMode:
          parsed.cameraMode === 'first_person' ? 'first_person' : 'third_person',
        buttonScale:
          typeof parsed.buttonScale === 'number'
            ? clampScale(parsed.buttonScale)
            : DEFAULT_CONTROL_SETTINGS.buttonScale,
        lookSensitivity:
          typeof parsed.lookSensitivity === 'number'
            ? Math.max(0.4, Math.min(2.5, parsed.lookSensitivity))
            : DEFAULT_CONTROL_SETTINGS.lookSensitivity,
        gyroEnabled: Boolean(parsed.gyroEnabled),
        gyroSensitivity:
          typeof parsed.gyroSensitivity === 'number'
            ? Math.max(0.3, Math.min(2.5, parsed.gyroSensitivity))
            : DEFAULT_CONTROL_SETTINGS.gyroSensitivity,
        gyroInvertY: Boolean(parsed.gyroInvertY),
        buttonLayout: parsedLayout,
      };
    }
  } catch {
    // Ignore
  }
  return { ...DEFAULT_CONTROL_SETTINGS, buttonLayout: {} };
}

function loadSavedGraphicsSettings(): GraphicsSettings {
  try {
    const raw = localStorage.getItem(GRAPHICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
      const validPresets: GraphicsPreset[] = ['low', 'medium', 'high', 'custom'];
      const validFps: FpsLimitOption[] = [30, 45, 60, 0];
      const validShadows: ShadowQuality[] = ['off', 'low', 'high'];
      const validDist: ViewDistanceOption[] = ['near', 'medium', 'far'];
      return {
        preset: validPresets.includes(parsed.preset as GraphicsPreset)
          ? (parsed.preset as GraphicsPreset)
          : DEFAULT_GRAPHICS_SETTINGS.preset,
        targetFps: validFps.includes(parsed.targetFps as FpsLimitOption)
          ? (parsed.targetFps as FpsLimitOption)
          : DEFAULT_GRAPHICS_SETTINGS.targetFps,
        resolutionScale:
          typeof parsed.resolutionScale === 'number'
            ? Math.max(0.5, Math.min(2.0, parsed.resolutionScale))
            : DEFAULT_GRAPHICS_SETTINGS.resolutionScale,
        shadows: validShadows.includes(parsed.shadows as ShadowQuality)
          ? (parsed.shadows as ShadowQuality)
          : DEFAULT_GRAPHICS_SETTINGS.shadows,
        bloom:
          typeof parsed.bloom === 'boolean'
            ? parsed.bloom
            : DEFAULT_GRAPHICS_SETTINGS.bloom,
        particles:
          typeof parsed.particles === 'boolean'
            ? parsed.particles
            : DEFAULT_GRAPHICS_SETTINGS.particles,
        viewDistance: validDist.includes(parsed.viewDistance as ViewDistanceOption)
          ? (parsed.viewDistance as ViewDistanceOption)
          : DEFAULT_GRAPHICS_SETTINGS.viewDistance,
        showFps:
          typeof parsed.showFps === 'boolean'
            ? parsed.showFps
            : DEFAULT_GRAPHICS_SETTINGS.showFps,
      };
    }
  } catch {
    // Ignore
  }
  return { ...DEFAULT_GRAPHICS_SETTINGS };
}

function getInitialRoomParam(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') ?? '').trim();
  } catch {
    return '';
  }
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

function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function requestAppFullscreen() {
  if (typeof document === 'undefined') return;
  if (getFullscreenElement()) return;
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  try {
    if (typeof el.requestFullscreen === 'function') {
      el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      Promise.resolve(el.webkitRequestFullscreen()).catch(() => {});
    }
  } catch {
    // Fullscreen may be blocked by browser policy
  }
}

function exitAppFullscreen() {
  if (typeof document === 'undefined') return;
  if (!getFullscreenElement()) return;
  const doc = document as Document & {
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  try {
    if (typeof doc.exitFullscreen === 'function') {
      doc.exitFullscreen().catch(() => {});
    } else if (typeof doc.webkitExitFullscreen === 'function') {
      Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
    }
  } catch {
    // Ignore
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const initialSave = useRef<SaveProgress>(loadSavedProgress());
  const initialRoomParam = useRef<string>(getInitialRoomParam());

  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    Boolean(getFullscreenElement())
  );

  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'title',
    hp: 100,
    maxHp: 100,
    empCharge: 100,
    maxEmpCharge: 100,
    dashCooldown: 0,
    attackCooldown: 0,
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

  // Multiplayer state
  const [multiplayerOpen, setMultiplayerOpen] = useState<boolean>(
    () => initialRoomParam.current.length > 0
  );
  const [playerName, setPlayerName] = useState<string>(loadSavedCallsign);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [connStatus, setConnStatus] = useState<ConnectionStatus>('disconnected');
  const [mpError, setMpError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [layoutEditorOpen, setLayoutEditorOpen] = useState(false);
  const [layoutFromSettings, setLayoutFromSettings] = useState(false);
  const [controlSettings, setControlSettings] = useState<ControlSettings>(
    loadSavedControlSettings
  );
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(
    loadSavedGraphicsSettings
  );

  useEffect(() => {
    try {
      localStorage.setItem(CALLSIGN_KEY, playerName);
    } catch {
      // Ignore
    }
  }, [playerName]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(controlSettings));
    } catch {
      // Ignore
    }
    engineRef.current?.updateControlSettings(controlSettings);
    engineRef.current?.setVirtualAnalog(0, 0);
  }, [controlSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(GRAPHICS_KEY, JSON.stringify(graphicsSettings));
    } catch {
      // Ignore
    }
    engineRef.current?.updateGraphicsSettings(graphicsSettings);
  }, [graphicsSettings]);

  // Enforce permanent landscape container geometry and sync fullscreen state
  useEffect(() => {
    const checkOrientation = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    const handleFsChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
      checkOrientation();
      window.dispatchEvent(new Event('resize'));
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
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
      onLocalLevelSolved: (lvl) => {
        multiplayer.sendLevelSolved(lvl);
      },
      onLocalEmp: (sector, x, y, z) => {
        multiplayer.sendEmpTriggered(sector, x, y, z);
      },
      onLocalSectorChanged: (sector, lvl) => {
        multiplayer.sendSectorChanged(sector, lvl);
      },
    });
    engine.updateControlSettings(controlSettings);
    engine.updateGraphicsSettings(graphicsSettings);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Bind multiplayer client listeners
  useEffect(() => {
    multiplayer.setEvents({
      onStatusChange: (status) => {
        setConnStatus(status);
      },
      onRoomChange: (nextRoom, myId) => {
        setRoom(nextRoom);
        setMyPlayerId(myId);
        setMpError(null);
        const engine = engineRef.current;
        if (!engine) return;
        if (nextRoom) {
          engine.syncRemotePlayers(nextRoom.players, myId);
          engine.applyRemoteRoomProgress(nextRoom.clearedLevels, nextRoom.activeLevel);
        } else {
          engine.syncRemotePlayers([], myId);
        }
      },
      onRemotePlayerState: (players, myId) => {
        engineRef.current?.syncRemotePlayers(players, myId);
      },
      onError: (msg) => {
        setMpError(msg);
      },
      onRemoteLevelSolved: ({ level, solvedBy, solvedById }) => {
        if (solvedById && solvedById === multiplayer.getMyPlayerId()) return;
        engineRef.current?.markLevelSolved(level, true, solvedBy);
      },
      onRemoteEmp: ({ playerId, playerName: sender, sector, x, y, z }) => {
        engineRef.current?.applyRemoteEmp(sector, x, y, z, playerId, sender);
      },
      onRemoteSectorChanged: ({ playerName: sender, sector }) => {
        engineRef.current?.showStatusNotice(`${sender} berpindah ke Sektor ${sector}.`);
      },
    });

    return () => {
      multiplayer.dispose();
    };
  }, []);

  // Broadcast local operative position & animation state at 20Hz while in a room
  useEffect(() => {
    if (!room) return;
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      if (!engine) return;
      multiplayer.sendPlayerState(engine.getLocalSyncState());
    }, 50);
    return () => window.clearInterval(timer);
  }, [room]);

  const handleStart = useCallback(() => {
    requestAppFullscreen();
    tryLockLandscapeOrientation();
    engineRef.current?.clearInputs();
    engineRef.current?.startNewGame();
  }, []);

  const handleSelectSector = useCallback((sectorId: number) => {
    requestAppFullscreen();
    tryLockLandscapeOrientation();
    engineRef.current?.clearInputs();
    engineRef.current?.jumpToSector(sectorId);
  }, []);

  const handleOpenTerminal = useCallback((lvl: number) => {
    setTerminalLevel(lvl);
    engineRef.current?.clearInputs();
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
    engineRef.current?.clearInputs();
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    requestAppFullscreen();
    tryLockLandscapeOrientation();
    engineRef.current?.resumeGame();
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (getFullscreenElement()) {
      exitAppFullscreen();
    } else {
      requestAppFullscreen();
      tryLockLandscapeOrientation();
    }
  }, []);

  const handleRetry = useCallback(() => {
    engineRef.current?.clearInputs();
    engineRef.current?.retrySector();
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.clearInputs();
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

  const handleMoveKey = useCallback(
    (code: 'KeyW' | 'KeyA' | 'KeyS' | 'KeyD', pressed: boolean) => {
      engineRef.current?.setVirtualKey(code, pressed);
    },
    []
  );

  const handleAnalogMove = useCallback((x: number, z: number) => {
    engineRef.current?.setVirtualAnalog(x, z);
  }, []);

  const handleJump = useCallback(() => {
    engineRef.current?.triggerJump();
  }, []);

  const handleDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleEmp = useCallback(() => {
    engineRef.current?.triggerEmpAction();
  }, []);

  const handleInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleAttack = useCallback(() => {
    engineRef.current?.triggerMeleeAttack();
  }, []);

  const handleUseJammer = useCallback(() => {
    engineRef.current?.triggerJammerItem();
  }, []);

  const handleUseDestroyer = useCallback(() => {
    engineRef.current?.triggerDestroyerItem();
  }, []);

  const handleUseRemoteHack = useCallback(() => {
    engineRef.current?.triggerRemoteHackItem();
  }, []);

  const handleOpenMultiplayer = useCallback(() => {
    setMpError(null);
    setMultiplayerOpen(true);
  }, []);

  const handleCloseMultiplayer = useCallback(() => {
    setMultiplayerOpen(false);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsOpen(true);
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const handleOpenLayoutEditorFromHud = useCallback(() => {
    setLayoutFromSettings(false);
    setLayoutEditorOpen(true);
  }, []);

  const handleOpenLayoutEditorFromSettings = useCallback(() => {
    setSettingsOpen(false);
    setLayoutFromSettings(true);
    setLayoutEditorOpen(true);
  }, []);

  const handleBackToSettingsFromLayout = useCallback(() => {
    setLayoutEditorOpen(false);
    setLayoutFromSettings(false);
    setSettingsOpen(true);
  }, []);

  const handleCloseLayoutEditor = useCallback(() => {
    setLayoutEditorOpen(false);
    setLayoutFromSettings(false);
  }, []);

  const handleRecenterGyro = useCallback(() => {
    engineRef.current?.recenterGyroCamera();
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setControlSettings((prev) => {
      const nextMode = prev.cameraMode === 'first_person' ? 'third_person' : 'first_person';
      engineRef.current?.showStatusNotice(
        nextMode === 'first_person'
          ? 'Mode Kamera: Mata Player (FPS)'
          : 'Mode Kamera: Kamera Luar (TPS)'
      );
      return { ...prev, cameraMode: nextMode };
    });
  }, []);

  const anyModalOpen = settingsOpen || layoutEditorOpen || multiplayerOpen;

  useEffect(() => {
    engineRef.current?.setUiBlockingInput(anyModalOpen);
  }, [anyModalOpen]);

  useEffect(() => {
    if (!anyModalOpen) return;
    const onEscapeModal = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (layoutEditorOpen) {
        handleCloseLayoutEditor();
      } else if (settingsOpen) {
        handleCloseSettings();
      } else if (multiplayerOpen) {
        handleCloseMultiplayer();
      }
    };
    window.addEventListener('keydown', onEscapeModal);
    return () => window.removeEventListener('keydown', onEscapeModal);
  }, [
    anyModalOpen,
    layoutEditorOpen,
    settingsOpen,
    multiplayerOpen,
    handleCloseLayoutEditor,
    handleCloseSettings,
    handleCloseMultiplayer,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'KeyV' &&
        !e.repeat &&
        hud.phase === 'playing' &&
        !anyModalOpen
      ) {
        handleToggleCameraMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, anyModalOpen, handleToggleCameraMode]);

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
        width: '100%',
        height: '100%',
      };

  return (
    <div className="fixed inset-0 w-screen h-dvh overflow-hidden bg-[#05080d]">
      <div style={landscapeStyle} className="overflow-hidden bg-[#05080d]">
        {/* Isolated Three.js WebGL Mount Container */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {/* Title Screen */}
        {hud.phase === 'title' && (
          <TitleScreen
            highestUnlockedLevel={hud.highestUnlockedLevel}
            clearedCount={hud.clearedLevels.length}
            multiplayerRoom={room}
            isFullscreen={isFullscreen}
            modalOpen={anyModalOpen}
            onStart={handleStart}
            onSelectSector={handleSelectSector}
            onUnlockAllSectors={handleUnlockAll}
            onResetProgress={handleResetProgress}
            onOpenMultiplayer={handleOpenMultiplayer}
            onOpenSettings={handleOpenSettings}
            onToggleFullscreen={handleToggleFullscreen}
          />
        )}

        {/* Active Gameplay HUD */}
        {hud.phase === 'playing' && (
          <GameHUD
            hud={hud}
            multiplayerRoom={room}
            controlSettings={controlSettings}
            graphicsSettings={graphicsSettings}
            isPortrait={isPortrait}
            isFullscreen={isFullscreen}
            onOpenTerminal={handleOpenTerminal}
            onOpenMultiplayer={handleOpenMultiplayer}
            onOpenSettings={handleOpenSettings}
            onOpenLayoutEditor={handleOpenLayoutEditorFromHud}
            onRecenterGyro={handleRecenterGyro}
            onToggleCameraMode={handleToggleCameraMode}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onPause={handlePause}
            onBackToMenu={handleReturnTitle}
            onSelectSector={handleSelectSector}
            onMoveKey={handleMoveKey}
            onAnalogMove={handleAnalogMove}
            onJump={handleJump}
            onDash={handleDash}
            onEmp={handleEmp}
            onInteract={handleInteract}
            onAttack={handleAttack}
            onUseJammer={handleUseJammer}
            onUseDestroyer={handleUseDestroyer}
            onUseRemoteHack={handleUseRemoteHack}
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
            onOpenSettings={handleOpenSettings}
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

        {/* Multiplayer WiFi / Hotspot & Custom Room Modal */}
        <MultiplayerModal
          isOpen={multiplayerOpen}
          onClose={handleCloseMultiplayer}
          room={room}
          myPlayerId={myPlayerId}
          connectionStatus={connStatus}
          errorMessage={mpError}
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          currentProgress={{
            clearedLevels: hud.clearedLevels,
            activeLevel: hud.activeLevel,
            currentSector: hud.currentSector,
          }}
          initialRoomQuery={initialRoomParam.current}
        />

        {/* Graphics, FPS, Control Size, Sensitivity & Gyro Settings Modal */}
        <SettingsModal
          isOpen={settingsOpen}
          isPortrait={isPortrait}
          onClose={handleCloseSettings}
          settings={controlSettings}
          onChange={setControlSettings}
          graphics={graphicsSettings}
          onGraphicsChange={setGraphicsSettings}
          currentFps={hud.fps ?? 0}
          onRecenterGyro={handleRecenterGyro}
          onOpenLayoutEditor={handleOpenLayoutEditorFromSettings}
        />

        {/* Drag-and-Drop HUD Button Position & Size Editor */}
        <HudLayoutEditor
          isOpen={layoutEditorOpen}
          isPortrait={isPortrait}
          settings={controlSettings}
          onChange={setControlSettings}
          onClose={handleCloseLayoutEditor}
          onBackToSettings={
            layoutFromSettings ? handleBackToSettingsFromLayout : undefined
          }
        />
      </div>
    </div>
  );
}
