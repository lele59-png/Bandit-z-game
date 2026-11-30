import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';

export interface OperativeRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  spineGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightLeg: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  leftElbow: THREE.Group;
  rightArm: THREE.Group;
  rightElbow: THREE.Group;
  laptopGroup: THREE.Group;
  laptopLid: THREE.Mesh;
  carriedLaptop: THREE.Mesh;
  visorMat: THREE.MeshStandardMaterial;
  thrusterMat: THREE.MeshStandardMaterial;
  empRing: THREE.Mesh;
  meleeArc: THREE.Mesh;
}

export function createOperativeModel(
  textures: ProceduralTexturePack,
  accentColor: number
): OperativeRig {
  const root = new THREE.Group();

  // Soft grounded contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.4, 1.4);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.62,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Realistic human PBR & Physical materials (cloth sheen, subtle skin warmth, brushed metal)
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a382,
    roughness: 0.56,
    metalness: 0.01,
    sheen: 0.25,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0xffc9ad),
    clearcoat: 0.08,
    clearcoatRoughness: 0.75,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1715,
    roughness: 0.52,
    metalness: 0.04,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0x475569),
  });
  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e2633,
    roughness: 0.76,
    metalness: 0.06,
    normalMap: textures.metalNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    sheen: 0.65,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(0x64748b),
  });
  const shirtMat = new THREE.MeshPhysicalMaterial({
    color: 0x334155,
    roughness: 0.85,
    metalness: 0.02,
    sheen: 0.4,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color(0x94a3b8),
  });
  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    roughness: 0.82,
    metalness: 0.04,
    sheen: 0.4,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0x475569),
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x1f2937,
    roughness: 0.44,
    metalness: 0.14,
    clearcoat: 0.42,
    clearcoatRoughness: 0.38,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.75,
    metalness: 0.04,
  });
  const packMat = new THREE.MeshPhysicalMaterial({
    color: 0x263142,
    roughness: 0.7,
    metalness: 0.12,
    normalMap: textures.metalNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    sheen: 0.35,
    sheenRoughness: 0.75,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.2,
    metalness: 0.92,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.65,
    roughness: 0.18,
    metalness: 0.35,
  });
  const thrusterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.25,
  });

  // 1. PELVIS / HIPS & TACTICAL BELT
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.175, 0.18, 18),
    pantsMat
  );
  pelvis.scale.set(1.12, 1, 0.82);
  pelvis.position.set(0, 0.88, 0);
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.168, 0.046, 18),
    new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.42, metalness: 0.22 })
  );
  belt.scale.set(1.12, 1, 0.83);
  belt.position.set(0, 0.96, 0);
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.052, 0.032), chromeMat);
  buckle.position.set(0, 0.96, 0.145);
  bodyGroup.add(buckle);

  // Side hip utility pouch
  const hipPouch = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.095, 0.11), packMat);
  hipPouch.position.set(-0.195, 0.92, 0.01);
  hipPouch.castShadow = true;
  bodyGroup.add(hipPouch);

  // 2. ARTICULATED HUMAN LEGS (Hip -> Thigh + Cargo Pocket -> Knee -> Shin -> Sneaker)
  const makeHumanLeg = (xOffset: number, side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.84, 0);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), pantsMat);
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.068, 0.39, 16),
      pantsMat
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    // Tactical cargo thigh pocket
    const cargoPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.13, 0.11),
      packMat
    );
    cargoPocket.position.set(side * 0.08, -0.22, 0.005);
    cargoPocket.castShadow = true;
    hip.add(cargoPocket);

    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), pantsMat);
    knee.add(kneeCap);

    // Reinforced knee pad stitch
    const kneePad = new THREE.Mesh(
      new THREE.BoxGeometry(0.095, 0.09, 0.03),
      packMat
    );
    kneePad.position.set(0, -0.01, 0.058);
    knee.add(kneePad);

    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.048, 0.37, 16),
      pantsMat
    );
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    // Human Sneaker / Boot with tongue & tread sole
    const shoeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.22), shoeMat);
    shoeUpper.position.set(0, -0.395, 0.04);
    shoeUpper.castShadow = true;
    knee.add(shoeUpper);

    const shoeTongue = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.07), soleMat);
    shoeTongue.position.set(0, -0.355, 0.07);
    shoeTongue.rotation.x = -0.45;
    knee.add(shoeTongue);

    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), shoeMat);
    toeCap.scale.set(1, 0.65, 1.15);
    toeCap.position.set(0, -0.405, 0.145);
    knee.add(toeCap);

    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.028, 0.25), soleMat);
    shoeSole.position.set(0, -0.428, 0.048);
    shoeSole.castShadow = true;
    knee.add(shoeSole);

    return { hip, knee };
  };

  const leftLegRig = makeHumanLeg(-0.105, -1);
  const rightLegRig = makeHumanLeg(0.105, 1);
  const leftLeg = leftLegRig.hip;
  const leftKnee = leftLegRig.knee;
  const rightLeg = rightLegRig.hip;
  const rightKnee = rightLegRig.knee;
  bodyGroup.add(leftLeg, rightLeg);

  // 3. SPINE & ORGANIC HUMAN TORSO
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.96, 0);
  bodyGroup.add(spineGroup);

  const torsoProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.155, 0.02),
    new THREE.Vector2(0.148, 0.14),
    new THREE.Vector2(0.175, 0.30),
    new THREE.Vector2(0.195, 0.44),
    new THREE.Vector2(0.13, 0.51),
    new THREE.Vector2(0.06, 0.53),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 24);
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.castShadow = true;
  spineGroup.add(torso);

  const shirtPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.055, 0.28, 14),
    shirtMat
  );
  shirtPanel.scale.set(1.1, 1, 0.5);
  shirtPanel.position.set(0, 0.37, 0.105);
  spineGroup.add(shirtPanel);

  // Metallic zipper track + subtle cyber accent trim
  const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.33, 0.018), chromeMat);
  zipper.position.set(-0.055, 0.28, 0.132);
  spineGroup.add(zipper);

  const trimLine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.32, 0.02), visorMat);
  trimLine.position.set(0.068, 0.28, 0.132);
  spineGroup.add(trimLine);

  const hoodFold = new THREE.Mesh(
    new THREE.TorusGeometry(0.108, 0.036, 12, 24),
    jacketMat
  );
  hoodFold.rotation.x = Math.PI / 2 + 0.15;
  hoodFold.position.set(0, 0.495, -0.02);
  spineGroup.add(hoodFold);

  // Realistic Backpack + Shoulder Straps + Chest Buckle
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.39, 0.13), packMat);
  backpack.position.set(0, 0.29, -0.17);
  backpack.castShadow = true;
  spineGroup.add(backpack);

  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.19, 0.045), jacketMat);
  packPocket.position.set(0, 0.21, -0.24);
  spineGroup.add(packPocket);

  const packLed = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.014, 0.012), visorMat);
  packLed.position.set(0, 0.37, -0.24);
  spineGroup.add(packLed);

  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.36, 0.022), packMat);
    strap.position.set(side * 0.105, 0.31, 0.126);
    strap.rotation.z = side * -0.05;
    spineGroup.add(strap);
  }
  const chestClip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.026), chromeMat);
  chestClip.position.set(0, 0.31, 0.134);
  spineGroup.add(chestClip);

  // 4. NECK & REALISTIC HUMAN HEAD
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.52, 0.01);
  spineGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.12, 16), skinMat);
  neck.position.set(0, 0.04, 0);
  neck.castShadow = true;
  headGroup.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.122, 24, 20), skinMat);
  cranium.scale.set(0.92, 1.06, 1.02);
  cranium.position.set(0, 0.20, 0.01);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.088, 18, 14), skinMat);
  jaw.scale.set(0.88, 0.85, 0.95);
  jaw.position.set(0, 0.135, 0.032);
  headGroup.add(jaw);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), skinMat);
    ear.scale.set(0.45, 1.0, 0.7);
    ear.position.set(side * 0.114, 0.195, -0.005);
    headGroup.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.046, 10), skinMat);
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, 0.185, 0.13);
  headGroup.add(nose);

  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.15 });
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), scleraMat);
    sclera.scale.set(1.1, 0.78, 0.55);
    sclera.position.set(side * 0.042, 0.212, 0.114);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 10), irisMat);
    iris.scale.set(1, 1, 0.5);
    iris.position.set(side * 0.042, 0.212, 0.121);
    headGroup.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.012), hairMat);
    brow.position.set(side * 0.042, 0.232, 0.118);
    brow.rotation.z = side * -0.06;
    headGroup.add(brow);
  }

  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.007, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x9b6452, roughness: 0.55 })
  );
  mouth.position.set(0, 0.145, 0.115);
  headGroup.add(mouth);

  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairTop.scale.set(0.95, 1.02, 1.06);
  hairTop.position.set(0, 0.215, 0.0);
  hairTop.rotation.x = -0.22;
  hairTop.castShadow = true;
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 14), hairMat);
  hairBack.scale.set(0.92, 0.95, 0.85);
  hairBack.position.set(0, 0.20, -0.03);
  headGroup.add(hairBack);

  const hairFringe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.065), hairMat);
  hairFringe.position.set(0.015, 0.278, 0.088);
  hairFringe.rotation.set(0.25, 0, -0.14);
  headGroup.add(hairFringe);

  const earpiece = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.024, 0.032), visorMat);
  earpiece.position.set(0.122, 0.198, 0.01);
  headGroup.add(earpiece);

  // 5. ARTICULATED HUMAN ARMS (with sculpted hand + thumb + fingers silhouette)
  const makeHumanArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.45, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), jacketMat);
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.048, 0.26, 14),
      jacketMat
    );
    upperArm.position.y = -0.14;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), jacketMat);
    elbow.add(elbowJoint);

    const sleeveForearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.047, 0.04, 0.14, 14),
      jacketMat
    );
    sleeveForearm.position.y = -0.075;
    sleeveForearm.castShadow = true;
    elbow.add(sleeveForearm);

    // Sleeve cuff ring
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 12), packMat);
    cuff.position.y = -0.142;
    elbow.add(cuff);

    const wristSkin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.031, 0.11, 12),
      skinMat
    );
    wristSkin.position.y = -0.19;
    elbow.add(wristSkin);

    // Palm + Fingers + Thumb
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.055, 0.058), skinMat);
    palm.position.set(0, -0.26, 0.008);
    elbow.add(palm);

    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.052), skinMat);
    fingers.position.set(-side * 0.004, -0.302, 0.012);
    fingers.rotation.z = side * 0.12;
    elbow.add(fingers);

    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.018), skinMat);
    thumb.position.set(-side * 0.016, -0.26, 0.044);
    thumb.rotation.x = 0.35;
    elbow.add(thumb);

    return { shoulder, elbow };
  };

  const leftArmRig = makeHumanArm(-1);
  const rightArmRig = makeHumanArm(1);
  const leftArm = leftArmRig.shoulder;
  const leftElbow = leftArmRig.elbow;
  const rightArm = rightArmRig.shoulder;
  const rightElbow = rightArmRig.elbow;
  spineGroup.add(leftArm, rightArm);

  const watch = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.025, 0.078), visorMat);
  watch.position.set(0, -0.21, 0);
  leftElbow.add(watch);

  // 6. TACTICAL FIELD LAPTOP (Aluminum Chassis + Backlit Keys + Crisp Terminal Display)
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(0, 0.23, 0.34);
  spineGroup.add(laptopGroup);

  const laptopChassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.35,
    metalness: 0.88,
  });

  const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.018, 0.22), laptopChassisMat);
  laptopGroup.add(laptopBase);

  const laptopKeys = new THREE.Mesh(
    new THREE.BoxGeometry(0.27, 0.006, 0.11),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: accentColor,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    })
  );
  laptopKeys.position.set(0, 0.01, -0.02);
  laptopGroup.add(laptopKeys);

  const laptopLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.31, 0.21, 0.014),
    new THREE.MeshStandardMaterial({
      map: textures.terminalScreenColor,
      emissive: 0x10b981,
      emissiveMap: textures.terminalScreenColor,
      emissiveIntensity: 0.95,
      roughness: 0.15,
    })
  );
  laptopLid.position.set(0, 0.105, -0.105);
  laptopLid.rotation.x = -0.25;
  laptopGroup.add(laptopLid);
  laptopGroup.visible = false;

  const carriedLaptop = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.22, 0.3),
    laptopChassisMat
  );
  carriedLaptop.position.set(0.035, -0.32, 0.02);
  rightElbow.add(carriedLaptop);

  // EMP Pulse Ring
  const empRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.95, 40),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  empRing.rotation.x = -Math.PI / 2;
  empRing.position.y = 0.08;
  root.add(empRing);

  // Close-Range Melee Slash Arc (sweeps forward along +Z when attacking)
  const meleeArc = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 2.05, 24, 1, -Math.PI * 0.42, Math.PI * 0.84),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  meleeArc.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  meleeArc.position.set(0, 1.06, 0.2);
  root.add(meleeArc);

  return {
    root,
    bodyGroup,
    spineGroup,
    headGroup,
    leftLeg,
    leftKnee,
    rightLeg,
    rightKnee,
    leftArm,
    leftElbow,
    rightArm,
    rightElbow,
    laptopGroup,
    laptopLid,
    carriedLaptop,
    visorMat,
    thrusterMat,
    empRing,
    meleeArc,
  };
}

export interface SentinelDroneRig {
  root: THREE.Group;
  coreGroup: THREE.Group;
  gyroRing: THREE.Mesh;
  rotorLeft: THREE.Group;
  rotorRight: THREE.Group;
  eyeMat: THREE.MeshStandardMaterial;
  stunSparkGroup: THREE.Group;
  hpBarGroup: THREE.Group;
  hpFill: THREE.Mesh;
}

export function createSentinelDroneModel(
  textures: ProceduralTexturePack
): SentinelDroneRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const coreGroup = new THREE.Group();
  coreGroup.position.y = 1.45;
  root.add(coreGroup);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x262b36,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.4,
    metalness: 0.88,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    roughness: 0.65,
    metalness: 0.35,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });
  const opticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.28,
  });

  // 1. Armored Central Chassis + Vent Collar
  const hull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), hullMat);
  hull.castShadow = true;
  coreGroup.add(hull);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.14, 16), trimMat);
  collar.castShadow = true;
  coreGroup.add(collar);

  // 2. Rotating Gyro Ring
  const gyroRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 12, 32), trimMat);
  gyroRing.rotation.x = Math.PI / 2;
  gyroRing.castShadow = true;
  coreGroup.add(gyroRing);

  // 3 & 4. Twin Ducted Turbine Nacelles with Spinning Rotor Blades
  const makeTurbine = (dir: -1 | 1) => {
    const podGroup = new THREE.Group();
    podGroup.position.set(dir * 0.6, 0.06, 0);

    const shroud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.14, 16, 1, true),
      hullMat
    );
    shroud.castShadow = true;
    podGroup.add(shroud);

    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), trimMat);
    strut.position.set(-dir * 0.14, 0, 0);
    podGroup.add(strut);

    const rotorHub = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 10), trimMat);
    rotorHub.add(hub);

    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.85,
    });
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.04), bladeMat);
      blade.rotation.y = (b * Math.PI * 2) / 3;
      blade.rotation.x = 0.22;
      rotorHub.add(blade);
    }
    podGroup.add(rotorHub);

    // Subtle cyan thruster underglow ring
    const underGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.08, 0.13, 16),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    underGlow.rotation.x = Math.PI / 2;
    underGlow.position.y = -0.075;
    podGroup.add(underGlow);

    coreGroup.add(podGroup);
    return rotorHub;
  };

  const rotorLeft = makeTurbine(-1);
  const rotorRight = makeTurbine(1);

  // 5. Recessed Scanner Eye + Clearcoat Optic Glass Lens
  const eyeBezel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 10, 20), trimMat);
  eyeBezel.position.set(0, 0, 0.39);
  coreGroup.add(eyeBezel);

  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), eyeMat);
  eye.scale.set(1, 1, 0.55);
  eye.position.set(0, 0, 0.37);
  coreGroup.add(eye);

  const opticDome = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), opticGlassMat);
  opticDome.scale.set(1, 1, 0.45);
  opticDome.position.set(0, 0, 0.40);
  coreGroup.add(opticDome);

  // Subtle downward volumetric scan cone
  const scanCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 1.45, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scanCone.position.set(0, -0.78, 0.25);
  scanCone.rotation.x = 0.22;
  coreGroup.add(scanCone);

  // 6. Stun Visual Arc Ring
  const stunSparkGroup = new THREE.Group();
  const stunArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.025, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
  );
  stunArc.rotation.x = Math.PI / 3;
  stunSparkGroup.add(stunArc);
  stunSparkGroup.visible = false;
  coreGroup.add(stunSparkGroup);

  // 7. Floating Single-Target HP Bar (appears when damaged by melee)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 0.86, 0);
  hpBarGroup.visible = false;
  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.92, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide })
  );
  hpBarGroup.add(hpBg);
  const hpFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
  );
  hpFill.position.z = 0.01;
  hpBarGroup.add(hpFill);
  coreGroup.add(hpBarGroup);

  return {
    root,
    coreGroup,
    gyroRing,
    rotorLeft,
    rotorRight,
    eyeMat,
    stunSparkGroup,
    hpBarGroup,
    hpFill,
  };
}

export interface ServerTerminalNodeRig {
  root: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  screenMat: THREE.MeshStandardMaterial;
  haloRing: THREE.Mesh;
}

export function createServerTerminalNodeModel(
  textures: ProceduralTexturePack,
  accentColor: number
): ServerTerminalNodeRig {
  const root = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    map: textures.metalColor,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.75,
    metalness: 0.55,
  });
  const rackMat = new THREE.MeshStandardMaterial({
    map: textures.serverRackColor,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: textures.serverRackEmissive,
    emissiveIntensity: 1.5,
    normalMap: textures.serverRackNormal,
    roughness: 0.36,
    metalness: 0.76,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.3,
    metalness: 0.88,
  });
  const glassDoorMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.22,
  });

  // 1. Bolted Steel Plinth Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 2.1), plinthMat);
  base.position.y = 0.11;
  base.receiveShadow = true;
  base.castShadow = true;
  root.add(base);

  // 2 & 3. Twin Server Rack Towers with Smoked Glass Front Doors
  for (const sx of [-0.94, 0.94]) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.55, 0.9), rackMat);
    rack.position.set(sx, 1.48, -0.25);
    rack.castShadow = true;
    rack.receiveShadow = true;
    root.add(rack);

    const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.4, 0.025), glassDoorMat);
    glassDoor.position.set(sx, 1.48, 0.215);
    root.add(glassDoor);

    // Braided floor cable conduit from rack into plinth
    const conduit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.65, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.2 })
    );
    conduit.rotation.z = Math.PI / 2;
    conduit.position.set(sx * 0.5, 0.25, -0.35);
    root.add(conduit);
  }

  // 4. Central Terminal Desk Pedestal + Keyboard
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.05, 0.68), frameMat);
  desk.position.set(0, 0.74, 0.25);
  desk.castShadow = true;
  root.add(desk);

  const kb = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.024, 0.22),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: accentColor,
      emissiveIntensity: 0.35,
      roughness: 0.45,
    })
  );
  kb.position.set(0, 1.28, 0.34);
  root.add(kb);

  // 5. Recessed Aluminum Monitor Bezel + Crisp Display
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.65, 0.06), frameMat);
  bezel.position.set(0, 1.56, 0.21);
  bezel.rotation.x = -0.22;
  bezel.castShadow = true;
  root.add(bezel);

  const screenMat = new THREE.MeshStandardMaterial({
    map: textures.terminalScreenColor,
    emissive: accentColor,
    emissiveMap: textures.terminalScreenColor,
    emissiveIntensity: 1.05,
    roughness: 0.12,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.56), screenMat);
  screen.position.set(0, 1.565, 0.244);
  screen.rotation.x = -0.22;
  root.add(screen);

  // 6. Overhead Steel Bridge & Dual Status Beacons
  const beaconMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.22, 0.56), frameMat);
  bridge.position.set(0, 2.86, -0.25);
  bridge.castShadow = true;
  root.add(bridge);

  const beaconBar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.16), beaconMat);
  beaconBar.position.set(0, 3.01, -0.25);
  root.add(beaconBar);

  // 7. Interactive Floor Halo Ring
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(1.42, 1.66, 36),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.03;
  root.add(haloRing);

  return { root, beaconMat, screenMat, haloRing };
}

export interface BlastGateRig {
  root: THREE.Group;
  leftDoor: THREE.Mesh;
  rightDoor: THREE.Mesh;
  laserField: THREE.Mesh;
  statusMat: THREE.MeshStandardMaterial;
}

export function createBlastGateModel(
  textures: ProceduralTexturePack,
  width = 5.2
): BlastGateRig {
  const root = new THREE.Group();

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.45,
    metalness: 0.85,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: textures.hazardColor,
    normalMap: textures.metalNormal,
    roughness: 0.58,
    metalness: 0.25,
  });
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    normalMap: textures.metalNormal,
    roughnessMap: textures.metalRoughness,
    roughness: 0.5,
    metalness: 0.82,
    clearcoat: 0.2,
    clearcoatRoughness: 0.4,
  });
  const hydraulicChrome = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.15,
    metalness: 0.96,
  });
  const statusMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
  });

  // Left & Right Heavy Pillars + Hydraulic Pistons
  for (const sx of [-width / 2 - 0.35, width / 2 + 0.35]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.3, 0.95), pillarMat);
    pillar.position.set(sx, 2.15, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);

    // Dual hydraulic rams mounted on pillars
    for (const py of [1.1, 2.7]) {
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.85, 12),
        hydraulicChrome
      );
      cyl.rotation.z = Math.PI / 2;
      cyl.position.set(sx * 0.94, py, 0.34);
      root.add(cyl);
    }

    // Strobe beacon on pillar crown
    const strobe = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 12), statusMat);
    strobe.position.set(sx, 4.42, 0.22);
    root.add(strobe);
  }

  // Overhead Caution Lintel
  const header = new THREE.Mesh(new THREE.BoxGeometry(width + 1.5, 0.58, 1.0), hazardMat);
  header.position.set(0, 4.12, 0);
  header.castShadow = true;
  root.add(header);

  // Status Indicator Strip
  const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.62, 0.16, 1.06), statusMat);
  statusStrip.position.set(0, 3.78, 0);
  root.add(statusStrip);

  // Sliding Left/Right Armored Doors with Recessed Trim Ribs
  const doorW = width / 2;
  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(doorW, 3.6, 0.38), doorMat);
  leftDoor.position.set(-doorW / 2, 1.8, 0);
  leftDoor.castShadow = true;
  leftDoor.receiveShadow = true;
  const leftRib = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.78, 0.22, 0.44), hazardMat);
  leftRib.position.set(0, -0.5, 0);
  leftDoor.add(leftRib);
  root.add(leftDoor);

  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(doorW, 3.6, 0.38), doorMat);
  rightDoor.position.set(doorW / 2, 1.8, 0);
  rightDoor.castShadow = true;
  rightDoor.receiveShadow = true;
  const rightRib = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.78, 0.22, 0.44), hazardMat);
  rightRib.position.set(0, -0.5, 0);
  rightDoor.add(rightRib);
  root.add(rightDoor);

  // Laser Containment Energy Shield Mesh
  const laserField = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 3.55),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  laserField.position.set(0, 1.8, 0);
  root.add(laserField);

  return { root, leftDoor, rightDoor, laserField, statusMat };
}

export interface PickupRig {
  root: THREE.Group;
  crystal: THREE.Mesh;
  ring: THREE.Mesh;
}

export function createPickupModel(
  colorHex: number,
  kind: 'shield' | 'emp' | 'jammer' | 'destroyer' | 'remote_hack' = 'emp'
): PickupRig {
  const root = new THREE.Group();

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.44, 0.15, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.88 })
  );
  pedestal.position.y = 0.075;
  pedestal.castShadow = true;
  root.add(pedestal);

  const emitterRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.025, 8, 20),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    })
  );
  emitterRing.rotation.x = Math.PI / 2;
  emitterRing.position.y = 0.16;
  root.add(emitterRing);

  const coreGeo: THREE.BufferGeometry =
    kind === 'jammer'
      ? new THREE.CylinderGeometry(0.14, 0.24, 0.5, 6)
      : kind === 'destroyer'
      ? new THREE.IcosahedronGeometry(0.27, 0)
      : kind === 'remote_hack'
      ? new THREE.BoxGeometry(0.34, 0.24, 0.22)
      : kind === 'shield'
      ? new THREE.DodecahedronGeometry(0.26, 0)
      : new THREE.OctahedronGeometry(0.28, 0);

  const crystal = new THREE.Mesh(
    coreGeo,
    new THREE.MeshPhysicalMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.55,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    })
  );
  crystal.position.y = 0.85;
  root.add(crystal);

  // Add subtle thematic detail attached to the rotating core
  if (kind === 'remote_hack') {
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.028, 0.32, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    antenna.position.set(0.1, 0.24, 0);
    crystal.add(antenna);
  } else if (kind === 'jammer') {
    const waveRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.018, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xe9d5ff, transparent: true, opacity: 0.75 })
    );
    waveRing.rotation.x = Math.PI / 3;
    crystal.add(waveRing);
  } else if (kind === 'destroyer') {
    const warheadTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.26, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    warheadTip.position.y = 0.28;
    crystal.add(warheadTip);
  }

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.44, 0.024, 10, 28),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.78 })
  );
  ring.position.y = 0.85;
  root.add(ring);

  return { root, crystal, ring };
}
