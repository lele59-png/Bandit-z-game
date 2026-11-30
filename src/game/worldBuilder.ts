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
import { PickupKind, SectorConfig } from './types';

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
  detectRange: number;
  fireCooldown: number;
  windupDuration: number;
  boltSpeed: number;
  boltDamage: number;
  contactDamage: number;
  stunDuration: number;
  stunTimer: number;
  windupTimer: number;
  cooldownTimer: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlashTimer: number;
  knockbackVel: THREE.Vector3;
}

export interface WorldLaser {
  mesh: THREE.Mesh;
  baseY: number;
  zPos: number;
  halfSpanX: number;
  ampY: number;
  speed: number;
  phase: number;
  damage: number;
  disabledTimer: number;
}

export interface WorldPickup {
  rig: PickupRig;
  position: THREE.Vector3;
  collected: boolean;
  kind: PickupKind;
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
  const segmentLen = 42;
  const arenaHalfW = 28.0;
  const totalLen = levelCount * segmentLen + 30;
  const minZ = -totalLen + 22;
  const maxZ = 22;

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  // 1. Subterranean Chasm Abyss Plane (blends cleanly into atmospheric fog)
  const abyssGeo = new THREE.PlaneGeometry(760, 760);
  const abyssMat = new THREE.MeshStandardMaterial({
    color: 0x03060a,
    roughness: 0.94,
    metalness: 0.12,
  });
  const abyss = new THREE.Mesh(abyssGeo, abyssMat);
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.set(0, -14, -totalLen / 2);
  group.add(abyss);
  disposableGeos.push(abyssGeo);
  disposableMats.push(abyssMat);

  // 2. Realistic PBR Cyber-Bridge Deck (Normal + Roughness + Specular IBL response)
  const deckGeo = new THREE.BoxGeometry(arenaHalfW * 2, 1.2, totalLen);
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.floorColor,
    normalMap: textures.floorNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.floorRoughness,
    roughness: 1.0,
    metalness: 0.68,
    envMapIntensity: 1.45,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, -0.6, (minZ + maxZ) / 2);
  deck.receiveShadow = true;
  group.add(deck);
  disposableGeos.push(deckGeo);
  disposableMats.push(deckMat);

  // Side Caution Trim, Industrial Steel Railings & Stanchion Posts
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.hazardColor,
    normalMap: textures.metalNormal,
    roughness: 0.58,
    metalness: 0.25,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.42,
    metalness: 0.88,
  });
  const accentLineMat = new THREE.MeshBasicMaterial({
    color: sector.accentColor,
  });
  const cableMat = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 0.65,
    metalness: 0.2,
  });
  disposableMats.push(trimMat, railMat, accentLineMat, cableMat);

  for (const side of [-1, 1]) {
    const trimGeo = new THREE.BoxGeometry(0.55, 0.25, totalLen);
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(side * (arenaHalfW - 0.25), 0.1, (minZ + maxZ) / 2);
    trim.receiveShadow = true;
    group.add(trim);
    disposableGeos.push(trimGeo);

    // Upper & middle tubular guardrails
    for (const ry of [0.55, 0.98]) {
      const railGeo = new THREE.BoxGeometry(0.1, 0.08, totalLen);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(side * (arenaHalfW + 0.14), ry, (minZ + maxZ) / 2);
      rail.castShadow = true;
      group.add(rail);
      disposableGeos.push(railGeo);
    }

    const neonGeo = new THREE.BoxGeometry(0.1, 0.07, totalLen);
    const neon = new THREE.Mesh(neonGeo, accentLineMat);
    neon.position.set(side * (arenaHalfW - 0.58), 0.04, (minZ + maxZ) / 2);
    group.add(neon);
    disposableGeos.push(neonGeo);
  }

  // Instanced Guardrail Stanchion Posts along both edges
  const postStep = 4.5;
  const postsPerSide = Math.ceil(totalLen / postStep);
  const postCount = postsPerSide * 2;
  const postGeo = new THREE.BoxGeometry(0.16, 1.1, 0.16);
  const postInst = new THREE.InstancedMesh(postGeo, railMat, postCount);
  const dummy = new THREE.Object3D();
  let postIdx = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < postsPerSide; i++) {
      dummy.position.set(side * (arenaHalfW + 0.14), 0.55, maxZ - i * postStep);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(postIdx++, dummy.matrix);
    }
  }
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  group.add(postInst);
  disposableGeos.push(postGeo);

  // 3. Instanced Mega-Server Skyscrapers flanking the wider chasm
  const towerCount = 144;
  const towerGeo = new THREE.BoxGeometry(5.6, 44, 5.6);
  const towerMat = new THREE.MeshStandardMaterial({
    map: textures.serverRackColor,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.serverRackEmissive,
    emissiveIntensity: 1.35,
    normalMap: textures.serverRackNormal,
    roughness: 0.44,
    metalness: 0.72,
  });
  const towerInst = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);

  const beaconGeo = new THREE.BoxGeometry(0.52, 0.38, 0.52);
  const beaconMat = new THREE.MeshBasicMaterial({ color: sector.accentColor });
  const towerBeaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, towerCount);

  for (let i = 0; i < towerCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const z = maxZ + 18 - row * 6.4;
    const x = side * (36 + (row % 4) * 9.0);
    const scaleY = 0.75 + ((i * 37) % 10) * 0.08;
    const topY = -12 + 44 * scaleY;
    dummy.position.set(x, -12 + 22 * scaleY, z);
    dummy.scale.set(1 + (i % 2) * 0.35, scaleY, 1);
    dummy.rotation.y = (i % 4) * (Math.PI / 2);
    dummy.updateMatrix();
    towerInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, topY + 0.25, z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    towerBeaconInst.setMatrixAt(i, dummy.matrix);
  }
  towerInst.instanceMatrix.needsUpdate = true;
  towerInst.computeBoundingSphere();
  towerBeaconInst.instanceMatrix.needsUpdate = true;
  towerBeaconInst.computeBoundingSphere();
  group.add(towerInst, towerBeaconInst);
  disposableGeos.push(towerGeo, beaconGeo);
  disposableMats.push(towerMat, beaconMat);

  // 4. Overhead Industrial Portal Arches + Suspended LED Fixtures & Volumetric Light Cones
  const archCount = levelCount + 2;
  const archGeo = new THREE.TorusGeometry(arenaHalfW + 2.0, 0.36, 10, 40, Math.PI);
  const archInst = new THREE.InstancedMesh(archGeo, railMat, archCount);

  const fixtureGeo = new THREE.BoxGeometry(6.4, 0.16, 0.48);
  const fixtureMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const fixtureInst = new THREE.InstancedMesh(fixtureGeo, fixtureMat, archCount);

  const beamGeo = new THREE.ConeGeometry(9.5, 16.5, 16, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: sector.accentColor,
    transparent: true,
    opacity: 0.048,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamInst = new THREE.InstancedMesh(beamGeo, beamMat, archCount);

  for (let i = 0; i < archCount; i++) {
    const az = 12 - i * segmentLen;
    dummy.position.set(0, 0.2, az);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 0.62, 1);
    dummy.updateMatrix();
    archInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(0, 17.6, az);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fixtureInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(0, 9.2, az);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    beamInst.setMatrixAt(i, dummy.matrix);
  }
  archInst.instanceMatrix.needsUpdate = true;
  archInst.computeBoundingSphere();
  fixtureInst.instanceMatrix.needsUpdate = true;
  fixtureInst.computeBoundingSphere();
  beamInst.instanceMatrix.needsUpdate = true;
  beamInst.computeBoundingSphere();
  group.add(archInst, fixtureInst, beamInst);
  disposableGeos.push(archGeo, fixtureGeo, beamGeo);
  disposableMats.push(fixtureMat, beamMat);

  // 5. Build Each Level Zone within the Sector
  const crateMat = new THREE.MeshStandardMaterial({
    map: textures.metalColor,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.55,
    metalness: 0.78,
  });
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0x111a29,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.45,
    metalness: 0.82,
  });
  const emitterMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.88,
  });
  disposableMats.push(crateMat, bridgeMat, emitterMat);

  const addPlatform = (
    x: number,
    yBottom: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yBottom + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposableGeos.push(geo);

    // Subtle top safety trim strip on elevated platforms (>= 0.02m top offset to avoid Z-fighting)
    const capGeo = new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04);
    const cap = new THREE.Mesh(capGeo, railMat);
    cap.position.set(x, yBottom + h - 0.02, z);
    cap.receiveShadow = true;
    group.add(cap);
    disposableGeos.push(capGeo);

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
    const diff = lvl / 33; // 0.0 (Bandit 00) -> 1.0 (Bandit 33)
    const zoneZ = -idx * segmentLen - 8;
    const sideShift = idx % 2 === 0 ? -11.5 : 11.5;

    // Escalating platform heights & narrower tactical footholds (always <= 1.45m step delta so 1.84m jump reaches cleanly)
    const stepCrateH = 1.05 + diff * 0.32;
    const mainPlatH = 1.8 + diff * 0.65;
    const mainPlatW = Math.max(5.4, 7.6 - diff * 1.8);
    const mainPlatD = Math.max(5.0, 6.8 - diff * 1.4);

    if (idx > 0) {
      addPlatform(-sideShift * 0.72, 0, zoneZ + 14.0, Math.max(3.8, 5.2 - diff * 1.2), stepCrateH, 4.4, crateMat);
      addPlatform(sideShift * 0.85, 0, zoneZ + 4.0, mainPlatW, mainPlatH, mainPlatD, bridgeMat);
      // Mid-step crate adjacent to main platform so taller mainPlatH (up to 2.45m) is always reachable in 2 hops
      addPlatform(sideShift * 0.25, 0, zoneZ + 7.6, 3.6, 1.25, 3.4, crateMat);
      addPlatform(-sideShift * 1.45, 0, zoneZ - 4.0, 4.2, 1.35 + diff * 0.25, 4.4, crateMat);
      // Flanking cover bunker & mid-corridor catwalk step
      addPlatform(0, 0, zoneZ + 11.5, Math.max(3.0, 4.2 - diff * 0.9), 1.2, 2.8, bridgeMat);
      addPlatform(sideShift * 1.48, 0, zoneZ - 8.5, 3.8, 1.15, 3.8, crateMat);
    } else {
      addPlatform(-11.2, 0, zoneZ + 8.5, 4.8, 1.05, 4.4, crateMat);
      addPlatform(12.2, 0, zoneZ + 3.0, 5.4, 1.45, 5.0, bridgeMat);
      addPlatform(0, 0, zoneZ + 6.0, 3.8, 1.0, 2.6, crateMat);
      addPlatform(-16.5, 0, zoneZ - 5.5, 4.4, 1.25, 4.2, bridgeMat);
    }

    // Terminal Station (higher levels place more terminals on guarded elevated platforms)
    const termOnPlatform = idx > 0 && (idx % 2 === 1 || lvl >= 16);
    const termX = termOnPlatform ? sideShift * 0.85 : -sideShift * 0.95;
    const termY = termOnPlatform ? mainPlatH : 0;
    const termZ = zoneZ + (termOnPlatform ? 4.0 : -1.5);

    const termRig = createServerTerminalNodeModel(textures, sector.accentColor);
    termRig.root.position.set(termX, termY, termZ);
    if (termX > 0) termRig.root.rotation.y = -Math.PI / 4;
    else termRig.root.rotation.y = Math.PI / 4;
    group.add(termRig.root);

    // Floor braided power cable conduit connecting Terminal station to corridor edge
    const edgeX = termX > 0 ? arenaHalfW - 0.5 : -arenaHalfW + 0.5;
    const cableStartX = termOnPlatform
      ? termX + (termX > 0 ? mainPlatW * 0.5 : -mainPlatW * 0.5)
      : termX;
    const spanLen = Math.max(0.5, Math.abs(edgeX - cableStartX));
    const cableGeo = new THREE.CylinderGeometry(0.06, 0.06, spanLen, 8);
    cableGeo.rotateZ(Math.PI / 2);
    const cable = new THREE.Mesh(cableGeo, cableMat);
    cable.position.set((cableStartX + edgeX) / 2, 0.06, termZ - 0.8);
    cable.receiveShadow = true;
    group.add(cable);
    disposableGeos.push(cableGeo);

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

    // Security Blast Gate (wider 10.0m doorway + wide flanking barrier walls)
    const gateZ = zoneZ - 20.5;
    const gateRig = createBlastGateModel(textures, 10.0);
    gateRig.root.position.set(0, 0, gateZ);
    group.add(gateRig.root);

    for (const s of [-1, 1]) {
      // Positioned cleanly outside pillar outer face (x = ±5.75..28.0) so pillars never Z-fight
      addPlatform(s * 16.875, 0, gateZ, 22.25, 4.1, 1.15, bridgeMat);
    }

    gates.push({
      levelRequired: lvl,
      zPos: gateZ,
      halfWidth: 5.0,
      rig: gateRig,
      openProgress: isCleared ? 1 : 0,
    });

    // Escalating Sweeping Laser Hazards (0 on lvl 0, 1 on lvl 1-6, 2 on lvl 7-20, 3 on lvl 21-33)
    const addLaserBeam = (
      lz: number,
      baseY: number,
      ampY: number,
      speedMult: number,
      phaseOffset: number
    ) => {
      const halfSpanX = Math.min(arenaHalfW - 1.2, 13.5 + diff * 10.0);
      for (const sx of [-halfSpanX, halfSpanX]) {
        const pylonGeo = new THREE.CylinderGeometry(0.16, 0.22, 2.05, 10);
        const pylon = new THREE.Mesh(pylonGeo, emitterMat);
        pylon.position.set(sx, 1.025, lz);
        pylon.castShadow = true;
        group.add(pylon);
        disposableGeos.push(pylonGeo);
      }

      const laserGeo = new THREE.CylinderGeometry(0.055, 0.055, halfSpanX * 2, 10);
      laserGeo.rotateZ(Math.PI / 2);
      const laserMat = new THREE.MeshBasicMaterial({
        color: lvl >= 21 ? 0xfb7185 : 0xf43f5e,
        transparent: true,
        opacity: 0.92,
      });
      const laserMesh = new THREE.Mesh(laserGeo, laserMat);
      laserMesh.position.set(0, baseY, lz);
      group.add(laserMesh);
      disposableGeos.push(laserGeo);
      disposableMats.push(laserMat);

      lasers.push({
        mesh: laserMesh,
        baseY,
        zPos: lz,
        halfSpanX,
        ampY,
        speed: (sector.laserSpeed + lvl * 0.085) * speedMult,
        phase: idx * 1.3 + phaseOffset,
        damage: Math.round(14 + diff * 16),
        disabledTimer: 0,
      });
    };

    if (lvl >= 1 && lvl <= 6) {
      addLaserBeam(zoneZ + 10.0, 0.75 + (idx % 2) * 0.4, 0.65, 1.0, 0);
    } else if (lvl >= 7 && lvl <= 20) {
      addLaserBeam(zoneZ + 12.0, 0.85, 0.72, 1.0, 0);
      addLaserBeam(zoneZ - 9.0, 1.15, 0.8, 1.15, Math.PI * 0.7);
    } else if (lvl >= 21) {
      addLaserBeam(zoneZ + 13.0, 0.82, 0.76, 1.05, 0);
      addLaserBeam(zoneZ + 0.5, 1.28, 0.88, 1.22, Math.PI * 0.55);
      addLaserBeam(zoneZ - 11.5, 0.92, 0.82, 1.18, Math.PI * 1.2);
    }

    // Escalating Patrol Sentinel Drones (1 on lvl 0-6, 2 on lvl 7-20, 3 on lvl 21-33)
    const droneCount = lvl >= 21 ? 3 : lvl >= 7 ? 2 : 1;
    const droneOffsets: { x: number; z: number; axis: 'x' | 'z'; amp: number }[] = [
      { x: idx % 2 === 0 ? 6.5 : -6.5, z: zoneZ + 2.5, axis: idx % 2 === 0 ? 'x' : 'z', amp: 10.0 },
      { x: idx % 2 === 0 ? -7.5 : 7.5, z: zoneZ - 11.0, axis: idx % 2 === 0 ? 'z' : 'x', amp: 7.5 },
      { x: 0, z: zoneZ + 13.5, axis: 'x', amp: 12.0 },
    ];

    for (let dIdx = 0; dIdx < droneCount; dIdx++) {
      const cfg = droneOffsets[dIdx];
      const droneRig = createSentinelDroneModel(textures);
      const droneScale = 1 + diff * 0.16 + (dIdx === 2 ? 0.08 : 0);
      droneRig.root.scale.setScalar(droneScale);
      const droneHome = new THREE.Vector3(cfg.x, 0, cfg.z);
      droneRig.root.position.copy(droneHome);
      group.add(droneRig.root);

      const maxHp = Math.round((80 + lvl * 4.2) * (dIdx === 2 ? 1.15 : 1.0));
      drones.push({
        rig: droneRig,
        homePos: droneHome,
        patrolAxis: cfg.axis,
        patrolAmp: cfg.amp,
        phase: idx * 1.1 + dIdx * 2.1,
        speed: sector.droneSpeed + lvl * 0.1 + dIdx * 0.35,
        detectRange: 9.5 + diff * 7.0,
        fireCooldown: Math.max(0.85, 2.35 - diff * 1.4),
        windupDuration: Math.max(0.36, 0.85 - diff * 0.47),
        boltSpeed: 9.5 + diff * 8.0,
        boltDamage: Math.round(10 + diff * 14),
        contactDamage: Math.round(12 + diff * 12),
        stunDuration: Math.max(3.0, 5.0 - diff * 1.9),
        stunTimer: 0,
        windupTimer: 0,
        cooldownTimer: 0,
        hp: maxHp,
        maxHp,
        destroyed: false,
        hitFlashTimer: 0,
        knockbackVel: new THREE.Vector3(),
      });
    }

    // Energy / EMP Pickup
    const sustainKind: PickupKind = idx % 2 === 0 ? 'emp' : 'shield';
    const sustainColor = sustainKind === 'emp' ? 0x38bdf8 : 0x22c55e;
    const pickupRig = createPickupModel(sustainColor, sustainKind);
    const px = idx === 0 ? -11.2 : -sideShift * 0.72;
    const py = idx === 0 ? 1.05 : stepCrateH;
    const pz = idx === 0 ? zoneZ + 8.5 : zoneZ + 14.0;
    pickupRig.root.position.set(px, py, pz);
    group.add(pickupRig.root);

    pickups.push({
      rig: pickupRig,
      position: new THREE.Vector3(px, py + 0.8, pz),
      collected: false,
      kind: sustainKind,
    });

    // Tactical Power Item Pickup (Jammer Drone / Penghancur Drone / Hack Dari Jauh)
    const powerCycle: PickupKind[] = ['jammer', 'destroyer', 'remote_hack'];
    const powerKind = powerCycle[lvl % powerCycle.length];
    const powerColor =
      powerKind === 'jammer'
        ? 0xa855f7
        : powerKind === 'destroyer'
        ? 0xf97316
        : 0xfbbf24;
    const powerRig = createPickupModel(powerColor, powerKind);
    const pwx = idx === 0 ? 12.2 : sideShift * 1.48;
    const pwy = idx === 0 ? 1.45 : 1.15;
    const pwz = idx === 0 ? zoneZ + 3.0 : zoneZ - 8.5;
    powerRig.root.position.set(pwx, pwy, pwz);
    group.add(powerRig.root);

    pickups.push({
      rig: powerRig,
      position: new THREE.Vector3(pwx, pwy + 0.8, pwz),
      collected: false,
      kind: powerKind,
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
    spawnPoint: new THREE.Vector3(0, 0, 15.0),
    minZ,
    maxZ,
    maxHalfWidth: arenaHalfW - 0.7,
    dispose: () => {
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
    },
  };
}
