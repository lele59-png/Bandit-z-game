import * as THREE from 'three';

export interface ProceduralTexturePack {
  floorColor: THREE.CanvasTexture;
  floorNormal: THREE.DataTexture;
  floorRoughness: THREE.DataTexture;
  metalColor: THREE.CanvasTexture;
  metalNormal: THREE.DataTexture;
  metalRoughness: THREE.DataTexture;
  serverRackColor: THREE.CanvasTexture;
  serverRackEmissive: THREE.CanvasTexture;
  serverRackNormal: THREE.DataTexture;
  hazardColor: THREE.CanvasTexture;
  terminalScreenColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

/** Deterministic fast PRNG for crisp procedural surface grain & micro-wear */
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Converts a [0..1] scalar heightfield into a seamless tangent-space Normal DataTexture */
function heightToNormalTexture(
  height: Float32Array,
  width: number,
  heightSize: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(width * heightSize * 4);
  const sample = (x: number, y: number) => {
    const wx = ((x % width) + width) % width;
    const wy = ((y % heightSize) + heightSize) % heightSize;
    return height[wy * width + wx];
  };

  for (let y = 0; y < heightSize; y++) {
    for (let x = 0; x < width; x++) {
      // 3x3 Sobel filter
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * width + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, width, heightSize, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Converts a [0..1] roughness scalar array into a linear grayscale DataTexture */
function scalarToGrayTexture(
  values: Float32Array,
  width: number,
  heightSize: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(width * heightSize * 4);
  for (let i = 0; i < width * heightSize; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, heightSize, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(
  renderer: THREE.WebGLRenderer,
  accentHex: string
): ProceduralTexturePack {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const rng = makeRng(133742);

  // ========================================================================
  // 1. REALISTIC INDUSTRIAL CYBER-DECK FLOOR (Albedo + Normal + Roughness)
  // ========================================================================
  const floorSize = 512;
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = floorSize;
  floorCanvas.height = floorSize;
  const fctx = floorCanvas.getContext('2d')!;

  const floorHeight = new Float32Array(floorSize * floorSize);
  const floorRoughArr = new Float32Array(floorSize * floorSize);

  // Base dark brushed alloy + subtle damp variation
  fctx.fillStyle = '#0a0f17';
  fctx.fillRect(0, 0, floorSize, floorSize);

  for (let y = 0; y < floorSize; y++) {
    const streak = (rng() - 0.5) * 0.04;
    for (let x = 0; x < floorSize; x++) {
      const idx = y * floorSize + x;
      const tileX = x % 128;
      const tileY = y % 128;
      const cellX = Math.floor(x / 128);
      const cellY = Math.floor(y / 128);

      // Panel seam & bevel
      const distEdge = Math.min(tileX, 127 - tileX, tileY, 127 - tileY);
      let h = 0.65;
      let rough = 0.42 + streak;

      if (distEdge <= 2) {
        h = 0.15; // deep seam
        rough = 0.85;
      } else if (distEdge <= 5) {
        h = 0.45 + (distEdge - 2) * 0.07; // chamfered bevel
        rough = 0.55;
      } else if ((cellX + cellY) % 2 === 1 && tileX > 18 && tileX < 110 && tileY > 18 && tileY < 110) {
        // Recessed perforated anti-slip metal grate in alternating panels
        const gx = (tileX - 18) % 10;
        const gy = (tileY - 18) % 10;
        const inHole = gx >= 2 && gx <= 6 && gy >= 2 && gy <= 6;
        h = inHole ? 0.25 : 0.72;
        rough = inHole ? 0.82 : 0.34;
      } else {
        // Smooth brushed steel tile with subtle damp sheen patches
        const wave = Math.sin(x * 0.035 + y * 0.02) * Math.cos(y * 0.04 - x * 0.015);
        rough = wave > 0.38 ? 0.18 : 0.38 + (rng() - 0.5) * 0.06;
        h = 0.68 + Math.sin(x * 0.5) * 0.015 + (rng() - 0.5) * 0.02;
      }

      // Corner bolt heads
      const bx = tileX < 64 ? tileX - 11 : tileX - 117;
      const by = tileY < 64 ? tileY - 11 : tileY - 117;
      const bDist = Math.hypot(bx, by);
      if (bDist < 4.2) {
        h = 0.92 - bDist * 0.05;
        rough = 0.25;
      }

      floorHeight[idx] = h;
      floorRoughArr[idx] = Math.max(0.14, Math.min(0.95, rough));
    }
  }

  // Paint albedo over structural height cues
  for (let cy = 0; cy < 4; cy++) {
    for (let cx = 0; cx < 4; cx++) {
      const px = cx * 128;
      const py = cy * 128;
      const isGrate = (cx + cy) % 2 === 1;

      const grad = fctx.createLinearGradient(px, py, px + 128, py + 128);
      grad.addColorStop(0, isGrate ? '#111926' : '#152030');
      grad.addColorStop(1, isGrate ? '#0c121c' : '#0f1724');
      fctx.fillStyle = grad;
      fctx.fillRect(px + 3, py + 3, 122, 122);

      // Brushed horizontal micro-grain
      fctx.fillStyle = 'rgba(255,255,255,0.02)';
      for (let s = 0; s < 22; s++) {
        const sy = py + 6 + Math.floor(rng() * 114);
        fctx.fillRect(px + 6, sy, 114, 1);
      }

      // Grate perforations
      if (isGrate) {
        fctx.fillStyle = '#060a10';
        for (let gy = py + 20; gy < py + 108; gy += 10) {
          for (let gx = px + 20; gx < px + 108; gx += 10) {
            fctx.fillRect(gx, gy, 5, 5);
          }
        }
      }

      // Outer chamfer highlight & seam shadow
      fctx.strokeStyle = '#05080d';
      fctx.lineWidth = 3;
      fctx.strokeRect(px + 1.5, py + 1.5, 125, 125);
      fctx.strokeStyle = '#243449';
      fctx.lineWidth = 1;
      fctx.strokeRect(px + 4, py + 4, 120, 120);

      // Corner rivets
      fctx.fillStyle = '#3b4f69';
      for (const ox of [11, 117]) {
        for (const oy of [11, 117]) {
          fctx.beginPath();
          fctx.arc(px + ox, py + oy, 3, 0, Math.PI * 2);
          fctx.fill();
        }
      }
    }
  }

  // Subtle embedded conduit trace lines
  fctx.strokeStyle = accentHex;
  fctx.globalAlpha = 0.22;
  fctx.lineWidth = 2;
  fctx.beginPath();
  fctx.moveTo(0, 256);
  fctx.lineTo(192, 256);
  fctx.lineTo(224, 224);
  fctx.lineTo(288, 224);
  fctx.lineTo(320, 256);
  fctx.lineTo(512, 256);
  fctx.moveTo(256, 0);
  fctx.lineTo(256, 512);
  fctx.stroke();
  fctx.globalAlpha = 1;

  const floorColor = new THREE.CanvasTexture(floorCanvas);
  floorColor.colorSpace = THREE.SRGBColorSpace;
  floorColor.wrapS = THREE.RepeatWrapping;
  floorColor.wrapT = THREE.RepeatWrapping;
  floorColor.repeat.set(21, 27);
  floorColor.anisotropy = maxAniso;

  const floorNormal = heightToNormalTexture(floorHeight, floorSize, floorSize, 2.4, 21, 27, maxAniso);
  const floorRoughness = scalarToGrayTexture(floorRoughArr, floorSize, floorSize, 21, 27, maxAniso);

  // ========================================================================
  // 2. BRUSHED ARMOR & CRATE METAL (Albedo + Normal + Roughness)
  // ========================================================================
  const metalSize = 256;
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = metalSize;
  metalCanvas.height = metalSize;
  const mctx = metalCanvas.getContext('2d')!;
  const metalHeight = new Float32Array(metalSize * metalSize);
  const metalRoughArr = new Float32Array(metalSize * metalSize);

  mctx.fillStyle = '#1b2433';
  mctx.fillRect(0, 0, metalSize, metalSize);

  for (let y = 0; y < metalSize; y++) {
    const brush = (rng() - 0.5) * 0.05;
    for (let x = 0; x < metalSize; x++) {
      const idx = y * metalSize + x;
      const edge = Math.min(x, metalSize - 1 - x, y, metalSize - 1 - y);
      const isRib = y > 96 && y < 160 && x % 32 < 6;
      let h = 0.65 + brush * 0.4;
      let rough = 0.36 + brush;

      if (edge < 4) {
        h = 0.2;
        rough = 0.72;
      } else if (edge < 8) {
        h = 0.5;
        rough = 0.25; // edge wear polish
      } else if (isRib) {
        h = 0.85;
        rough = 0.3;
      }
      metalHeight[idx] = h;
      metalRoughArr[idx] = Math.max(0.18, Math.min(0.85, rough));
    }
  }

  mctx.strokeStyle = '#0d131d';
  mctx.lineWidth = 4;
  mctx.strokeRect(2, 2, 252, 252);
  mctx.strokeStyle = '#2d3b50';
  mctx.lineWidth = 2;
  mctx.strokeRect(6, 6, 244, 244);

  // Brushed wear lines & structural ribs
  mctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 64; i++) {
    mctx.fillRect(8, Math.floor(rng() * 240) + 8, 240, 1);
  }
  mctx.fillStyle = '#243042';
  for (let rx = 32; rx < 224; rx += 32) {
    mctx.fillRect(rx, 96, 6, 64);
  }

  const metalColor = new THREE.CanvasTexture(metalCanvas);
  metalColor.colorSpace = THREE.SRGBColorSpace;
  metalColor.wrapS = THREE.RepeatWrapping;
  metalColor.wrapT = THREE.RepeatWrapping;
  metalColor.anisotropy = maxAniso;

  const metalNormal = heightToNormalTexture(metalHeight, metalSize, metalSize, 1.8, 1, 1, maxAniso);
  const metalRoughness = scalarToGrayTexture(metalRoughArr, metalSize, metalSize, 1, 1, maxAniso);

  // ========================================================================
  // 3. SERVER RACK TOWER (Albedo + Emissive LEDs + Normal)
  // ========================================================================
  const rackW = 256;
  const rackH = 512;
  const rackCanvas = document.createElement('canvas');
  rackCanvas.width = rackW;
  rackCanvas.height = rackH;
  const rctx = rackCanvas.getContext('2d')!;

  const rackEmCanvas = document.createElement('canvas');
  rackEmCanvas.width = rackW;
  rackEmCanvas.height = rackH;
  const rectx = rackEmCanvas.getContext('2d')!;
  rectx.fillStyle = '#000000';
  rectx.fillRect(0, 0, rackW, rackH);

  const rackHeight = new Float32Array(rackW * rackH);
  rackHeight.fill(0.5);

  rctx.fillStyle = '#090d14';
  rctx.fillRect(0, 0, rackW, rackH);
  rctx.strokeStyle = '#1e293b';
  rctx.lineWidth = 8;
  rctx.strokeRect(4, 4, 248, 504);

  const ledColors = ['#10b981', '#06b6d4', '#f59e0b', accentHex];
  for (let row = 0; row < 16; row++) {
    const ry = 18 + row * 30;
    rctx.fillStyle = '#111827';
    rctx.fillRect(16, ry, 224, 24);
    rctx.strokeStyle = '#253144';
    rctx.lineWidth = 1;
    rctx.strokeRect(16, ry, 224, 24);

    // Height bump for blade faceplate
    for (let yy = ry; yy < ry + 24; yy++) {
      for (let xx = 16; xx < 240; xx++) {
        rackHeight[yy * rackW + xx] = xx === 16 || xx === 239 || yy === ry || yy === ry + 23 ? 0.25 : 0.72;
      }
    }

    // Recessed ventilation slots
    rctx.fillStyle = '#04070d';
    for (let s = 0; s < 10; s++) {
      const sx = 24 + s * 13;
      rctx.fillRect(sx, ry + 6, 8, 12);
      for (let yy = ry + 6; yy < ry + 18; yy++) {
        for (let xx = sx; xx < sx + 8; xx++) {
          rackHeight[yy * rackW + xx] = 0.12;
        }
      }
    }

    // Glowing Status LEDs (written to both Albedo & dedicated Emissive map)
    for (let l = 0; l < 4; l++) {
      const col = (row + l) % 4 === 0 ? accentHex : ledColors[(row + l) % ledColors.length];
      const lx = 168 + l * 16;
      rctx.fillStyle = col;
      rctx.fillRect(lx, ry + 9, 8, 5);
      rectx.fillStyle = col;
      rectx.fillRect(lx, ry + 9, 8, 5);
    }
  }

  const serverRackColor = new THREE.CanvasTexture(rackCanvas);
  serverRackColor.colorSpace = THREE.SRGBColorSpace;
  serverRackColor.anisotropy = maxAniso;

  const serverRackEmissive = new THREE.CanvasTexture(rackEmCanvas);
  serverRackEmissive.colorSpace = THREE.SRGBColorSpace;
  serverRackEmissive.anisotropy = maxAniso;

  const serverRackNormal = heightToNormalTexture(rackHeight, rackW, rackH, 2.0, 1, 1, maxAniso);

  // ========================================================================
  // 4. HAZARD CAUTION STRIPE TEXTURE (with brushed steel wear)
  // ========================================================================
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 64;
  const hctx = hazCanvas.getContext('2d')!;
  hctx.fillStyle = '#14171c';
  hctx.fillRect(0, 0, 256, 64);
  hctx.fillStyle = '#eab308';
  for (let x = -64; x < 320; x += 48) {
    hctx.beginPath();
    hctx.moveTo(x, 64);
    hctx.lineTo(x + 24, 64);
    hctx.lineTo(x + 56, 0);
    hctx.lineTo(x + 32, 0);
    hctx.closePath();
    hctx.fill();
  }
  // Subtle industrial scuff marks
  hctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  for (let s = 0; s < 30; s++) {
    hctx.fillRect(Math.floor(rng() * 240), Math.floor(rng() * 60), 14, 2);
  }
  const hazardColor = new THREE.CanvasTexture(hazCanvas);
  hazardColor.colorSpace = THREE.SRGBColorSpace;
  hazardColor.wrapS = THREE.RepeatWrapping;
  hazardColor.wrapT = THREE.RepeatWrapping;
  hazardColor.repeat.set(4, 1);
  hazardColor.anisotropy = maxAniso;

  // ========================================================================
  // 5. HIGH-RES HOLOGRAPHIC TERMINAL DISPLAY
  // ========================================================================
  const termCanvas = document.createElement('canvas');
  termCanvas.width = 512;
  termCanvas.height = 384;
  const tctx = termCanvas.getContext('2d')!;
  tctx.fillStyle = '#020e09';
  tctx.fillRect(0, 0, 512, 384);
  tctx.strokeStyle = accentHex;
  tctx.lineWidth = 4;
  tctx.strokeRect(8, 8, 496, 368);

  // Header bar
  tctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  tctx.fillRect(14, 14, 484, 42);
  tctx.fillStyle = accentHex;
  tctx.font = 'bold 22px monospace';
  tctx.fillText('OTW // CITADEL NODE TERMINAL', 28, 42);

  tctx.fillStyle = '#34d399';
  tctx.font = '18px monospace';
  tctx.fillText('$ ssh bandit@citadel.internal -p 2220', 28, 96);
  tctx.fillStyle = '#94a3b8';
  tctx.fillText('RSA_FINGERPRINT: SHA256:9fA2...c71E', 28, 134);
  tctx.fillText('KERNEL: Linux 6.8.0-seccomp x86_64', 28, 168);
  tctx.fillStyle = '#22c55e';
  tctx.fillText('> SHELL_ACCESS: READY [BASH 5.2]', 28, 212);
  tctx.fillText('> PACKET_CIPHER: AES-256-GCM', 28, 246);
  tctx.fillStyle = accentHex;
  tctx.font = 'bold 20px monospace';
  tctx.fillText('[ TEKAN E / TAB UNTUK JACK-IN ]', 28, 314);

  // LCD scanlines + pixel vignette
  tctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 384; y += 4) {
    tctx.fillRect(0, y, 512, 1);
  }
  const terminalScreenColor = new THREE.CanvasTexture(termCanvas);
  terminalScreenColor.colorSpace = THREE.SRGBColorSpace;
  terminalScreenColor.anisotropy = maxAniso;

  // ========================================================================
  // 6. SOFT CONTACT SHADOW
  // ========================================================================
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return {
    floorColor,
    floorNormal,
    floorRoughness,
    metalColor,
    metalNormal,
    metalRoughness,
    serverRackColor,
    serverRackEmissive,
    serverRackNormal,
    hazardColor,
    terminalScreenColor,
    contactShadow,
    dispose: () => {
      floorColor.dispose();
      floorNormal.dispose();
      floorRoughness.dispose();
      metalColor.dispose();
      metalNormal.dispose();
      metalRoughness.dispose();
      serverRackColor.dispose();
      serverRackEmissive.dispose();
      serverRackNormal.dispose();
      hazardColor.dispose();
      terminalScreenColor.dispose();
      contactShadow.dispose();
    },
  };
}
