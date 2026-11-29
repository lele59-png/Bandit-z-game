import * as THREE from 'three';
import {
  BlastGateRig,
  PickupRig,
  SentinelDroneRig,
  ServerTerminalNodeRig,
  createBlastGateModel,
  createPickupModel,
  createSentinelDroneModel,
  createServerTerminalNodeModel,
} from './models';
import { ProceduralTexturePack } from './textures';
import { SectorConfig } from './types';

export interface PlatformBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface WorldTerminalNode {
  level: number;
  position: THREE.Vector3;
  rig: ServerTerminalNodeRig;
  cleared: boolean;
}

export interface WorldBlastGate {
  levelRequired: number;
  zPos: number;
  halfWidth: number;
  rig: BlastGateRig;
  openProgress: number; // 0 = closed, 1 = open
}

export interface WorldDrone {
  rig: SentinelDroneRig;
  homePos: THREE.Vector3;
  patrolAxis: 'x' | 'z';
  patrolAmp: number;
  phase: number;
  speed: number;
  stunTimer: number;
  windupTimer: number;
  cooldownTimer: number;
}

export interface WorldLaser {
  mesh: THREE.Mesh;
  baseY: number;
  zPos: number;
  halfSpanX: number;
  ampY: number;
  speed: number;
  phase: number;
  disabledTimer: number;
}

export interface WorldPickup {
  rig: PickupRig;
  position: THREE.Vector3;
  collected: boolean;
  kind: 'shield' | 'emp';
}

export interface BuiltSectorWorld {
  group: THREE.Group;
  platforms: PlatformBox[];
  terminals: WorldTerminalNode[];
  gates: WorldBlastGate[];
  drones: WorldDrone[];
  lasers: WorldLaser[];
  pickups: WorldPickup[];
  spawnPoint: THREE.Vector3;
  minZ: number;
  maxZ: number;
  maxHalfWidth: number;
  dispose: () => void;
}

export function buildSectorWorld(
  sector: SectorConfig,
  textures: ProceduralTexturePack,
  clearedLevels: number[]
): BuiltSectorWorld {
  const group = new THREE.Group();
  const platforms: PlatformBox[] = [];
  const terminals: WorldTerminalNode[] = [];
  const gates: WorldBlastGate[] = [];
  const drones: WorldDrone[] = [];
  const lasers: WorldLaser[] = [];
  const pickups: WorldPickup[] = [];

  const [startLvl, endLvl] = sector.levelRange;
  const levelCount = endLvl - startLvl + 1;
  const segmentLen = 28;
  const arenaHalfW = 18.5;
  const totalLen = levelCount * segmentLen + 24;
  const minZ = -totalLen + 18;
  const maxZ = 18;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // 1. Massive Subterranean Chasm Abyss Plane (far below main deck, blends into Fog)
  const abyssGeo = new THREE.PlaneGeometry(540, 540);
  const abyssMat = new THREE.MeshStandardMaterial({
    color: 0x03060a,
    roughness: 0.95,
    metalness: 0.1,
  });
  const abyss = new THREE.Mesh(abyssGeo, abyssMat);
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.set(0, -14, -totalLen / 2);
  group.add(abyss);
  disposableGeos.push(abyssGeo);
  disposableMats.push(abyssMat);

  // 2. Main Playable Cyber-Bridge Deck
  const deckGeo = new THREE.BoxGeometry(arenaHalfW * 2, 1.2, totalLen);
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.floorColor,
    roughness: 0.48,
    metalness: 0.52,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, -0.6, (minZ + maxZ) / 2);
  deck.receiveShadow = true;
  group.add(deck);
  disposableGeos.push(deckGeo);
  disposableMats.push(deckMat);

  // Side Caution Trim & Low Guardrails
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.hazardColor,
    roughness: 0.65,
    metalness: 0.2,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.85,
  });
  const accentLineMat = new THREE.MeshBasicMaterial({
    color: sector.accentColor,
  });
  disposableMats.push(trimMat, railMat, accentLineMat);

  for (const side of [-1, 1]) {
    const trimGeo = new THREE.BoxGeometry(0.55, 0.25, totalLen);
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(side * (arenaHalfW - 0.25), 0.1, (minZ + maxZ) / 2);
    group.add(trim);
    disposableGeos.push(trimGeo);

    const railGeo = new THREE.BoxGeometry(0.14, 1.0, totalLen);
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(side * (arenaHalfW + 0.14), 0.48, (minZ + maxZ) / 2);
    group.add(rail);
    disposableGeos.push(railGeo);

    const neonGeo = new THREE.BoxGeometry(0.1, 0.08, totalLen);
    const neon = new THREE.Mesh(neonGeo, accentLineMat);
    neon.position.set(side * (arenaHalfW - 0.58), 0.05, (minZ + maxZ) / 2);
    group.add(neon);
    disposableGeos.push(neonGeo);
  }

  // 3. Instanced Mega-Server Skyscrapers flanking the chasm outside playable zone
  const towerCount = 96;
  const towerGeo = new THREE.BoxGeometry(4.8, 38, 4.8);
  const towerMat = new THREE.MeshStandardMaterial({
    map: textures.serverRackColor,
    roughness: 0.45,
    metalness: 0.7,
  });
  const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < towerCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const z = maxZ + 14 - row * 5.8;
    const x = side * (26 + (row % 3) * 8.0);
    const scaleY = 0.75 + ((i * 37) % 10) * 0.08;
    dummy.position.set(x, -12 + 19 * scaleY, z);
    dummy.scale.set(1 + (i % 2) * 0.35, scaleY, 1);
    dummy.rotation.y = (i % 4) * (Math.PI / 2);
    dummy.updateMatrix();
    towerInst.setMatrixAt(i, dummy.matrix);
  }
  towerInst.instanceMatrix.needsUpdate = true;
  towerInst.computeBoundingSphere();
  group.add(towerInst);
  disposableGeos.push(towerGeo);
  disposableMats.push(towerMat);

  // 4. Overhead Arch Ribbons along the Citadel Corridor
  const archCount = levelCount + 2;
  const archGeo = new THREE.TorusGeometry(arenaHalfW + 1.5, 0.28, 8, 32, Math.PI);
  const archInst = new THREE.InstancedMesh(archGeo, railMat, archCount);
  for (let i = 0; i < archCount; i++) {
    dummy.position.set(0, 0.2, 10 - i * segmentLen);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.65, 1);
    dummy.updateMatrix();
    archInst.setMatrixAt(i, dummy.matrix);
  }
  archInst.instanceMatrix.needsUpdate = true;
  archInst.computeBoundingSphere();
  group.add(archInst);
  disposableGeos.push(archGeo);

  // 5. Build Each Level Zone within the Sector
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.75,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.35,
    metalness: 0.8,
  });
  disposableMats.push(crateMat, bridgeMat);

  const addPlatform = (x: number, yBottom: number, z: number, w: number, h: number, d: number, mat: THREE.Material) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yBottom + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposableGeos.push(geo);
    platforms.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: yBottom,
      maxY: yBottom + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  };

  for (let idx = 0; idx < levelCount; idx++) {
    const lvl = startLvl + idx;
    const zoneZ = -idx * segmentLen - 5;
    const sideShift = idx % 2 === 0 ? -7.4 : 7.4;

    // Platforming crates, tactical cover & elevated cyber-catwalk leading to the node
    if (idx > 0) {
      addPlatform(-sideShift * 0.72, 0, zoneZ + 9.5, 4.0, 1.1, 3.6, crateMat);
      addPlatform(sideShift * 0.78, 0, zoneZ + 3.0, 5.8, 1.9, 5.2, bridgeMat);
      addPlatform(-sideShift * 1.35, 0, zoneZ - 2.0, 3.4, 1.4, 3.4, crateMat);
    } else {
      addPlatform(-7.5, 0, zoneZ + 5.5, 3.8, 1.0, 3.4, crateMat);
      addPlatform(8.2, 0, zoneZ + 2.0, 4.2, 1.4, 3.8, bridgeMat);
    }

    // Terminal Station (on elevated platform or recessed bay)
    const termOnPlatform = idx > 0 && idx % 2 === 1;
    const termX = termOnPlatform ? sideShift * 0.78 : -sideShift * 0.92;
    const termY = termOnPlatform ? 1.9 : 0;
    const termZ = zoneZ + (termOnPlatform ? 3.0 : -1.0);

    const termRig = createServerTerminalNodeModel(textures, sector.accentColor);
    termRig.root.position.set(termX, termY, termZ);
    if (termX > 0) termRig.root.rotation.y = -Math.PI / 4;
    else termRig.root.rotation.y = Math.PI / 4;
    group.add(termRig.root);

    const isCleared = clearedLevels.includes(lvl);
    if (isCleared) {
      termRig.beaconMat.color.setHex(0x22c55e);
      termRig.beaconMat.emissive.setHex(0x22c55e);
      (termRig.haloRing.material as THREE.MeshBasicMaterial).color.setHex(0x22c55e);
    }

    terminals.push({
      level: lvl,
      position: new THREE.Vector3(termX, termY, termZ),
      rig: termRig,
      cleared: isCleared,
    });

    // Security Blast Gate blocking forward progress past this level
    const gateZ = zoneZ - 13.5;
    const gateRig = createBlastGateModel(textures, 7.4);
    gateRig.root.position.set(0, 0, gateZ);
    group.add(gateRig.root);

    // Side structural walls flanking the Blast Gate all the way to the outer guardrails
    for (const s of [-1, 1]) {
      addPlatform(s * 11.4, 0, gateZ, 14.4, 4.2, 1.2, bridgeMat);
    }

    gates.push({
      levelRequired: lvl,
      zPos: gateZ,
      halfWidth: 3.7,
      rig: gateRig,
      openProgress: isCleared ? 1 : 0,
    });

    // Sweeping Laser Hazard in the corridor
    if (idx > 0 || sector.id > 1) {
      const laserGeo = new THREE.CylinderGeometry(0.06, 0.06, 18.0, 8);
      laserGeo.rotateZ(Math.PI / 2);
      const laserMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.88,
      });
      const laserMesh = new THREE.Mesh(laserGeo, laserMat);
      const baseY = 0.75 + (idx % 2) * 0.4;
      const lz = zoneZ + 6.5;
      laserMesh.position.set(0, baseY, lz);
      group.add(laserMesh);
      disposableGeos.push(laserGeo);
      disposableMats.push(laserMat);

      lasers.push({
        mesh: laserMesh,
        baseY,
        zPos: lz,
        halfSpanX: 9.0,
        ampY: 0.65,
        speed: sector.laserSpeed,
        phase: idx * 1.3,
        disabledTimer: 0,
      });
    }

    // Patrol Sentinel Drone
    const droneRig = createSentinelDroneModel(textures);
    const droneHome = new THREE.Vector3(
      idx % 2 === 0 ? 4.4 : -4.4,
      0,
      zoneZ + 1.5
    );
    droneRig.root.position.copy(droneHome);
    group.add(droneRig.root);

    drones.push({
      rig: droneRig,
      homePos: droneHome,
      patrolAxis: idx % 2 === 0 ? 'x' : 'z',
      patrolAmp: 7.2,
      phase: idx * 1.1,
      speed: sector.droneSpeed,
      stunTimer: 0,
      windupTimer: 0,
      cooldownTimer: 0,
    });

    // Energy / EMP Pickup on side crate or off-angle path
    const pickupKind = idx % 2 === 0 ? 'emp' : 'shield';
    const pickupRig = createPickupModel(pickupKind === 'emp' ? 0x38bdf8 : 0x22c55e);
    const px = idx === 0 ? -7.5 : -sideShift * 0.72;
    const py = idx === 0 ? 1.0 : 1.1;
    const pz = idx === 0 ? zoneZ + 5.5 : zoneZ + 9.5;
    pickupRig.root.position.set(px, py, pz);
    group.add(pickupRig.root);

    pickups.push({
      rig: pickupRig,
      position: new THREE.Vector3(px, py + 0.8, pz),
      collected: false,
      kind: pickupKind,
    });
  }

  return {
    group,
    platforms,
    terminals,
    gates,
    drones,
    lasers,
    pickups,
    spawnPoint: new THREE.Vector3(0, 0, 12.0),
    minZ,
    maxZ,
    maxHalfWidth: arenaHalfW - 0.7,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
