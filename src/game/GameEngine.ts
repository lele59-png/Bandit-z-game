import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { audio } from './audio';
import { BANDIT_LEVELS, SECTORS, getSectorForLevel } from './banditLevels';
import { OperativeRig, createOperativeModel } from './models';
import { ProceduralTexturePack, createProceduralTextures } from './textures';
import {
  ControlSettings,
  DEFAULT_CONTROL_SETTINGS,
  DEFAULT_GRAPHICS_SETTINGS,
  GamePhase,
  GraphicsSettings,
  HudSnapshot,
  PowerItemInventory,
  RemotePlayerState,
} from './types';
import { BuiltSectorWorld, buildSectorWorld } from './worldBuilder';

const _moveVec = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _remoteEmpOrigin = new THREE.Vector3();

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mesh: THREE.Mesh;
}

interface DroneBolt {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
  mesh: THREE.Mesh;
}

interface RemotePlayerActor {
  id: string;
  name: string;
  colorHex: number;
  sector: number;
  rig: OperativeRig;
  labelSprite: THREE.Sprite;
  labelTexture: THREE.CanvasTexture;
  currentPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  currentYaw: number;
  targetYaw: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  inTerminal: boolean;
  hp: number;
  empVisualTimer: number;
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private playerFillLight: THREE.PointLight;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private textures!: ProceduralTexturePack;
  private operative!: OperativeRig;
  private remoteActors = new Map<string, RemotePlayerActor>();
  private latestRemoteStates: RemotePlayerState[] = [];
  private localPlayerId: string | null = null;
  private world: BuiltSectorWorld | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private particles: ParticleSlot[] = [];
  private bolts: DroneBolt[] = [];
  private dustPoints!: THREE.Points;
  private dustGeo!: THREE.BufferGeometry;
  private dustMat!: THREE.PointsMaterial;
  private dustPositions!: Float32Array;

  // Simulation state
  private clock = new THREE.Clock();
  private phase: GamePhase = 'title';
  private currentSector = 1;
  private activeLevel = 0;
  private highestUnlockedLevel = 0;
  private clearedLevels = new Set<number>();
  private score = 0;

  // Operative kinematics
  private playerPos = new THREE.Vector3(0, 0, 8.5);
  private playerVel = new THREE.Vector3(0, 0, 0);
  private playerYaw = Math.PI; // facing -Z down the corridor
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private invulnTimer = 0;
  private hitFlashTimer = 0;
  private hitstopTimer = 0;
  private empVisualTimer = 0;
  private attackCooldown = 0;
  private meleeAnimTimer = 0;

  private hp = 100;
  private maxHp = 100;
  private empCharge = 100;
  private maxEmpCharge = 100;
  private jammerTimer = 0;
  private powerItems: PowerItemInventory = {
    jammer: 1,
    destroyer: 1,
    remoteHack: 1,
  };
  private statusMessage = '';
  private statusTimer = 0;

  // Camera orbit & shake
  private camYaw = 0;
  private camPitch = 0.42;
  private camDist = 9.2;
  private camPosSmooth = new THREE.Vector3(0, 6, 18);
  private shakeIntensity = 0;
  private isDragging = false;
  private dragPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Input state
  private uiBlockingInput = false;
  private heldKeys = new Set<string>();
  private virtualAnalog = { x: 0, z: 0 };
  private jumpJustPressed = false;
  private dashJustPressed = false;
  private empJustPressed = false;
  private interactJustPressed = false;
  private attackJustPressed = false;
  private controlSettings: ControlSettings = { ...DEFAULT_CONTROL_SETTINGS };
  private graphicsSettings: GraphicsSettings = { ...DEFAULT_GRAPHICS_SETTINGS };
  private lastGyroAlpha: number | null = null;
  private lastGyroBeta: number | null = null;
  private lastGyroGamma: number | null = null;
  private gyroBound = false;

  // FPS pacing & measurement
  private lastRenderTime = 0;
  private lastSimTime = performance.now();
  private simElapsed = 0;
  private fpsSamples = 0;
  private fpsWindowStart = performance.now();
  private currentFps = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onOpenTerminal: (level: number) => void;
  private onLocalLevelSolved?: (level: number) => void;
  private onLocalEmp?: (sector: number, x: number, y: number, z: number) => void;
  private onLocalSectorChanged?: (sector: number, level: number) => void;
  private lastHudPush = 0;

  constructor(
    container: HTMLElement,
    initialProgress: {
      highestUnlockedLevel: number;
      clearedLevels: number[];
      score: number;
    },
    callbacks: {
      onHudUpdate: (snapshot: HudSnapshot) => void;
      onOpenTerminal: (level: number) => void;
      onLocalLevelSolved?: (level: number) => void;
      onLocalEmp?: (sector: number, x: number, y: number, z: number) => void;
      onLocalSectorChanged?: (sector: number, level: number) => void;
    }
  ) {
    this.container = container;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onOpenTerminal = callbacks.onOpenTerminal;
    this.onLocalLevelSolved = callbacks.onLocalLevelSolved;
    this.onLocalEmp = callbacks.onLocalEmp;
    this.onLocalSectorChanged = callbacks.onLocalSectorChanged;

    this.highestUnlockedLevel = initialProgress.highestUnlockedLevel;
    initialProgress.clearedLevels.forEach((l) => this.clearedLevels.add(l));
    this.score = initialProgress.score;

    // 1. Software-WebGL probe
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.getTargetPixelRatio());
    const initShadows = !this.isSoftwareGl && this.graphicsSettings.shadows !== 'off';
    this.renderer.shadowMap.enabled = initShadows;
    this.renderer.shadowMap.type =
      this.graphicsSettings.shadows === 'high'
        ? THREE.PCFSoftShadowMap
        : THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Studio RoomEnvironment
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 4. Camera
    this.camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      this.getTargetViewFar()
    );

    // 5. Balanced 3-Point Studio Lighting Rig + Dynamic Tactical Fill Light
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0b1120, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.95);
    this.keyLight.position.set(18, 28, 16);
    this.keyLight.castShadow = initShadows;
    const shadowSize =
      this.isSoftwareGl || this.graphicsSettings.shadows !== 'high' ? 1024 : 2048;
    this.keyLight.shadow.mapSize.width = shadowSize;
    this.keyLight.shadow.mapSize.height = shadowSize;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    this.rimLight.position.set(-16, 12, -24);
    this.scene.add(this.rimLight);

    this.playerFillLight = new THREE.PointLight(0xbae6fd, 1.5, 13, 2);
    this.playerFillLight.position.set(0, 2.2, 8.5);
    this.scene.add(this.playerFillLight);

    // Subtle Atmospheric Floating Data / Dust Motes
    const dustCount = 180;
    this.dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      this.dustPositions[i * 3] = (Math.random() - 0.5) * 34;
      this.dustPositions[i * 3 + 1] = 0.3 + Math.random() * 8.5;
      this.dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    this.dustGeo = new THREE.BufferGeometry();
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustMat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.075,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(this.dustGeo, this.dustMat);
    this.dustPoints.frustumCulled = false;
    this.dustPoints.visible = this.graphicsSettings.particles;
    this.scene.add(this.dustPoints);

    // GPU Post-Processing Pipeline (created only when Bloom is enabled on hardware GPU)
    this.syncBloomPipeline();

    // 6. Initialize Particle & Bolt Pools
    const partGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(partGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        mesh,
      });
    }

    const boltGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(boltGeo, boltMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bolts.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        damage: 14,
        mesh,
      });
    }

    // 7. Load initial sector
    this.buildSector(1, 0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.pushHud(true);
    this.tick();
  }

  private buildSector(sectorId: number, spawnAtLevel?: number) {
    const sector = SECTORS.find((s) => s.id === sectorId) || SECTORS[0];
    this.currentSector = sector.id;
    this.activeLevel =
      spawnAtLevel !== undefined ? spawnAtLevel : sector.levelRange[0];

    this.disposeAllRemoteActors();
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    if (this.operative) {
      this.scene.remove(this.operative.root);
      this.disposeRigResources(this.operative.root);
    }
    if (this.textures) {
      this.textures.dispose();
    }

    this.scene.background = new THREE.Color(sector.fogColor);
    this.scene.fog = new THREE.FogExp2(sector.fogColor, this.getTargetFogDensity());
    this.playerFillLight.color.setHex(sector.accentColor).lerp(new THREE.Color(0xe0f2fe), 0.65);
    this.dustMat.color.setHex(sector.accentColor).lerp(new THREE.Color(0xffffff), 0.55);

    this.textures = createProceduralTextures(this.renderer, sector.ambientHex);
    this.world = buildSectorWorld(
      sector,
      this.textures,
      Array.from(this.clearedLevels)
    );
    this.scene.add(this.world.group);

    this.operative = createOperativeModel(this.textures, sector.accentColor);
    this.scene.add(this.operative.root);

    // Re-create remote human squadmates with fresh texture pack
    if (this.latestRemoteStates.length > 0) {
      this.syncRemotePlayers(this.latestRemoteStates, this.localPlayerId);
    }

    // Position operative at spawn or near requested level terminal
    const targetNode = this.world.terminals.find((t) => t.level === this.activeLevel);
    if (targetNode && this.activeLevel > sector.levelRange[0]) {
      this.playerPos.set(
        0,
        0,
        Math.min(this.world.maxZ - 2, targetNode.position.z + 5.0)
      );
    } else {
      this.playerPos.copy(this.world.spawnPoint);
    }
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.operative.root.position.copy(this.playerPos);

    const hDist = Math.cos(this.camPitch) * this.camDist;
    const vDist = Math.sin(this.camPitch) * this.camDist;
    this.camPosSmooth.set(
      this.playerPos.x + Math.sin(this.camYaw) * hDist,
      this.playerPos.y + 1.8 + vDist,
      this.playerPos.z + Math.cos(this.camYaw) * hDist
    );

    // Clear active bolts
    this.bolts.forEach((b) => {
      b.active = false;
      b.mesh.visible = false;
    });

    this.hp = this.maxHp;
    this.empCharge = this.maxEmpCharge;
    this.jammerTimer = 0;
  }

  public startNewGame() {
    audio.unlock();
    this.hp = this.maxHp;
    this.empCharge = this.maxEmpCharge;
    this.jammerTimer = 0;
    this.powerItems = {
      jammer: Math.max(1, this.powerItems.jammer),
      destroyer: Math.max(1, this.powerItems.destroyer),
      remoteHack: Math.max(1, this.powerItems.remoteHack),
    };
    this.phase = 'playing';
    this.buildSector(getSectorForLevel(this.activeLevel).id, this.activeLevel);
    this.setStatus(`Infiltrasi Sektor 0${this.currentSector} dimulai! Dekati Server Node Bandit ${String(this.activeLevel).padStart(2, '0')}.`);
    this.pushHud(true);
  }

  public jumpToSector(sectorId: number, level?: number, suppressNetwork = false) {
    audio.unlock();
    const sector = SECTORS.find((s) => s.id === sectorId) || SECTORS[0];
    const targetLvl = level ?? sector.levelRange[0];
    this.buildSector(sectorId, targetLvl);
    this.phase = 'playing';
    this.setStatus(`Memasuki ${sector.name} — Target: Bandit ${String(targetLvl).padStart(2, '0')}`);
    if (!suppressNetwork) {
      this.onLocalSectorChanged?.(sectorId, targetLvl);
    }
    this.pushHud(true);
  }

  public clearInputs() {
    this.heldKeys.clear();
    this.virtualAnalog.x = 0;
    this.virtualAnalog.z = 0;
    this.isDragging = false;
    this.dragPointerId = null;
    this.jumpJustPressed = false;
    this.dashJustPressed = false;
    this.empJustPressed = false;
    this.interactJustPressed = false;
    this.attackJustPressed = false;
  }

  public setUiBlockingInput(blocked: boolean) {
    this.uiBlockingInput = blocked;
    if (blocked) {
      this.clearInputs();
    }
  }

  public pauseGame() {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.clearInputs();
      if (this.operative) this.operative.bodyGroup.visible = true;
      this.pushHud(true);
    }
  }

  public resumeGame() {
    if (this.phase === 'paused' || this.phase === 'terminal') {
      this.phase = 'playing';
      this.clearInputs();
      this.pushHud(true);
    }
  }

  public openTerminalMode(level?: number, allowRemote = false) {
    const nearby = this.findNearbyTerminalLevel(4.2);
    if (!allowRemote && nearby === null) {
      audio.playError();
      this.setStatus('Harus dekat dengan komputer terminal untuk melakukan hack!');
      this.pushHud(true);
      return;
    }
    const targetLevel =
      allowRemote
        ? level ?? this.activeLevel
        : level !== undefined &&
          this.world?.terminals.some(
            (t) => t.level === level && t.position.distanceTo(this.playerPos) < 4.2
          )
        ? level
        : (nearby ?? this.activeLevel);
    this.activeLevel = targetLevel;
    this.phase = 'terminal';
    this.clearInputs();
    if (this.operative) this.operative.bodyGroup.visible = true;
    audio.playTerminalOpen();
    this.onOpenTerminal(targetLevel);
    this.pushHud(true);
  }

  public closeTerminalMode() {
    if (this.phase === 'terminal') {
      this.phase = 'playing';
      this.clearInputs();
      this.pushHud(true);
    }
  }

  public markLevelSolved(level: number, isRemote = false, solvedByName?: string) {
    const firstClear = !this.clearedLevels.has(level);
    this.clearedLevels.add(level);
    if (firstClear) {
      this.score += 250 + level * 25;
      this.hp = Math.min(this.maxHp, this.hp + 20);
      this.empCharge = Math.min(this.maxEmpCharge, this.empCharge + 35);
    }
    const nextLevel = level + 1;
    if (nextLevel > this.highestUnlockedLevel && nextLevel < BANDIT_LEVELS.length) {
      this.highestUnlockedLevel = nextLevel;
    }

    // Update 3D terminal & blast gate visuals
    if (this.world) {
      const term = this.world.terminals.find((t) => t.level === level);
      if (term) {
        term.cleared = true;
        term.rig.beaconMat.color.setHex(0x22c55e);
        term.rig.beaconMat.emissive.setHex(0x22c55e);
        (term.rig.haloRing.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
        this.spawnBurst(term.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x22c55e, 16);
      }
      const gate = this.world.gates.find((g) => g.levelRequired === level);
      if (gate) {
        gate.rig.statusMat.color.setHex(0x22c55e);
        gate.rig.statusMat.emissive.setHex(0x22c55e);
        gate.rig.laserField.visible = false;
      }
    }

    audio.playAccessGranted();

    if (!isRemote) {
      this.onLocalLevelSolved?.(level);
    }

    if (level >= 33) {
      this.phase = 'victory';
      this.score += 2000;
      this.clearInputs();
      if (this.operative) this.operative.bodyGroup.visible = true;
      this.pushHud(true);
      return;
    }

    const nextSector = getSectorForLevel(nextLevel);

    if (isRemote) {
      const curSec = SECTORS.find((s) => s.id === this.currentSector);
      if (curSec && nextLevel >= curSec.levelRange[0] && nextLevel <= curSec.levelRange[1]) {
        this.activeLevel = Math.max(this.activeLevel, nextLevel);
      }
      if (this.phase === 'terminal') {
        this.setStatus(
          `${solvedByName ?? 'Squad'} meretas Bandit ${String(level).padStart(2, '0')}! Gerbang terbuka.`
        );
      } else {
        this.setStatus(
          `${solvedByName ?? 'Squad'} membuka Blast Gate Bandit ${String(level).padStart(2, '0')}!`
        );
      }
      this.pushHud(true);
      return;
    }

    this.activeLevel = nextLevel;
    if (nextSector.id !== this.currentSector) {
      this.phase = 'playing';
      this.buildSector(nextSector.id, nextLevel);
      this.setStatus(`Gerbang Sektor ${nextSector.id} terbuka! Melanjutkan ke Bandit ${String(nextLevel).padStart(2, '0')}.`);
    } else {
      this.phase = 'playing';
      this.setStatus(`Blast Gate Bandit ${String(level).padStart(2, '0')} terbuka!`);
    }
    this.pushHud(true);
  }

  public retrySector() {
    audio.unlock();
    this.clearInputs();
    this.jammerTimer = 0;
    this.powerItems = {
      jammer: Math.max(1, this.powerItems.jammer),
      destroyer: Math.max(1, this.powerItems.destroyer),
      remoteHack: Math.max(1, this.powerItems.remoteHack),
    };
    this.buildSector(this.currentSector, this.activeLevel);
    this.phase = 'playing';
    this.setStatus('Operative di-reboot ke awal sektor.');
    this.pushHud(true);
  }

  public returnToTitle() {
    this.phase = 'title';
    this.clearInputs();
    if (this.operative) this.operative.bodyGroup.visible = true;
    this.pushHud(true);
  }

  public unlockAllProgress() {
    this.highestUnlockedLevel = 33;
    this.pushHud(true);
  }

  public resetProgress() {
    this.highestUnlockedLevel = 0;
    this.clearedLevels.clear();
    this.score = 0;
    this.activeLevel = 0;
    this.jammerTimer = 0;
    this.powerItems = { jammer: 1, destroyer: 1, remoteHack: 1 };
    this.buildSector(1, 0);
    this.phase = 'title';
    this.pushHud(true);
  }

  public setMuted(muted: boolean) {
    audio.setMuted(muted);
    this.pushHud(true);
  }

  public setVirtualKey(code: 'KeyW' | 'KeyA' | 'KeyS' | 'KeyD', pressed: boolean) {
    audio.unlock();
    if (this.phase !== 'playing') {
      this.heldKeys.delete(code);
      return;
    }
    if (pressed) this.heldKeys.add(code);
    else this.heldKeys.delete(code);
  }

  public setVirtualAnalog(x: number, z: number) {
    if (Math.abs(x) > 0.01 || Math.abs(z) > 0.01) {
      audio.unlock();
    }
    if (this.phase !== 'playing') {
      this.virtualAnalog.x = 0;
      this.virtualAnalog.z = 0;
      return;
    }
    this.virtualAnalog.x = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualAnalog.z = THREE.MathUtils.clamp(z, -1, 1);
  }

  public triggerJump() {
    audio.unlock();
    if (this.phase === 'playing') this.jumpJustPressed = true;
  }

  public triggerDash() {
    audio.unlock();
    if (this.phase === 'playing') this.dashJustPressed = true;
  }

  public triggerEmpAction() {
    audio.unlock();
    if (this.phase === 'playing') this.empJustPressed = true;
  }

  public triggerInteract() {
    audio.unlock();
    if (this.phase === 'playing') this.interactJustPressed = true;
  }

  public triggerMeleeAttack() {
    audio.unlock();
    if (this.phase === 'playing') this.attackJustPressed = true;
  }

  public triggerJammerItem() {
    audio.unlock();
    if (this.phase !== 'playing') return;
    if (this.jammerTimer > 0) {
      this.setStatus(`Jammer Drone masih aktif (${Math.ceil(this.jammerTimer)} detik tersisa).`);
      this.pushHud(true);
      return;
    }
    if (this.powerItems.jammer <= 0) {
      audio.playError();
      this.setStatus('Item Jammer Drone habis! Ambil item ungu di arena.');
      this.pushHud(true);
      return;
    }
    this.powerItems.jammer -= 1;
    this.jammerTimer = 10.0;
    audio.playJammerActivate();
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0)), 0xa855f7, 16);
    if (this.world) {
      for (const drone of this.world.drones) {
        if (drone.destroyed) continue;
        drone.windupTimer = 0;
        drone.rig.eyeMat.color.setHex(0x818cf8);
        drone.rig.eyeMat.emissive.setHex(0x6366f1);
      }
    }
    this.setStatus('Jammer Drone aktif 10 detik — Drone tidak dapat mendeteksi kamu!');
    this.pushHud(true);
  }

  public triggerDestroyerItem() {
    audio.unlock();
    if (this.phase !== 'playing' || !this.world) return;
    if (this.powerItems.destroyer <= 0) {
      audio.playError();
      this.setStatus('Item Penghancur Drone habis! Ambil item oranye di arena.');
      this.pushHud(true);
      return;
    }

    let destroyedCount = 0;
    for (const drone of this.world.drones) {
      if (drone.destroyed) continue;
      const dpos = drone.rig.root.position;
      if (dpos.distanceTo(this.playerPos) <= 28.0) {
        drone.hp = 0;
        drone.destroyed = true;
        drone.rig.root.visible = false;
        destroyedCount++;
        this.score += 120;
        this.spawnBurst(
          _tempPos(dpos.x, dpos.y + 1.35, dpos.z).clone(),
          0xf97316,
          14
        );
        this.spawnBurst(
          _tempPos(dpos.x, dpos.y + 1.35, dpos.z).clone(),
          0xfbbf24,
          8
        );
      }
    }

    if (destroyedCount === 0) {
      audio.playError();
      this.setStatus('Tidak ada Sentinel Drone aktif dalam jangkauan (28m)!');
      this.pushHud(true);
      return;
    }

    this.powerItems.destroyer -= 1;
    this.hitstopTimer = 0.05;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
    audio.playDroneDestroyer();
    this.setStatus(
      `Penghancur Drone menghancurkan ${destroyedCount} Sentinel Drone serta merta! (+${destroyedCount * 120} Skor)`
    );
    this.pushHud(true);
  }

  public triggerRemoteHackItem() {
    audio.unlock();
    if (this.phase !== 'playing') return;
    if (this.powerItems.remoteHack <= 0) {
      audio.playError();
      this.setStatus('Item Hack Dari Jauh habis! Ambil item emas di arena.');
      this.pushHud(true);
      return;
    }
    const nextUncleared = this.world?.terminals.find((t) => !t.cleared)?.level;
    const targetLevel = nextUncleared ?? this.activeLevel;
    this.powerItems.remoteHack -= 1;
    audio.playRemoteHack();
    this.setStatus(`Uplink Hack Jarak Jauh terhubung ke Bandit ${String(targetLevel).padStart(2, '0')}!`);
    this.openTerminalMode(targetLevel, true);
  }

  private setStatus(msg: string) {
    this.statusMessage = msg;
    this.statusTimer = 4.2;
  }

  private spawnBurst(origin: THREE.Vector3, colorHex: number, count: number) {
    let spawned = 0;
    for (const p of this.particles) {
      if (!p.active && spawned < count) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.35 + Math.random() * 0.35;
        p.pos.copy(origin);
        p.vel.set(
          (Math.random() - 0.5) * 8,
          2 + Math.random() * 6,
          (Math.random() - 0.5) * 8
        );
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
        p.mesh.position.copy(p.pos);
        p.mesh.visible = true;
        spawned++;
      }
    }
  }

  private triggerEmp() {
    if (this.empCharge < 35) {
      this.setStatus('Energi EMP belum cukup (butuh 35%)!');
      audio.playError();
      return;
    }
    this.empCharge = Math.max(0, this.empCharge - 35);
    this.empVisualTimer = 0.45;
    this.hitstopTimer = 0.04;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
    audio.playEmpPulse();
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0)), 0x38bdf8, 18);
    this.onLocalEmp?.(this.currentSector, this.playerPos.x, this.playerPos.y, this.playerPos.z);

    if (this.world) {
      let stunned = 0;
      for (const drone of this.world.drones) {
        if (drone.destroyed) continue;
        if (drone.rig.root.position.distanceTo(this.playerPos) < 8.0) {
          drone.stunTimer = drone.stunDuration;
          drone.windupTimer = 0;
          drone.rig.stunSparkGroup.visible = true;
          drone.rig.eyeMat.color.setHex(0x38bdf8);
          drone.rig.eyeMat.emissive.setHex(0x38bdf8);
          this.score += 50;
          stunned++;
        }
      }
      for (const laser of this.world.lasers) {
        if (Math.abs(laser.zPos - this.playerPos.z) < 7.5) {
          laser.disabledTimer = 4.5;
          laser.mesh.visible = false;
        }
      }
      if (stunned > 0) {
        this.setStatus(`Pulsa EMP melumpuhkan ${stunned} Sentinel Drone!`);
      }
    }
  }

  public showStatusNotice(msg: string) {
    this.setStatus(msg);
    this.pushHud(true);
  }

  public getLocalSyncState() {
    return {
      sector: this.currentSector,
      x: Number(this.playerPos.x.toFixed(3)),
      y: Number(this.playerPos.y.toFixed(3)),
      z: Number(this.playerPos.z.toFixed(3)),
      yaw: Number(this.playerYaw.toFixed(3)),
      vx: Number(this.playerVel.x.toFixed(2)),
      vy: Number(this.playerVel.y.toFixed(2)),
      vz: Number(this.playerVel.z.toFixed(2)),
      grounded: this.grounded,
      inTerminal: this.phase === 'terminal',
      hp: Math.round(this.hp),
    };
  }

  public applyRemoteRoomProgress(clearedLevels: number[], activeLevel: number) {
    let changed = false;
    for (const lvl of clearedLevels) {
      if (!this.clearedLevels.has(lvl)) {
        this.clearedLevels.add(lvl);
        changed = true;
        if (this.world) {
          const term = this.world.terminals.find((t) => t.level === lvl);
          if (term) {
            term.cleared = true;
            term.rig.beaconMat.color.setHex(0x22c55e);
            term.rig.beaconMat.emissive.setHex(0x22c55e);
            (term.rig.haloRing.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
          }
          const gate = this.world.gates.find((g) => g.levelRequired === lvl);
          if (gate) {
            gate.rig.statusMat.color.setHex(0x22c55e);
            gate.rig.statusMat.emissive.setHex(0x22c55e);
            gate.rig.laserField.visible = false;
          }
        }
      }
    }
    if (activeLevel > this.highestUnlockedLevel && activeLevel <= 33) {
      this.highestUnlockedLevel = activeLevel;
      changed = true;
    }
    if (changed) {
      this.pushHud(true);
    }
  }

  public applyRemoteEmp(
    sector: number,
    x: number,
    y: number,
    z: number,
    playerId?: string,
    playerName?: string
  ) {
    if (playerId) {
      const actor = this.remoteActors.get(playerId);
      if (actor) {
        actor.empVisualTimer = 0.45;
      }
    }
    if (sector !== this.currentSector || !this.world) return;

    _remoteEmpOrigin.set(x, y, z);
    audio.playEmpPulse();
    this.spawnBurst(_remoteEmpOrigin.clone().add(new THREE.Vector3(0, 1, 0)), 0x38bdf8, 16);

    for (const drone of this.world.drones) {
      if (drone.rig.root.position.distanceTo(_remoteEmpOrigin) < 8.5) {
        drone.stunTimer = 5.0;
        drone.windupTimer = 0;
        drone.rig.stunSparkGroup.visible = true;
        drone.rig.eyeMat.color.setHex(0x38bdf8);
        drone.rig.eyeMat.emissive.setHex(0x38bdf8);
      }
    }
    for (const laser of this.world.lasers) {
      if (Math.abs(laser.zPos - z) < 7.5) {
        laser.disabledTimer = 5.0;
        laser.mesh.visible = false;
      }
    }
    if (playerName) {
      this.setStatus(`${playerName} mengaktifkan Pulsa EMP!`);
    }
  }

  private createNameplateSprite(name: string, colorHex: number): {
    sprite: THREE.Sprite;
    texture: THREE.CanvasTexture;
  } {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);

    // Rounded dark pill badge for clear readability in 3D space
    ctx.fillStyle = 'rgba(6, 11, 18, 0.86)';
    ctx.beginPath();
    ctx.roundRect(12, 12, 232, 40, 12);
    ctx.fill();

    const hexStr = '#' + colorHex.toString(16).padStart(6, '0');
    ctx.strokeStyle = hexStr;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = hexStr;
    ctx.beginPath();
    ctx.arc(34, 32, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 21px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 14), 50, 33);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 2.08, 0);
    sprite.scale.set(1.65, 0.41, 1);
    return { sprite, texture };
  }

  private disposeRigResources(root: THREE.Object3D) {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          m.dispose();
        }
      }
    });
  }

  private disposeRemoteActor(actor: RemotePlayerActor) {
    this.scene.remove(actor.rig.root);
    actor.labelTexture.dispose();
    actor.labelSprite.material.dispose();
    this.disposeRigResources(actor.rig.root);
  }

  private disposeAllRemoteActors() {
    for (const actor of this.remoteActors.values()) {
      this.disposeRemoteActor(actor);
    }
    this.remoteActors.clear();
  }

  public syncRemotePlayers(players: RemotePlayerState[], myPlayerId: string | null) {
    this.localPlayerId = myPlayerId;
    this.latestRemoteStates = players;

    const incomingIds = new Set<string>();
    for (const p of players) {
      if (myPlayerId && p.id === myPlayerId) continue;
      incomingIds.add(p.id);

      let actor = this.remoteActors.get(p.id);
      if (!actor && this.textures) {
        const rig = createOperativeModel(this.textures, p.colorHex);
        const { sprite, texture } = this.createNameplateSprite(p.name, p.colorHex);
        rig.root.add(sprite);
        rig.root.position.set(p.x, p.y, p.z);
        rig.root.rotation.y = p.yaw;
        this.scene.add(rig.root);
        actor = {
          id: p.id,
          name: p.name,
          colorHex: p.colorHex,
          sector: p.sector,
          rig,
          labelSprite: sprite,
          labelTexture: texture,
          currentPos: new THREE.Vector3(p.x, p.y, p.z),
          targetPos: new THREE.Vector3(p.x, p.y, p.z),
          currentYaw: p.yaw,
          targetYaw: p.yaw,
          vx: p.vx,
          vy: p.vy,
          vz: p.vz,
          grounded: p.grounded,
          inTerminal: p.inTerminal,
          hp: p.hp,
          empVisualTimer: 0,
        };
        this.remoteActors.set(p.id, actor);
      }

      if (actor) {
        actor.sector = p.sector;
        actor.targetPos.set(p.x, p.y, p.z);
        actor.targetYaw = p.yaw;
        actor.vx = p.vx;
        actor.vy = p.vy;
        actor.vz = p.vz;
        actor.grounded = p.grounded;
        actor.inTerminal = p.inTerminal;
        actor.hp = p.hp;
        actor.rig.root.visible = p.sector === this.currentSector;
      }
    }

    for (const [id, actor] of this.remoteActors.entries()) {
      if (!incomingIds.has(id)) {
        this.disposeRemoteActor(actor);
        this.remoteActors.delete(id);
      }
    }
  }

  private damagePlayer(amount: number) {
    if (this.invulnTimer > 0 || this.dashTimer > 0 || this.phase !== 'playing') return;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 1.0;
    this.hitFlashTimer = 0.22;
    this.hitstopTimer = 0.045;
    this.shakeIntensity = 0.42;
    audio.playHit();
    this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0)), 0xf43f5e, 14);
    if (this.hp <= 0) {
      this.phase = 'gameover';
      this.clearInputs();
      if (this.operative) this.operative.bodyGroup.visible = true;
      this.pushHud(true);
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const pr = this.getTargetPixelRatio();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(pr);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    // Do not intercept keys when typing inside Terminal input or when UI modal is open
    if (this.phase === 'terminal' || this.uiBlockingInput) return;
    if (e.code === 'Escape') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }
    if (this.phase !== 'playing') return;

    if (e.code === 'Space' && !this.heldKeys.has('Space')) {
      this.jumpJustPressed = true;
    }
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !this.heldKeys.has(e.code)) {
      this.dashJustPressed = true;
    }
    if (e.code === 'KeyF' && !this.heldKeys.has('KeyF')) {
      this.empJustPressed = true;
    }
    if (e.code === 'KeyE' && !this.heldKeys.has('KeyE')) {
      this.interactJustPressed = true;
    }
    if ((e.code === 'KeyQ' || e.code === 'KeyJ') && !this.heldKeys.has(e.code)) {
      this.attackJustPressed = true;
    }
    if (e.code === 'Tab') {
      e.preventDefault();
      const nearby = this.findNearbyTerminalLevel(4.2);
      if (nearby !== null) {
        this.openTerminalMode(nearby);
      } else {
        audio.playError();
        this.setStatus('Dekati komputer terminal terlebih dahulu untuk hack!');
      }
      return;
    }
    if (e.code === 'Digit1' && !e.repeat) {
      this.triggerJammerItem();
      return;
    }
    if (e.code === 'Digit2' && !e.repeat) {
      this.triggerDestroyerItem();
      return;
    }
    if (e.code === 'Digit3' && !e.repeat) {
      this.triggerRemoteHackItem();
      return;
    }

    this.heldKeys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = () => {
    this.clearInputs();
  };

  public updateControlSettings(next: ControlSettings) {
    const prevCameraMode = this.controlSettings.cameraMode;
    this.controlSettings = { ...next };

    if (prevCameraMode !== next.cameraMode) {
      if (next.cameraMode === 'first_person') {
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch > 0.25 ? 0.04 : this.camPitch,
          -1.15,
          1.15
        );
        if (this.operative && this.phase === 'playing') {
          this.operative.bodyGroup.visible = false;
        }
      } else {
        this.camPitch = THREE.MathUtils.clamp(
          this.camPitch < 0.16 ? 0.42 : this.camPitch,
          0.16,
          1.05
        );
        if (this.operative) {
          this.operative.bodyGroup.visible = true;
        }
      }
    }

    if (next.gyroEnabled && !this.gyroBound) {
      this.lastGyroAlpha = null;
      this.lastGyroBeta = null;
      this.lastGyroGamma = null;
      window.addEventListener('deviceorientation', this.handleDeviceOrientation);
      this.gyroBound = true;
    } else if (!next.gyroEnabled && this.gyroBound) {
      window.removeEventListener('deviceorientation', this.handleDeviceOrientation);
      this.gyroBound = false;
      this.lastGyroAlpha = null;
      this.lastGyroBeta = null;
      this.lastGyroGamma = null;
    }
  }

  private getTargetPixelRatio(): number {
    if (this.isSoftwareGl) return 1;
    const scale = this.graphicsSettings?.resolutionScale ?? 1.0;
    return THREE.MathUtils.clamp(scale, 0.5, 2.0);
  }

  private getTargetViewFar(): number {
    const dist = this.graphicsSettings?.viewDistance ?? 'medium';
    if (dist === 'near') return 175;
    if (dist === 'medium') return 290;
    return 460;
  }

  private getTargetFogDensity(): number {
    const dist = this.graphicsSettings?.viewDistance ?? 'medium';
    if (dist === 'near') return 0.019;
    if (dist === 'medium') return 0.014;
    return 0.011;
  }

  private syncBloomPipeline() {
    const wantBloom = !this.isSoftwareGl && this.graphicsSettings.bloom;
    if (wantBloom && !this.composer) {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.composer = new EffectComposer(this.renderer);
      this.composer.setPixelRatio(this.getTargetPixelRatio());
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.42, 0.88);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } else if (!wantBloom && this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
  }

  public updateGraphicsSettings(next: GraphicsSettings) {
    const prev = this.graphicsSettings;
    this.graphicsSettings = { ...next };

    // 1. Resolution / PixelRatio
    const pr = this.getTargetPixelRatio();
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);

    // 2. Dynamic Shadows
    const wantShadows = !this.isSoftwareGl && next.shadows !== 'off';
    const wantShadowType =
      next.shadows === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const wantShadowSize = next.shadows === 'high' ? 2048 : 1024;
    const shadowStateChanged =
      this.renderer.shadowMap.enabled !== wantShadows ||
      this.renderer.shadowMap.type !== wantShadowType;

    this.renderer.shadowMap.enabled = wantShadows;
    this.renderer.shadowMap.type = wantShadowType;
    this.keyLight.castShadow = wantShadows;

    if (this.keyLight.shadow.mapSize.width !== wantShadowSize) {
      this.keyLight.shadow.mapSize.width = wantShadowSize;
      this.keyLight.shadow.mapSize.height = wantShadowSize;
      if (this.keyLight.shadow.map) {
        this.keyLight.shadow.map.dispose();
        this.keyLight.shadow.map = null;
      }
    }

    if (shadowStateChanged) {
      this.renderer.shadowMap.needsUpdate = true;
      this.scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            m.needsUpdate = true;
          }
        }
      });
    }

    // 3. Bloom Post-Processing
    this.syncBloomPipeline();
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
    }

    // 4. Particles
    if (this.dustPoints) {
      this.dustPoints.visible = next.particles;
    }

    // 5. View Distance & Fog
    if (prev.viewDistance !== next.viewDistance) {
      this.camera.far = this.getTargetViewFar();
      this.camera.updateProjectionMatrix();
      if (this.scene.fog && this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.density = this.getTargetFogDensity();
      }
    }

    // Reset FPS pacing timer so targetFps changes apply cleanly
    this.lastRenderTime = 0;
  }

  public recenterGyroCamera() {
    this.camYaw = 0;
    this.camPitch = this.controlSettings.cameraMode === 'first_person' ? 0 : 0.42;
    this.lastGyroAlpha = null;
    this.lastGyroBeta = null;
    this.lastGyroGamma = null;
    this.setStatus('Arah kamera & sensor gyro dikalibrasi ulang.');
  }

  private handleDeviceOrientation = (e: DeviceOrientationEvent) => {
    if (
      this.disposed ||
      !this.controlSettings.gyroEnabled ||
      this.phase !== 'playing'
    ) {
      this.lastGyroAlpha = null;
      this.lastGyroBeta = null;
      this.lastGyroGamma = null;
      return;
    }
    if (e.alpha === null || e.beta === null || e.gamma === null) return;

    if (
      this.lastGyroAlpha === null ||
      this.lastGyroBeta === null ||
      this.lastGyroGamma === null
    ) {
      this.lastGyroAlpha = e.alpha;
      this.lastGyroBeta = e.beta;
      this.lastGyroGamma = e.gamma;
      return;
    }

    const dAlpha = ((e.alpha - this.lastGyroAlpha + 540) % 360) - 180;
    const dBeta = e.beta - this.lastGyroBeta;
    const dGamma = e.gamma - this.lastGyroGamma;

    this.lastGyroAlpha = e.alpha;
    this.lastGyroBeta = e.beta;
    this.lastGyroGamma = e.gamma;

    // Ignore sudden gimbal-lock flips
    if (Math.abs(dAlpha) > 25 || Math.abs(dBeta) > 25 || Math.abs(dGamma) > 25) {
      return;
    }

    const screenAngle =
      window.screen?.orientation?.angle ??
      (window.innerWidth > window.innerHeight ? 90 : 0);

    const yawRaw = Math.abs(dAlpha) > 0.04 ? dAlpha : 0;
    let pitchRaw = 0;
    if (screenAngle === 270 || screenAngle === -90) {
      pitchRaw = Math.abs(dGamma) > 0.04 ? dGamma : 0;
    } else {
      // Landscape 90° or CSS-rotated portrait 0° held sideways
      pitchRaw = Math.abs(dGamma) > 0.04 ? -dGamma : 0;
    }

    const sens = this.controlSettings.gyroSensitivity;
    const invertSign = this.controlSettings.gyroInvertY ? -1 : 1;
    const isFirstPerson = this.controlSettings.cameraMode === 'first_person';
    this.camYaw += yawRaw * 0.018 * sens;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + pitchRaw * 0.014 * sens * invertSign,
      isFirstPerson ? -1.15 : 0.16,
      isFirstPerson ? 1.15 : 1.05
    );
  };

  private handlePointerDown = (e: PointerEvent) => {
    audio.unlock();
    if (!this.uiBlockingInput && e.button === 0 && this.phase === 'playing' && this.dragPointerId === null) {
      this.isDragging = true;
      this.dragPointerId = e.pointerId;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging || this.phase !== 'playing') return;
    if (this.dragPointerId !== null && e.pointerId !== this.dragPointerId) return;
    const rawDx = e.clientX - this.lastPointerX;
    const rawDy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const isRotatedLandscape = window.innerHeight > window.innerWidth;
    const dx = isRotatedLandscape ? rawDy : rawDx;
    const dy = isRotatedLandscape ? -rawDx : rawDy;
    const sens = this.controlSettings.lookSensitivity;
    const isFirstPerson = this.controlSettings.cameraMode === 'first_person';
    this.camYaw -= dx * 0.0055 * sens;
    this.camPitch = THREE.MathUtils.clamp(
      this.camPitch + dy * 0.0045 * sens,
      isFirstPerson ? -1.15 : 0.16,
      isFirstPerson ? 1.15 : 1.05
    );
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.dragPointerId !== null && e.pointerId !== this.dragPointerId) return;
    this.isDragging = false;
    this.dragPointerId = null;
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.controlSettings.cameraMode === 'first_person') return;
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 5.5, 16);
  };

  private findNearbyTerminalLevel(maxDist = 4.2): number | null {
    if (!this.world) return null;
    let bestDist = maxDist;
    let found: number | null = null;
    for (const t of this.world.terminals) {
      const d = t.position.distanceTo(this.playerPos);
      if (d < bestDist) {
        bestDist = d;
        found = t.level;
      }
    }
    return found;
  }

  private tick = (now = performance.now()) => {
    if (this.disposed) return;

    if (!this.isSoftwareGl && this.graphicsSettings.targetFps > 0 && this.lastRenderTime > 0) {
      const minInterval = 1000 / this.graphicsSettings.targetFps;
      if (now - this.lastRenderTime < minInterval - 1.5) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderTime = now;

    const rawDt = Math.max(0.001, (now - this.lastSimTime) / 1000);
    this.lastSimTime = now;
    const dt = Math.min(rawDt, 0.05);
    this.simElapsed += dt;
    const elapsed = this.simElapsed;

    this.fpsSamples++;
    const fpsElapsed = now - this.fpsWindowStart;
    if (fpsElapsed >= 500) {
      this.currentFps = Math.round((this.fpsSamples * 1000) / fpsElapsed);
      this.fpsSamples = 0;
      this.fpsWindowStart = now;
    }

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updateGameplay(dt, elapsed);
      }
    } else {
      this.updateAmbientScene(dt, elapsed);
    }

    this.updateRemotePlayers(dt, elapsed);

    // Update atmospheric floating dust motes smoothly around the player (skip when particles disabled)
    if (this.graphicsSettings.particles) {
      const count = this.dustPositions.length / 3;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        this.dustPositions[idx + 1] += dt * (0.14 + (i % 5) * 0.03);
        this.dustPositions[idx] += Math.sin(elapsed * 0.6 + i) * dt * 0.12;
        if (this.dustPositions[idx + 1] > 9.0) {
          this.dustPositions[idx + 1] = 0.25;
        }
        // Keep dust volume centered around player Z so corridor always has atmospheric depth
        if (this.dustPositions[idx + 2] - this.playerPos.z > 22) {
          this.dustPositions[idx + 2] -= 44;
        } else if (this.dustPositions[idx + 2] - this.playerPos.z < -22) {
          this.dustPositions[idx + 2] += 44;
        }
      }
      (this.dustGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    this.playerFillLight.position.set(
      this.playerPos.x,
      this.playerPos.y + 1.9,
      this.playerPos.z + 0.6
    );

    if (this.composer && this.graphicsSettings.bloom && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (now - this.lastHudPush > 90) {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateAmbientScene(dt: number, elapsed: number) {
    if (this.operative) {
      this.operative.bodyGroup.visible = true;
    }
    if (this.phase === 'title') {
      // Atmospheric live-world camera pan on Title Screen
      const panAngle = elapsed * 0.18;
      this.camera.position.set(
        Math.sin(panAngle) * 14,
        7.5 + Math.sin(elapsed * 0.35) * 1.2,
        4 + Math.cos(panAngle) * 11
      );
      this.camera.lookAt(0, 1.5, -14);
    } else if (this.phase === 'terminal') {
      // Realistic human two-handed laptop hacking pose (hide carried laptop so it doesn't clip)
      this.operative.laptopGroup.visible = true;
      this.operative.carriedLaptop.visible = false;
      this.operative.laptopLid.rotation.x = THREE.MathUtils.damp(
        this.operative.laptopLid.rotation.x,
        -0.32,
        10,
        dt
      );
      this.operative.leftArm.rotation.x = THREE.MathUtils.damp(this.operative.leftArm.rotation.x, -0.58, 10, dt);
      this.operative.rightArm.rotation.x = THREE.MathUtils.damp(this.operative.rightArm.rotation.x, -0.58, 10, dt);
      this.operative.leftElbow.rotation.x = THREE.MathUtils.damp(this.operative.leftElbow.rotation.x, -1.05, 10, dt);
      this.operative.rightElbow.rotation.x = THREE.MathUtils.damp(this.operative.rightElbow.rotation.x, -1.05, 10, dt);
      this.operative.headGroup.rotation.x = THREE.MathUtils.damp(this.operative.headGroup.rotation.x, 0.28, 8, dt);
      this.operative.spineGroup.rotation.x = THREE.MathUtils.damp(this.operative.spineGroup.rotation.x, 0.08, 8, dt);
    }
  }

  private updateRemotePlayers(dt: number, elapsed: number) {
    for (const actor of this.remoteActors.values()) {
      const visible = actor.sector === this.currentSector;
      actor.rig.root.visible = visible;
      if (!visible) continue;

      actor.currentPos.x = THREE.MathUtils.damp(actor.currentPos.x, actor.targetPos.x, 14, dt);
      actor.currentPos.y = THREE.MathUtils.damp(actor.currentPos.y, actor.targetPos.y, 14, dt);
      actor.currentPos.z = THREE.MathUtils.damp(actor.currentPos.z, actor.targetPos.z, 14, dt);
      actor.rig.root.position.copy(actor.currentPos);

      let diff = actor.targetYaw - actor.currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.currentYaw += diff * (1 - Math.exp(-14 * dt));
      actor.rig.root.rotation.y = actor.currentYaw;

      if (actor.empVisualTimer > 0) {
        actor.empVisualTimer -= dt;
        const prog = 1 - actor.empVisualTimer / 0.45;
        const scale = 1 + prog * 9.5;
        actor.rig.empRing.scale.set(scale, scale, 1);
        (actor.rig.empRing.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.85;
      } else {
        (actor.rig.empRing.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      const speed = Math.hypot(actor.vx, actor.vz);
      const speedRatio = Math.min(1, speed / 7.6);
      const phase = elapsed * 11.5;

      if (actor.inTerminal) {
        actor.rig.laptopGroup.visible = true;
        actor.rig.laptopLid.rotation.x = THREE.MathUtils.damp(actor.rig.laptopLid.rotation.x, -0.32, 10, dt);
        actor.rig.leftArm.rotation.x = THREE.MathUtils.damp(actor.rig.leftArm.rotation.x, -0.58, 10, dt);
        actor.rig.rightArm.rotation.x = THREE.MathUtils.damp(actor.rig.rightArm.rotation.x, -0.58, 10, dt);
        actor.rig.leftElbow.rotation.x = THREE.MathUtils.damp(actor.rig.leftElbow.rotation.x, -1.05, 10, dt);
        actor.rig.rightElbow.rotation.x = THREE.MathUtils.damp(actor.rig.rightElbow.rotation.x, -1.05, 10, dt);
        actor.rig.headGroup.rotation.x = THREE.MathUtils.damp(actor.rig.headGroup.rotation.x, 0.28, 8, dt);
        actor.rig.spineGroup.rotation.x = THREE.MathUtils.damp(actor.rig.spineGroup.rotation.x, 0.08, 8, dt);
      } else {
        actor.rig.laptopGroup.visible = false;
        if (!actor.grounded) {
          actor.rig.leftLeg.rotation.x = THREE.MathUtils.damp(actor.rig.leftLeg.rotation.x, -0.45, 10, dt);
          actor.rig.rightLeg.rotation.x = THREE.MathUtils.damp(actor.rig.rightLeg.rotation.x, 0.25, 10, dt);
          actor.rig.leftKnee.rotation.x = THREE.MathUtils.damp(actor.rig.leftKnee.rotation.x, 0.72, 10, dt);
          actor.rig.rightKnee.rotation.x = THREE.MathUtils.damp(actor.rig.rightKnee.rotation.x, 0.48, 10, dt);
          actor.rig.leftArm.rotation.x = THREE.MathUtils.damp(actor.rig.leftArm.rotation.x, -0.55, 10, dt);
          actor.rig.rightArm.rotation.x = THREE.MathUtils.damp(actor.rig.rightArm.rotation.x, 0.35, 10, dt);
        } else if (speedRatio > 0.08) {
          const legSwing = Math.sin(phase) * 0.62 * speedRatio;
          const armSwing = Math.sin(phase) * 0.52 * speedRatio;
          actor.rig.bodyGroup.position.y = Math.abs(Math.sin(phase)) * 0.045 * speedRatio;
          actor.rig.leftLeg.rotation.x = legSwing;
          actor.rig.rightLeg.rotation.x = -legSwing;
          actor.rig.leftKnee.rotation.x = Math.max(0.08, -Math.cos(phase) * 0.68 * speedRatio + 0.18);
          actor.rig.rightKnee.rotation.x = Math.max(0.08, Math.cos(phase) * 0.68 * speedRatio + 0.18);
          actor.rig.leftArm.rotation.x = -armSwing;
          actor.rig.rightArm.rotation.x = armSwing * 0.85;
          actor.rig.leftElbow.rotation.x = -0.52 * speedRatio - 0.12;
          actor.rig.rightElbow.rotation.x = -0.38 * speedRatio - 0.15;
          actor.rig.spineGroup.rotation.x = 0.1 * speedRatio;
          actor.rig.spineGroup.rotation.y = Math.sin(phase) * -0.09 * speedRatio;
        } else {
          const breath = Math.sin(elapsed * 2.1);
          actor.rig.bodyGroup.position.y = THREE.MathUtils.damp(actor.rig.bodyGroup.position.y, breath * 0.006, 8, dt);
          actor.rig.leftLeg.rotation.x = THREE.MathUtils.damp(actor.rig.leftLeg.rotation.x, 0.03, 10, dt);
          actor.rig.rightLeg.rotation.x = THREE.MathUtils.damp(actor.rig.rightLeg.rotation.x, -0.03, 10, dt);
          actor.rig.leftKnee.rotation.x = THREE.MathUtils.damp(actor.rig.leftKnee.rotation.x, 0.04, 10, dt);
          actor.rig.rightKnee.rotation.x = THREE.MathUtils.damp(actor.rig.rightKnee.rotation.x, 0.04, 10, dt);
          actor.rig.leftArm.rotation.x = THREE.MathUtils.damp(actor.rig.leftArm.rotation.x, breath * 0.03, 8, dt);
          actor.rig.rightArm.rotation.x = THREE.MathUtils.damp(actor.rig.rightArm.rotation.x, -breath * 0.02, 8, dt);
          actor.rig.leftElbow.rotation.x = THREE.MathUtils.damp(actor.rig.leftElbow.rotation.x, -0.14, 10, dt);
          actor.rig.rightElbow.rotation.x = THREE.MathUtils.damp(actor.rig.rightElbow.rotation.x, -0.22, 10, dt);
          actor.rig.spineGroup.rotation.x = THREE.MathUtils.damp(actor.rig.spineGroup.rotation.x, breath * 0.015, 8, dt);
          actor.rig.spineGroup.rotation.y = THREE.MathUtils.damp(actor.rig.spineGroup.rotation.y, 0, 8, dt);
          actor.rig.headGroup.rotation.x = THREE.MathUtils.damp(actor.rig.headGroup.rotation.x, breath * 0.02, 8, dt);
        }
      }
    }
  }

  private updateGameplay(dt: number, elapsed: number) {
    if (!this.world) return;

    // 1. Cooldowns & Regens
    if (this.statusTimer > 0) {
      this.statusTimer -= dt;
      if (this.statusTimer <= 0) this.statusMessage = '';
    }
    if (this.jammerTimer > 0) {
      this.jammerTimer = Math.max(0, this.jammerTimer - dt);
    }
    this.empCharge = Math.min(this.maxEmpCharge, this.empCharge + dt * 9);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      this.operative.visorMat.emissive.setHex(
        this.hitFlashTimer > 0 ? 0xf43f5e : SECTORS[this.currentSector - 1].accentColor
      );
    }
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 10, dt);

    // 2. Edge-triggered Actions
    if (this.jumpJustPressed) {
      this.jumpBufferTimer = 0.13;
      this.jumpJustPressed = false;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    if (this.dashJustPressed) {
      this.dashJustPressed = false;
      if (this.dashCooldown <= 0) {
        this.dashTimer = 0.2;
        this.dashCooldown = 1.05;
        audio.playDash();
        this.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0x38bdf8, 10);
      }
    }

    if (this.empJustPressed) {
      this.empJustPressed = false;
      this.triggerEmp();
    }

    if (this.attackJustPressed) {
      this.attackJustPressed = false;
      if (this.attackCooldown <= 0) {
        this.performMeleeAttack();
      }
    }

    if (this.interactJustPressed) {
      this.interactJustPressed = false;
      const nearby = this.findNearbyTerminalLevel(4.2);
      if (nearby !== null) {
        this.openTerminalMode(nearby);
        return;
      } else {
        audio.playError();
        this.setStatus('Dekati komputer terminal terlebih dahulu untuk melakukan hack!');
      }
    }

    // 3. Movement vector relative to camera yaw (supports both D-pad/WASD and 360° analog joystick)
    const keyX =
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);
    const keyZ =
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0) -
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0);

    const inputX = keyX !== 0 ? keyX : this.virtualAnalog.x;
    const inputZ = keyZ !== 0 ? keyZ : this.virtualAnalog.z;

    _forward.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    _right.set(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    _moveVec.set(0, 0, 0);
    _moveVec.addScaledVector(_forward, -inputZ);
    _moveVec.addScaledVector(_right, inputX);

    const rawMag = _moveVec.length();
    const isMoving = rawMag > 0.04;
    const moveStrength = Math.min(1, rawMag);
    const isFirstPerson = this.controlSettings.cameraMode === 'first_person';
    if (isMoving) {
      _moveVec.divideScalar(rawMag);
    }

    if (isFirstPerson) {
      // Align operative facing with first-person camera direction
      const lookYaw = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
      let diff = lookYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-22 * dt));
    } else if (isMoving) {
      const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
      // Shortest-angle lerp
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-14 * dt));
    }

    const baseSpeed = 7.6;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpeed = 19.5;
      const dashX = isFirstPerson && isMoving ? _moveVec.x : Math.sin(this.playerYaw);
      const dashZ = isFirstPerson && isMoving ? _moveVec.z : Math.cos(this.playerYaw);
      this.playerVel.x = dashX * dashSpeed;
      this.playerVel.z = dashZ * dashSpeed;
    } else if (isMoving) {
      const targetSpeed = baseSpeed * moveStrength;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, _moveVec.x * targetSpeed, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, _moveVec.z * targetSpeed, 14, dt);
      if (this.grounded) audio.playFootstep(elapsed);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 14, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 14, dt);
    }

    // 4. Jump with Coyote Time & Input Buffer
    if (this.grounded) {
      this.coyoteTimer = 0.12;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.playerVel.y = 9.4;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      audio.playJump();
      // Squash & stretch impulse
      this.operative.bodyGroup.scale.set(0.86, 1.18, 0.86);
    }

    // Gravity
    this.playerVel.y -= 24 * dt;

    // 5. Integrate X/Z and collide against platforms & closed Blast Gates
    const playerRadius = 0.42;
    const prevY = this.playerPos.y;
    const prevZ = this.playerPos.z;

    this.playerPos.x += this.playerVel.x * dt;
    this.playerPos.z += this.playerVel.z * dt;

    // Arena boundary clamp
    this.playerPos.x = THREE.MathUtils.clamp(
      this.playerPos.x,
      -this.world.maxHalfWidth,
      this.world.maxHalfWidth
    );
    this.playerPos.z = THREE.MathUtils.clamp(
      this.playerPos.z,
      this.world.minZ + 1,
      this.world.maxZ - 1
    );

    // Platform horizontal & vertical collision
    let floorY = 0;
    for (const p of this.world.platforms) {
      const withinX =
        this.playerPos.x + playerRadius > p.minX &&
        this.playerPos.x - playerRadius < p.maxX;
      const withinZ =
        this.playerPos.z + playerRadius > p.minZ &&
        this.playerPos.z - playerRadius < p.maxZ;

      if (withinX && withinZ) {
        if (prevY >= p.maxY - 0.24 && this.playerVel.y <= 0) {
          floorY = Math.max(floorY, p.maxY);
        } else if (this.playerPos.y < p.maxY - 0.16) {
          // Push out horizontally along shallowest overlap
          const overlapL = Math.abs(this.playerPos.x + playerRadius - p.minX);
          const overlapR = Math.abs(p.maxX - (this.playerPos.x - playerRadius));
          const overlapF = Math.abs(this.playerPos.z + playerRadius - p.minZ);
          const overlapB = Math.abs(p.maxZ - (this.playerPos.z - playerRadius));
          const minOverlap = Math.min(overlapL, overlapR, overlapF, overlapB);
          if (minOverlap === overlapL) {
            this.playerPos.x = p.minX - playerRadius;
            if (this.playerVel.x > 0) this.playerVel.x = 0;
          } else if (minOverlap === overlapR) {
            this.playerPos.x = p.maxX + playerRadius;
            if (this.playerVel.x < 0) this.playerVel.x = 0;
          } else if (minOverlap === overlapF) {
            this.playerPos.z = p.minZ - playerRadius;
            if (this.playerVel.z > 0) this.playerVel.z = 0;
          } else {
            this.playerPos.z = p.maxZ + playerRadius;
            if (this.playerVel.z < 0) this.playerVel.z = 0;
          }
        }
      }
    }

    // Closed Blast Gate barrier collision (anti-tunneling segment check for dashes)
    for (const gate of this.world.gates) {
      const targetOpen = this.clearedLevels.has(gate.levelRequired) ? 1 : 0;
      gate.openProgress = THREE.MathUtils.damp(gate.openProgress, targetOpen, 7, dt);
      const closedDoorOffset = gate.halfWidth / 2;
      const slideDist = gate.halfWidth + 0.35;
      gate.rig.leftDoor.position.x = -closedDoorOffset - gate.openProgress * slideDist;
      gate.rig.rightDoor.position.x = closedDoorOffset + gate.openProgress * slideDist;

      if (targetOpen === 0 && Math.abs(this.playerPos.x) < gate.halfWidth + 0.42 && this.playerPos.y < 4.3) {
        const crossedFrontToBack = prevZ >= gate.zPos && this.playerPos.z < gate.zPos + 0.72;
        const crossedBackToFront = prevZ <= gate.zPos && this.playerPos.z > gate.zPos - 0.72;
        const insideDoorZone = Math.abs(this.playerPos.z - gate.zPos) < 0.72;

        if (insideDoorZone || crossedFrontToBack || crossedBackToFront) {
          this.playerPos.z = prevZ >= gate.zPos ? gate.zPos + 0.72 : gate.zPos - 0.72;
          this.playerVel.z = 0;
          if (!this.statusMessage) {
            this.setStatus(
              `Gerbang terkunci! Dekati Komputer Bandit ${String(gate.levelRequired).padStart(2, '0')} lalu tekan HACK.`
            );
          }
        }
      }
    }

    // Vertical integration
    this.playerPos.y += this.playerVel.y * dt;
    if (this.playerPos.y <= floorY) {
      if (!this.grounded && this.playerVel.y < -5) {
        this.operative.bodyGroup.scale.set(1.15, 0.84, 1.15);
      }
      this.playerPos.y = floorY;
      this.playerVel.y = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // 6. Animate Realistic Human Operative Rig
    this.operative.laptopGroup.visible = false;
    this.operative.carriedLaptop.visible = true;
    this.operative.root.position.copy(this.playerPos);
    this.operative.root.rotation.y = this.playerYaw;
    this.operative.bodyGroup.scale.x = THREE.MathUtils.damp(this.operative.bodyGroup.scale.x, 1, 12, dt);
    this.operative.bodyGroup.scale.y = THREE.MathUtils.damp(this.operative.bodyGroup.scale.y, 1, 12, dt);
    this.operative.bodyGroup.scale.z = THREE.MathUtils.damp(this.operative.bodyGroup.scale.z, 1, 12, dt);

    const speedRatio = Math.min(1, Math.hypot(this.playerVel.x, this.playerVel.z) / baseSpeed);
    const strideFreq = 11.5;
    const phase = elapsed * strideFreq;

    if (!this.grounded) {
      // Airborne human jump/fall pose: knees slightly tucked, arms balanced out
      this.operative.leftLeg.rotation.x = THREE.MathUtils.damp(this.operative.leftLeg.rotation.x, -0.45, 10, dt);
      this.operative.rightLeg.rotation.x = THREE.MathUtils.damp(this.operative.rightLeg.rotation.x, 0.25, 10, dt);
      this.operative.leftKnee.rotation.x = THREE.MathUtils.damp(this.operative.leftKnee.rotation.x, 0.72, 10, dt);
      this.operative.rightKnee.rotation.x = THREE.MathUtils.damp(this.operative.rightKnee.rotation.x, 0.48, 10, dt);
      this.operative.leftArm.rotation.x = THREE.MathUtils.damp(this.operative.leftArm.rotation.x, -0.55, 10, dt);
      this.operative.rightArm.rotation.x = THREE.MathUtils.damp(this.operative.rightArm.rotation.x, 0.35, 10, dt);
      this.operative.leftElbow.rotation.x = THREE.MathUtils.damp(this.operative.leftElbow.rotation.x, -0.6, 10, dt);
      this.operative.rightElbow.rotation.x = THREE.MathUtils.damp(this.operative.rightElbow.rotation.x, -0.5, 10, dt);
      this.operative.bodyGroup.position.y = THREE.MathUtils.damp(this.operative.bodyGroup.position.y, 0, 12, dt);
      this.operative.spineGroup.rotation.x = THREE.MathUtils.damp(this.operative.spineGroup.rotation.x, 0.12, 10, dt);
      this.operative.spineGroup.rotation.y = THREE.MathUtils.damp(this.operative.spineGroup.rotation.y, 0, 10, dt);
    } else if (isMoving && speedRatio > 0.08) {
      // Natural human running/walking gait with knee bend, elbow bend, torso counter-twist & vertical bob
      const legSwing = Math.sin(phase) * 0.62 * speedRatio;
      const armSwing = Math.sin(phase) * 0.52 * speedRatio;
      const leftKneeBend = Math.max(0.08, -Math.cos(phase) * 0.68 * speedRatio + 0.18);
      const rightKneeBend = Math.max(0.08, Math.cos(phase) * 0.68 * speedRatio + 0.18);
      const bob = Math.abs(Math.sin(phase)) * 0.045 * speedRatio;

      this.operative.bodyGroup.position.y = THREE.MathUtils.damp(this.operative.bodyGroup.position.y, bob, 16, dt);
      this.operative.leftLeg.rotation.x = legSwing;
      this.operative.rightLeg.rotation.x = -legSwing;
      this.operative.leftKnee.rotation.x = leftKneeBend;
      this.operative.rightKnee.rotation.x = rightKneeBend;

      this.operative.leftArm.rotation.x = -armSwing;
      this.operative.rightArm.rotation.x = armSwing * 0.85;
      this.operative.leftElbow.rotation.x = THREE.MathUtils.damp(this.operative.leftElbow.rotation.x, -0.52 * speedRatio - 0.12, 12, dt);
      this.operative.rightElbow.rotation.x = THREE.MathUtils.damp(this.operative.rightElbow.rotation.x, -0.38 * speedRatio - 0.15, 12, dt);

      // Subtle forward lean & spine counter-rotation
      this.operative.spineGroup.rotation.x = THREE.MathUtils.damp(this.operative.spineGroup.rotation.x, 0.1 * speedRatio, 10, dt);
      this.operative.spineGroup.rotation.y = Math.sin(phase) * -0.09 * speedRatio;
      this.operative.headGroup.rotation.x = THREE.MathUtils.damp(this.operative.headGroup.rotation.x, -0.06 * speedRatio, 10, dt);
      this.operative.headGroup.rotation.y = THREE.MathUtils.damp(this.operative.headGroup.rotation.y, 0, 10, dt);
    } else {
      // Natural human idle breathing & relaxed stance
      const breath = Math.sin(elapsed * 2.1);
      this.operative.bodyGroup.position.y = THREE.MathUtils.damp(this.operative.bodyGroup.position.y, breath * 0.006, 8, dt);
      this.operative.leftLeg.rotation.x = THREE.MathUtils.damp(this.operative.leftLeg.rotation.x, 0.03, 10, dt);
      this.operative.rightLeg.rotation.x = THREE.MathUtils.damp(this.operative.rightLeg.rotation.x, -0.03, 10, dt);
      this.operative.leftKnee.rotation.x = THREE.MathUtils.damp(this.operative.leftKnee.rotation.x, 0.04, 10, dt);
      this.operative.rightKnee.rotation.x = THREE.MathUtils.damp(this.operative.rightKnee.rotation.x, 0.04, 10, dt);
      this.operative.leftArm.rotation.x = THREE.MathUtils.damp(this.operative.leftArm.rotation.x, breath * 0.03, 8, dt);
      this.operative.rightArm.rotation.x = THREE.MathUtils.damp(this.operative.rightArm.rotation.x, -breath * 0.02, 8, dt);
      this.operative.leftElbow.rotation.x = THREE.MathUtils.damp(this.operative.leftElbow.rotation.x, -0.14, 10, dt);
      this.operative.rightElbow.rotation.x = THREE.MathUtils.damp(this.operative.rightElbow.rotation.x, -0.22, 10, dt);
      this.operative.spineGroup.rotation.x = THREE.MathUtils.damp(this.operative.spineGroup.rotation.x, breath * 0.015, 8, dt);
      this.operative.spineGroup.rotation.y = THREE.MathUtils.damp(this.operative.spineGroup.rotation.y, 0, 8, dt);
      this.operative.headGroup.rotation.x = THREE.MathUtils.damp(this.operative.headGroup.rotation.x, breath * 0.02, 8, dt);
      this.operative.headGroup.rotation.y = THREE.MathUtils.damp(this.operative.headGroup.rotation.y, Math.sin(elapsed * 0.65) * 0.08, 6, dt);
    }

    if (this.meleeAnimTimer > 0) {
      this.meleeAnimTimer = Math.max(0, this.meleeAnimTimer - dt);
      const prog = 1 - this.meleeAnimTimer / 0.26;
      const swing = Math.sin(prog * Math.PI);
      this.operative.rightArm.rotation.x = -1.45 * swing;
      this.operative.rightArm.rotation.z = -0.35 * swing;
      this.operative.rightElbow.rotation.x = -0.35 * swing;
      this.operative.spineGroup.rotation.y = 0.48 * swing;
      this.operative.meleeArc.rotation.z = -Math.PI / 2 + (prog - 0.5) * 1.4;
      this.operative.meleeArc.scale.setScalar(0.9 + prog * 0.35);
      (this.operative.meleeArc.material as THREE.MeshBasicMaterial).opacity =
        Math.sin(prog * Math.PI) * 0.92;
    } else {
      this.operative.rightArm.rotation.z = THREE.MathUtils.damp(this.operative.rightArm.rotation.z, 0, 12, dt);
      (this.operative.meleeArc.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    if (this.empVisualTimer > 0) {
      this.empVisualTimer -= dt;
      const prog = 1 - this.empVisualTimer / 0.45;
      const scale = 1 + prog * 9.5;
      this.operative.empRing.scale.set(scale, scale, 1);
      (this.operative.empRing.material as THREE.MeshBasicMaterial).opacity =
        (1 - prog) * 0.85;
    } else {
      (this.operative.empRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // 7. Update Terminals, Lasers, Drones, Pickups, Bolts, Particles
    for (const term of this.world.terminals) {
      const dist = term.position.distanceTo(this.playerPos);
      const pulse = 0.4 + Math.sin(elapsed * 3.5) * 0.15;
      (term.rig.haloRing.material as THREE.MeshBasicMaterial).opacity =
        dist < 4.2 ? 0.95 : pulse;
    }

    for (const laser of this.world.lasers) {
      if (laser.disabledTimer > 0) {
        laser.disabledTimer -= dt;
        if (laser.disabledTimer <= 0) laser.mesh.visible = true;
        continue;
      }
      const ly = laser.baseY + Math.sin(elapsed * laser.speed + laser.phase) * laser.ampY;
      laser.mesh.position.y = ly;
      if (
        Math.abs(this.playerPos.z - laser.zPos) < 0.42 &&
        Math.abs(this.playerPos.x) < laser.halfSpanX &&
        this.playerPos.y + 0.08 < ly + 0.14 &&
        this.playerPos.y + 1.54 > ly - 0.14
      ) {
        this.damagePlayer(laser.damage);
      }
    }

    for (const drone of this.world.drones) {
      if (drone.destroyed) continue;
      drone.rig.gyroRing.rotation.z += dt * 2.5;
      const rotorSpeed = drone.stunTimer > 0 ? 1.5 : 22.0;
      drone.rig.rotorLeft.rotation.y += dt * rotorSpeed;
      drone.rig.rotorRight.rotation.y -= dt * rotorSpeed;

      // Decay melee knockback velocity cleanly & keep drones within arena
      if (drone.knockbackVel.lengthSq() > 0.001) {
        drone.homePos.addScaledVector(drone.knockbackVel, dt);
        drone.homePos.x = THREE.MathUtils.clamp(
          drone.homePos.x,
          -this.world.maxHalfWidth,
          this.world.maxHalfWidth
        );
        drone.homePos.z = THREE.MathUtils.clamp(
          drone.homePos.z,
          this.world.minZ + 2,
          this.world.maxZ - 2
        );
        drone.knockbackVel.multiplyScalar(Math.exp(-8 * dt));
      }

      if (drone.hitFlashTimer > 0) {
        drone.hitFlashTimer -= dt;
        if (drone.hitFlashTimer <= 0) {
          drone.rig.eyeMat.emissive.setHex(drone.stunTimer > 0 ? 0x38bdf8 : 0xef4444);
        }
      }

      if (drone.rig.hpBarGroup.visible) {
        drone.rig.hpBarGroup.lookAt(this.camera.position);
      }

      if (drone.stunTimer > 0) {
        drone.stunTimer -= dt;
        drone.rig.coreGroup.position.y = THREE.MathUtils.damp(
          drone.rig.coreGroup.position.y,
          0.85,
          10,
          dt
        );
        if (drone.stunTimer <= 0) {
          drone.rig.stunSparkGroup.visible = false;
          drone.rig.eyeMat.color.setHex(0xef4444);
          drone.rig.eyeMat.emissive.setHex(0xef4444);
        }
        continue;
      }

      const hoverTargetY = 1.45 + Math.sin(elapsed * 3 + drone.phase) * 0.18;
      drone.rig.coreGroup.position.y = THREE.MathUtils.damp(
        drone.rig.coreGroup.position.y,
        hoverTargetY,
        10,
        dt
      );
      const offset = Math.sin(elapsed * (drone.speed * 0.45) + drone.phase) * drone.patrolAmp;
      const dpos = drone.rig.root.position;
      if (drone.patrolAxis === 'x') {
        dpos.x = drone.homePos.x + offset;
        dpos.z = drone.homePos.z;
      } else {
        dpos.x = drone.homePos.x;
        dpos.z = drone.homePos.z + offset;
      }

      const toPlayer = _moveVec.copy(this.playerPos).sub(dpos);
      const dist = toPlayer.length();
      const isJammed = this.jammerTimer > 0;
      if (!isJammed && dist < drone.detectRange) {
        const lookYaw = Math.atan2(toPlayer.x, toPlayer.z);
        drone.rig.root.rotation.y = lookYaw;

        if (drone.cooldownTimer > 0) {
          drone.cooldownTimer -= dt;
        } else if (drone.windupTimer <= 0) {
          // Visible windup telegraph!
          drone.windupTimer = drone.windupDuration;
          drone.rig.eyeMat.color.setHex(0xfbbf24);
          drone.rig.eyeMat.emissive.setHex(0xfbbf24);
        } else {
          drone.windupTimer -= dt;
          if (drone.windupTimer <= 0) {
            drone.rig.eyeMat.color.setHex(0xef4444);
            drone.rig.eyeMat.emissive.setHex(0xef4444);
            drone.cooldownTimer = drone.fireCooldown;
            this.fireDroneBolt(dpos, this.playerPos, drone.boltSpeed, drone.boltDamage);
          }
        }
      } else {
        drone.windupTimer = 0;
        if (isJammed) {
          drone.rig.eyeMat.color.setHex(0x818cf8);
          drone.rig.eyeMat.emissive.setHex(0x6366f1);
        } else {
          drone.rig.eyeMat.color.setHex(0xef4444);
          drone.rig.eyeMat.emissive.setHex(0xef4444);
        }
      }

      if (!isJammed && dist < 1.05 && Math.abs(this.playerPos.y - dpos.y) < 1.5) {
        this.damagePlayer(drone.contactDamage);
      }
    }

    for (const bolt of this.bolts) {
      if (!bolt.active) continue;
      bolt.life -= dt;
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.mesh.position.copy(bolt.pos);

      // Stop bolts at closed Blast Gates, floor, or arena limits
      let blockedByGate = false;
      for (const gate of this.world.gates) {
        if (
          !this.clearedLevels.has(gate.levelRequired) &&
          Math.abs(bolt.pos.z - gate.zPos) < 0.65 &&
          bolt.pos.y < 4.3
        ) {
          blockedByGate = true;
          break;
        }
      }
      if (
        blockedByGate ||
        bolt.pos.y < 0.08 ||
        Math.abs(bolt.pos.x) > this.world.maxHalfWidth + 1 ||
        bolt.pos.z < this.world.minZ ||
        bolt.pos.z > this.world.maxZ
      ) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }

      if (
        bolt.pos.distanceTo(
          _tempPos(this.playerPos.x, this.playerPos.y + 1.0, this.playerPos.z)
        ) < 0.72
      ) {
        bolt.active = false;
        bolt.mesh.visible = false;
        this.damagePlayer(bolt.damage);
        continue;
      }
      if (bolt.life <= 0) {
        bolt.active = false;
        bolt.mesh.visible = false;
      }
    }

    for (const pk of this.world.pickups) {
      if (pk.collected) continue;
      pk.rig.crystal.rotation.y += dt * 2.2;
      pk.rig.ring.rotation.x += dt * 1.6;
      if (pk.position.distanceTo(this.playerPos) < 1.45) {
        pk.collected = true;
        pk.rig.root.visible = false;
        audio.playPickup();
        const burstColor =
          pk.kind === 'emp'
            ? 0x38bdf8
            : pk.kind === 'shield'
            ? 0x22c55e
            : pk.kind === 'jammer'
            ? 0xa855f7
            : pk.kind === 'destroyer'
            ? 0xf97316
            : 0xfbbf24;
        if (pk.kind === 'emp') {
          this.empCharge = Math.min(this.maxEmpCharge, this.empCharge + 40);
          this.setStatus('+40% Energi EMP & +75 Skor!');
        } else if (pk.kind === 'shield') {
          this.hp = Math.min(this.maxHp, this.hp + 25);
          this.setStatus('+25 Integritas Shield & +75 Skor!');
        } else if (pk.kind === 'jammer') {
          this.powerItems.jammer = Math.min(5, this.powerItems.jammer + 1);
          this.setStatus('+1 Jammer Drone [1] (Anti-Deteksi Drone 10dtk)!');
        } else if (pk.kind === 'destroyer') {
          this.powerItems.destroyer = Math.min(5, this.powerItems.destroyer + 1);
          this.setStatus('+1 Penghancur Drone Serta Merta [2]!');
        } else {
          this.powerItems.remoteHack = Math.min(5, this.powerItems.remoteHack + 1);
          this.setStatus('+1 Item Hack Dari Jauh [3]!');
        }
        this.score += 75;
        this.spawnBurst(pk.position, burstColor, 10);
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 14 * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - p.life / p.maxLife;
    }

    // 8. Camera Tracking (First-Person Eye Mode vs Steady Locked Third-Person Orbit)
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    this.operative.bodyGroup.visible = !isFirstPerson;

    if (isFirstPerson) {
      const eyeX = this.playerPos.x;
      const eyeY = this.playerPos.y + 1.56;
      const eyeZ = this.playerPos.z;
      const cosP = Math.cos(this.camPitch);
      this.camera.position.set(eyeX + shakeX, eyeY + shakeY, eyeZ);
      _camLookTarget.set(
        eyeX - Math.sin(this.camYaw) * cosP * 10,
        eyeY - Math.sin(this.camPitch) * 10,
        eyeZ - Math.cos(this.camYaw) * cosP * 10
      );
      this.camera.lookAt(_camLookTarget);
    } else {
      const targetY = this.playerPos.y + 1.35;
      _camLookTarget.set(this.playerPos.x, targetY, this.playerPos.z);

      let effDist = this.camDist;
      const cosP = Math.cos(this.camPitch);
      const sinP = Math.sin(this.camPitch);
      const dirX = Math.sin(this.camYaw) * cosP;
      const dirY = (0.45 / Math.max(1, this.camDist)) + sinP;
      const dirZ = Math.cos(this.camYaw) * cosP;

      // Prevent TPS camera from clipping behind solid Blast Gate walls
      if (Math.abs(dirZ) > 0.05) {
        for (const gate of this.world.gates) {
          const wallTop = 4.1;
          const gatePlaneZ = gate.zPos + (dirZ > 0 ? -0.68 : 0.68);
          const t = (gatePlaneZ - this.playerPos.z) / dirZ;
          if (t > 0.6 && t < effDist) {
            const hitX = this.playerPos.x + dirX * t;
            const isSolidAtHit =
              !this.clearedLevels.has(gate.levelRequired) ||
              Math.abs(hitX) >= gate.halfWidth;
            if (!isSolidAtHit) continue;
            const hitY = targetY + dirY * t;
            if (hitY < wallTop) {
              effDist = Math.max(1.8, t - 0.25);
            }
          }
        }
      }

      const horizDist = cosP * effDist;
      const vertDist = sinP * effDist;
      _camDesired.set(
        this.playerPos.x + Math.sin(this.camYaw) * horizDist,
        this.playerPos.y + 1.8 + vertDist,
        this.playerPos.z + Math.cos(this.camYaw) * horizDist
      );
      // Zero lag-swing so walking/jumping never rotates or shifts camera angle unless camera is moved
      this.camPosSmooth.copy(_camDesired);
      this.camera.position.set(
        this.camPosSmooth.x + shakeX,
        this.camPosSmooth.y + shakeY,
        this.camPosSmooth.z
      );
      this.camera.lookAt(_camLookTarget);
    }

    // Follow player with directional shadow frustum
    this.keyLight.position.set(this.playerPos.x + 14, 26, this.playerPos.z + 14);
    this.keyLight.target.position.copy(this.playerPos);
  }

  private fireDroneBolt(
    fromPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    boltSpeed = 11.5,
    boltDamage = 14
  ) {
    for (const b of this.bolts) {
      if (!b.active) {
        b.active = true;
        b.life = 2.6;
        b.damage = boltDamage;
        b.pos.set(fromPos.x, fromPos.y + 1.4, fromPos.z);
        b.vel
          .set(targetPos.x - fromPos.x, targetPos.y + 0.9 - (fromPos.y + 1.4), targetPos.z - fromPos.z)
          .normalize()
          .multiplyScalar(boltSpeed);
        b.mesh.position.copy(b.pos);
        b.mesh.visible = true;
        break;
      }
    }
  }

  private performMeleeAttack() {
    this.attackCooldown = 0.42;
    this.meleeAnimTimer = 0.26;
    if (!this.world) {
      audio.playMeleeSwing();
      return;
    }

    // Strictly target ONE closest active Sentinel Drone within close-range (3.8m)
    let bestDrone: (typeof this.world.drones)[number] | null = null;
    let bestScore = Infinity;
    const faceX = Math.sin(this.playerYaw);
    const faceZ = Math.cos(this.playerYaw);

    for (const drone of this.world.drones) {
      if (drone.destroyed) continue;
      const dpos = drone.rig.root.position;
      const dx = dpos.x - this.playerPos.x;
      const dz = dpos.z - this.playerPos.z;
      const horizDist = Math.hypot(dx, dz);
      const vertDist = Math.abs(this.playerPos.y - dpos.y);
      if (horizDist <= 3.8 && vertDist <= 2.4) {
        const dot = horizDist > 0.01 ? (dx * faceX + dz * faceZ) / horizDist : 1;
        // Prefer enemy in front, fallback to closest 360deg within close range
        const weightedDist = horizDist - dot * 0.85;
        if (weightedDist < bestScore) {
          bestScore = weightedDist;
          bestDrone = drone;
        }
      }
    }

    if (!bestDrone) {
      audio.playMeleeSwing();
      return;
    }

    // Snap operative aim toward the single target
    const targetPos = bestDrone.rig.root.position;
    const dx = targetPos.x - this.playerPos.x;
    const dz = targetPos.z - this.playerPos.z;
    if (dx * dx + dz * dz > 0.001) {
      this.playerYaw = Math.atan2(dx, dz);
      this.operative.root.rotation.y = this.playerYaw;
    }

    const damage = bestDrone.stunTimer > 0 ? 100 : 55;
    bestDrone.hp = Math.max(0, bestDrone.hp - damage);
    bestDrone.windupTimer = 0;
    bestDrone.cooldownTimer = 1.0;
    bestDrone.hitFlashTimer = 0.16;
    bestDrone.rig.eyeMat.emissive.setHex(0xffffff);

    // Apply single-target knockback away from operative
    const kbLen = Math.hypot(dx, dz) || 1;
    bestDrone.knockbackVel.set((dx / kbLen) * 11, 0, (dz / kbLen) * 11);

    this.hitstopTimer = 0.035;
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.2);
    audio.playMeleeHit();

    const hitOrigin = _tempPos(targetPos.x, targetPos.y + 1.35, targetPos.z).clone();

    if (bestDrone.hp <= 0) {
      bestDrone.destroyed = true;
      bestDrone.rig.root.visible = false;
      this.score += 120;
      this.empCharge = Math.min(this.maxEmpCharge, this.empCharge + 15);
      this.spawnBurst(hitOrigin, 0x34d399, 16);
      this.spawnBurst(hitOrigin, 0xfbbf24, 10);
      this.setStatus('Sentinel Drone dihancurkan dengan serangan jarak dekat! (+120 Skor)');
    } else {
      bestDrone.rig.hpBarGroup.visible = true;
      const ratio = Math.max(0.05, bestDrone.hp / bestDrone.maxHp);
      bestDrone.rig.hpFill.scale.x = ratio;
      bestDrone.rig.hpFill.position.x = -0.42 * (1 - ratio);
      this.spawnBurst(hitOrigin, 0xfbbf24, 10);
      this.setStatus(`Serangan Jarak Dekat kena! HP Drone: ${bestDrone.hp}%`);
    }
  }

  private pushHud(force: boolean) {
    if (!force && this.phase === 'title') return;
    this.lastHudPush = performance.now();

    const nearbyNodeLevel = this.findNearbyTerminalLevel(4.2);
    let nearbyGateBlocked = false;

    if (this.world) {
      for (const g of this.world.gates) {
        if (!this.clearedLevels.has(g.levelRequired) && Math.abs(g.zPos - this.playerPos.z) < 2.5) {
          nearbyGateBlocked = true;
          break;
        }
      }
    }

    this.onHudUpdate({
      phase: this.phase,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      empCharge: Math.round(this.empCharge),
      maxEmpCharge: this.maxEmpCharge,
      dashCooldown: this.dashCooldown,
      attackCooldown: this.attackCooldown,
      score: this.score,
      currentSector: this.currentSector,
      activeLevel: this.activeLevel,
      highestUnlockedLevel: this.highestUnlockedLevel,
      clearedLevels: Array.from(this.clearedLevels),
      nearbyNodeLevel,
      nearbyGateBlocked,
      statusMessage: this.statusMessage,
      muted: audio.isMuted(),
      jammerTimeLeft: this.jammerTimer,
      items: { ...this.powerItems },
      fps: this.currentFps,
      minimap: this.world
        ? {
            arenaHalfW: this.world.maxHalfWidth + 0.7,
            minZ: this.world.minZ,
            maxZ: this.world.maxZ,
            playerX: this.playerPos.x,
            playerZ: this.playerPos.z,
            playerYaw: this.playerYaw,
            camYaw: this.camYaw,
            terminals: this.world.terminals.map((t) => ({
              x: t.position.x,
              z: t.position.z,
              level: t.level,
              cleared: t.cleared,
            })),
            gates: this.world.gates.map((g) => ({
              z: g.zPos,
              halfWidth: g.halfWidth,
              open: this.clearedLevels.has(g.levelRequired),
            })),
            drones: this.world.drones
              .filter((d) => !d.destroyed)
              .map((d) => ({
                x: d.rig.root.position.x,
                z: d.rig.root.position.z,
                stunned: d.stunTimer > 0,
              })),
            lasers: this.world.lasers.map((l) => ({
              z: l.zPos,
              halfSpanX: l.halfSpanX,
              disabled: l.disabledTimer > 0,
            })),
            pickups: this.world.pickups
              .filter((pk) => !pk.collected)
              .map((pk) => ({
                x: pk.position.x,
                z: pk.position.z,
                kind: pk.kind,
              })),
            teammates: Array.from(this.remoteActors.values())
              .filter((a) => a.sector === this.currentSector)
              .map((a) => ({
                x: a.currentPos.x,
                z: a.currentPos.z,
                name: a.name,
                colorHex: a.colorHex,
              })),
          }
        : undefined,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    if (this.gyroBound) {
      window.removeEventListener('deviceorientation', this.handleDeviceOrientation);
      this.gyroBound = false;
    }
    dom.removeEventListener('wheel', this.handleWheel);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.disposeAllRemoteActors();
    if (this.operative) this.disposeRigResources(this.operative.root);
    if (this.world) this.world.dispose();
    if (this.textures) this.textures.dispose();
    if (this.particles.length > 0) {
      this.particles[0].mesh.geometry.dispose();
      for (const p of this.particles) {
        (p.mesh.material as THREE.Material).dispose();
      }
    }
    if (this.bolts.length > 0) {
      this.bolts[0].mesh.geometry.dispose();
      (this.bolts[0].mesh.material as THREE.Material).dispose();
    }
    this.dustGeo.dispose();
    this.dustMat.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}

const _tempVec = new THREE.Vector3();
function _tempPos(x: number, y: number, z: number): THREE.Vector3 {
  return _tempVec.set(x, y, z);
}
