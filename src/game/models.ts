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
  visorMat: THREE.MeshStandardMaterial;
  thrusterMat: THREE.MeshStandardMaterial;
  empRing: THREE.Mesh;
}

export function createOperativeModel(
  textures: ProceduralTexturePack,
  accentColor: number
): OperativeRig {
  const root = new THREE.Group();

  // Contact shadow grounded at y = 0.02
  const shadowGeo = new THREE.PlaneGeometry(1.35, 1.35);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Realistic human PBR materials (varied roughness & metalness)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a382,
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1715,
    roughness: 0.58,
    metalness: 0.05,
  });
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x1e2633,
    roughness: 0.78,
    metalness: 0.08,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.85,
    metalness: 0.02,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.86,
    metalness: 0.04,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.55,
    metalness: 0.15,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.7,
    metalness: 0.05,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.75,
    metalness: 0.12,
  });
  // Accent trim / smartwatch / earpiece LED (keeps visorMat field for sector accent & hit flash)
  const visorMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.3,
  });
  const thrusterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.2,
    roughness: 0.25,
    metalness: 0.2,
  });

  // 1. PELVIS / HIPS (y = 0.86)
  const pelvis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.175, 0.18, 16),
    pantsMat
  );
  pelvis.scale.set(1.12, 1, 0.82);
  pelvis.position.set(0, 0.88, 0);
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  // Belt with metal buckle
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.168, 0.168, 0.045, 16),
    new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.45, metalness: 0.2 })
  );
  belt.scale.set(1.12, 1, 0.83);
  belt.position.set(0, 0.96, 0);
  bodyGroup.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.05, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.88 })
  );
  buckle.position.set(0, 0.96, 0.145);
  bodyGroup.add(buckle);

  // 2. ARTICULATED HUMAN LEGS (Hip -> Thigh -> Knee -> Shin -> Sneaker)
  const makeHumanLeg = (xOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.84, 0);

    // Thigh (tapered organic cylinder + hip sphere)
    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), pantsMat);
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.068, 0.39, 14),
      pantsMat
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    // Knee Pivot Group
    const knee = new THREE.Group();
    knee.position.set(0, -0.4, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), pantsMat);
    knee.add(kneeCap);

    // Calf / Shin
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.048, 0.37, 14),
      pantsMat
    );
    shin.position.y = -0.19;
    shin.castShadow = true;
    knee.add(shin);

    // Human Sneaker / Boot (grounded so bottom of sole is at y = 0 when straight)
    const shoeUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.075, 0.22),
      shoeMat
    );
    shoeUpper.position.set(0, -0.395, 0.04);
    shoeUpper.castShadow = true;
    knee.add(shoeUpper);

    const toeCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      shoeMat
    );
    toeCap.scale.set(1, 0.65, 1.15);
    toeCap.position.set(0, -0.405, 0.145);
    knee.add(toeCap);

    const shoeSole = new THREE.Mesh(
      new THREE.BoxGeometry(0.118, 0.028, 0.25),
      soleMat
    );
    shoeSole.position.set(0, -0.428, 0.048);
    shoeSole.castShadow = true;
    knee.add(shoeSole);

    return { hip, knee };
  };

  const leftLegRig = makeHumanLeg(-0.105);
  const rightLegRig = makeHumanLeg(0.105);
  const leftLeg = leftLegRig.hip;
  const leftKnee = leftLegRig.knee;
  const rightLeg = rightLegRig.hip;
  const rightKnee = rightLegRig.knee;
  bodyGroup.add(leftLeg, rightLeg);

  // 3. SPINE & ORGANIC HUMAN TORSO (Jacket over T-shirt)
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.96, 0);
  bodyGroup.add(spineGroup);

  // LatheGeometry sculpted human torso profile
  const torsoProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.155, 0.02),
    new THREE.Vector2(0.148, 0.14), // waist
    new THREE.Vector2(0.175, 0.30), // ribcage
    new THREE.Vector2(0.195, 0.44), // chest/shoulders
    new THREE.Vector2(0.13, 0.51), // collar
    new THREE.Vector2(0.06, 0.53),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 20);
  const torso = new THREE.Mesh(torsoGeo, jacketMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.castShadow = true;
  spineGroup.add(torso);

  // Inner T-shirt V-neck chest panel
  const shirtPanel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.055, 0.28, 12),
    shirtMat
  );
  shirtPanel.scale.set(1.1, 1, 0.5);
  shirtPanel.position.set(0, 0.37, 0.105);
  spineGroup.add(shirtPanel);

  // Jacket zipper / subtle cyber trim line
  const trimLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.32, 0.02),
    visorMat
  );
  trimLine.position.set(0.068, 0.28, 0.132);
  spineGroup.add(trimLine);

  // Jacket Collar / Hood fold around neck
  const hoodFold = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.036, 10, 20),
    jacketMat
  );
  hoodFold.rotation.x = Math.PI / 2 + 0.15;
  hoodFold.position.set(0, 0.495, -0.02);
  spineGroup.add(hoodFold);

  // Realistic Everyday Laptop Backpack
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.38, 0.13),
    packMat
  );
  backpack.position.set(0, 0.29, -0.17);
  backpack.castShadow = true;
  spineGroup.add(backpack);

  const packPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.18, 0.04),
    jacketMat
  );
  packPocket.position.set(0, 0.21, -0.24);
  spineGroup.add(packPocket);

  // 4. NECK & REALISTIC HUMAN HEAD (Face, Eyes, Nose, Ears, Hair)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.52, 0.01);
  spineGroup.add(headGroup);

  // Human Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.062, 0.12, 14),
    skinMat
  );
  neck.position.set(0, 0.04, 0);
  neck.castShadow = true;
  headGroup.add(neck);

  // Cranium (human head oval)
  const cranium = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 22, 18),
    skinMat
  );
  cranium.scale.set(0.92, 1.06, 1.02);
  cranium.position.set(0, 0.20, 0.01);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Jaw & Chin contour
  const jaw = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 16, 12),
    skinMat
  );
  jaw.scale.set(0.88, 0.85, 0.95);
  jaw.position.set(0, 0.135, 0.032);
  headGroup.add(jaw);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 10, 8),
      skinMat
    );
    ear.scale.set(0.45, 1.0, 0.7);
    ear.position.set(side * 0.114, 0.195, -0.005);
    headGroup.add(ear);
  }

  // Nose
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.018, 0.048, 8),
    skinMat
  );
  nose.rotation.x = Math.PI * 0.38;
  nose.position.set(0, 0.185, 0.13);
  headGroup.add(nose);

  // Eyes (Sclera + Iris) & Eyebrows
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), scleraMat);
    sclera.scale.set(1.1, 0.78, 0.55);
    sclera.position.set(side * 0.042, 0.212, 0.114);
    headGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), irisMat);
    iris.scale.set(1, 1, 0.5);
    iris.position.set(side * 0.042, 0.212, 0.121);
    headGroup.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.012), hairMat);
    brow.position.set(side * 0.042, 0.232, 0.118);
    brow.rotation.z = side * -0.06;
    headGroup.add(brow);
  }

  // Mouth
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.007, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x9b6452, roughness: 0.6 })
  );
  mouth.position.set(0, 0.145, 0.115);
  headGroup.add(mouth);

  // Styled Human Hair (Top, Back, Sides, Front Swept Bangs)
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairTop.scale.set(0.95, 1.02, 1.06);
  hairTop.position.set(0, 0.215, 0.0);
  hairTop.rotation.x = -0.22;
  hairTop.castShadow = true;
  headGroup.add(hairTop);

  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 16, 12),
    hairMat
  );
  hairBack.scale.set(0.92, 0.95, 0.85);
  hairBack.position.set(0, 0.20, -0.03);
  headGroup.add(hairBack);

  const hairFringe = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.045, 0.065),
    hairMat
  );
  hairFringe.position.set(0.015, 0.278, 0.088);
  hairFringe.rotation.set(0.25, 0, -0.14);
  headGroup.add(hairFringe);

  // Subtle Bluetooth Tech Earpiece on right ear
  const earpiece = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.024, 0.032),
    visorMat
  );
  earpiece.position.set(0.122, 0.198, 0.01);
  headGroup.add(earpiece);

  // 5. ARTICULATED HUMAN ARMS (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const makeHumanArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.45, 0);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), jacketMat);
    shoulder.add(shoulderCap);

    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.048, 0.26, 12),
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

    // Rolled sleeve forearm (skin or sleeve cuff + skin wrist/hand)
    const sleeveForearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.047, 0.04, 0.14, 12),
      jacketMat
    );
    sleeveForearm.position.y = -0.075;
    sleeveForearm.castShadow = true;
    elbow.add(sleeveForearm);

    const wristSkin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.031, 0.11, 10),
      skinMat
    );
    wristSkin.position.y = -0.19;
    elbow.add(wristSkin);

    // Human Hand & Thumb
    const hand = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.08, 0.068),
      skinMat
    );
    hand.position.set(0, -0.27, 0.01);
    elbow.add(hand);

    return { shoulder, elbow };
  };

  const leftArmRig = makeHumanArm(-1);
  const rightArmRig = makeHumanArm(1);
  const leftArm = leftArmRig.shoulder;
  const leftElbow = leftArmRig.elbow;
  const rightArm = rightArmRig.shoulder;
  const rightElbow = rightArmRig.elbow;
  spineGroup.add(leftArm, rightArm);

  // Tactical Smartwatch on left wrist
  const watch = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.025, 0.078), visorMat);
  watch.position.set(0, -0.21, 0);
  leftElbow.add(watch);

  // 6. TACTICAL LAPTOP (Attached to chest/hands mount so it opens cleanly in front of human when hacking!)
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(0, 0.23, 0.34);
  spineGroup.add(laptopGroup);

  const laptopBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.018, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.88 })
  );
  laptopGroup.add(laptopBase);

  const laptopLid = new THREE.Mesh(
    new THREE.BoxGeometry(0.31, 0.21, 0.014),
    new THREE.MeshStandardMaterial({
      color: 0x052e16,
      emissive: 0x10b981,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    })
  );
  laptopLid.position.set(0, 0.105, -0.105);
  laptopLid.rotation.x = -0.25;
  laptopGroup.add(laptopLid);
  // Hidden while running/walking; deploys open in front of the operative when Terminal is active
  laptopGroup.visible = false;

  // Compact closed laptop slung on side/hand when walking (carried in right hand)
  const carriedLaptop = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.22, 0.30),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.85 })
  );
  carriedLaptop.position.set(0.035, -0.32, 0.02);
  rightElbow.add(carriedLaptop);

  // EMP Pulse Ring (hidden until activated)
  const empRing = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.95, 36),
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
    visorMat,
    thrusterMat,
    empRing,
  };
}

export interface SentinelDroneRig {
  root: THREE.Group;
  coreGroup: THREE.Group;
  gyroRing: THREE.Mesh;
  eyeMat: THREE.MeshStandardMaterial;
  stunSparkGroup: THREE.Group;
}

export function createSentinelDroneModel(
  textures: ProceduralTexturePack
): SentinelDroneRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const coreGroup = new THREE.Group();
  coreGroup.position.y = 1.45;
  root.add(coreGroup);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x262b36,
    roughness: 0.28,
    metalness: 0.88,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    roughness: 0.7,
    metalness: 0.25,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  // 1. Central armored sphere
  const hull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), hullMat);
  hull.castShadow = true;
  coreGroup.add(hull);

  // 2. Rotating Gyro Ring
  const gyroRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 10, 28), trimMat);
  gyroRing.rotation.x = Math.PI / 2;
  gyroRing.castShadow = true;
  coreGroup.add(gyroRing);

  // 3 & 4. Twin Side Thruster Nacelles
  for (const dir of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.44, 12), hullMat);
    pod.position.set(dir * 0.58, 0.05, 0);
    pod.castShadow = true;
    coreGroup.add(pod);
  }

  // 5. Scanner Eye Lens
  const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16), eyeMat);
  eye.rotation.x = Math.PI / 2;
  eye.position.set(0, 0, 0.36);
  coreGroup.add(eye);

  // 6. Stun Visual Arc Ring
  const stunSparkGroup = new THREE.Group();
  const stunArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.025, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
  );
  stunArc.rotation.x = Math.PI / 3;
  stunSparkGroup.add(stunArc);
  stunSparkGroup.visible = false;
  coreGroup.add(stunSparkGroup);

  return { root, coreGroup, gyroRing, eyeMat, stunSparkGroup };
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
    color: 0x16202e,
    roughness: 0.65,
    metalness: 0.4,
  });
  const rackMat = new THREE.MeshStandardMaterial({
    map: textures.serverRackColor,
    roughness: 0.35,
    metalness: 0.75,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.25,
    metalness: 0.9,
  });

  // 1. Beveled Plinth Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.0), plinthMat);
  base.position.y = 0.11;
  base.receiveShadow = true;
  base.castShadow = true;
  root.add(base);

  // 2 & 3. Twin Server Rack Towers
  for (const sx of [-0.92, 0.92]) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.5, 0.9), rackMat);
    rack.position.set(sx, 1.46, -0.25);
    rack.castShadow = true;
    rack.receiveShadow = true;
    root.add(rack);
  }

  // 4. Central Terminal Desk Pedestal
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.05, 0.65), frameMat);
  desk.position.set(0, 0.74, 0.25);
  desk.castShadow = true;
  root.add(desk);

  // 5. Holographic Angled Laptop Screen
  const screenMat = new THREE.MeshStandardMaterial({
    map: textures.terminalScreenColor,
    emissive: accentColor,
    emissiveMap: textures.terminalScreenColor,
    emissiveIntensity: 0.9,
    roughness: 0.15,
  });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.58, 0.05), screenMat);
  screen.position.set(0, 1.54, 0.22);
  screen.rotation.x = -0.22;
  root.add(screen);

  // 6. Status Beacon Light Pillar
  const beaconMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.2, 0.5), frameMat);
  bridge.position.set(0, 2.8, -0.25);
  root.add(bridge);

  const beaconBar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.16), beaconMat);
  beaconBar.position.set(0, 2.94, -0.25);
  root.add(beaconBar);

  // 7. Interactive Floor Halo Ring
  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.62, 32),
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.55,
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
    roughness: 0.35,
    metalness: 0.85,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    map: textures.hazardColor,
    roughness: 0.65,
    metalness: 0.15,
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.4,
    metalness: 0.78,
  });
  const statusMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
  });

  // Left & Right Pillars
  for (const sx of [-width / 2 - 0.35, width / 2 + 0.35]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4.2, 0.9), pillarMat);
    pillar.position.set(sx, 2.1, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);
  }

  // Overhead Caution Lintel
  const header = new THREE.Mesh(new THREE.BoxGeometry(width + 1.4, 0.55, 0.95), hazardMat);
  header.position.set(0, 4.1, 0);
  header.castShadow = true;
  root.add(header);

  // Status Indicator Strip
  const statusStrip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.6, 0.16, 1.02), statusMat);
  statusStrip.position.set(0, 3.78, 0);
  root.add(statusStrip);

  // Sliding Left/Right Armored Doors
  const doorW = width / 2;
  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(doorW, 3.6, 0.35), doorMat);
  leftDoor.position.set(-doorW / 2, 1.8, 0);
  leftDoor.castShadow = true;
  root.add(leftDoor);

  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(doorW, 3.6, 0.35), doorMat);
  rightDoor.position.set(doorW / 2, 1.8, 0);
  rightDoor.castShadow = true;
  root.add(rightDoor);

  // Laser Energy Shield Mesh
  const laserField = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 3.5),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
      depthWrite: false,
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

export function createPickupModel(colorHex: number): PickupRig {
  const root = new THREE.Group();

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.85 })
  );
  pedestal.position.y = 0.07;
  root.add(pedestal);

  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.2,
    })
  );
  crystal.position.y = 0.85;
  root.add(crystal);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.025, 8, 24),
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.7 })
  );
  ring.position.y = 0.85;
  root.add(ring);

  return { root, crystal, ring };
}
