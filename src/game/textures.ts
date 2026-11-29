import * as THREE from 'three';

export interface ProceduralTexturePack {
  floorColor: THREE.CanvasTexture;
  serverRackColor: THREE.CanvasTexture;
  hazardColor: THREE.CanvasTexture;
  terminalScreenColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  renderer: THREE.WebGLRenderer,
  accentHex: string
): ProceduralTexturePack {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // 1. Cyber Floor Tile Texture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#0d131c';
  fctx.fillRect(0, 0, 512, 512);

  // Subtle brushed metal plating
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      fctx.fillStyle = (x + y) % 256 === 0 ? '#111824' : '#0f1620';
      fctx.fillRect(x + 2, y + 2, 124, 124);
      fctx.strokeStyle = '#1e2c3e';
      fctx.lineWidth = 2;
      fctx.strokeRect(x + 2, y + 2, 124, 124);

      // Corner rivets
      fctx.fillStyle = '#2c3f57';
      const offsets = [10, 118];
      for (const ox of offsets) {
        for (const oy of offsets) {
          fctx.beginPath();
          fctx.arc(x + ox, y + oy, 2.5, 0, Math.PI * 2);
          fctx.fill();
        }
      }
    }
  }
  // Glowing circuit trace lines
  fctx.strokeStyle = accentHex;
  fctx.globalAlpha = 0.25;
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
  floorColor.repeat.set(16, 16);
  floorColor.anisotropy = maxAniso;

  // 2. Server Rack Front Panel Texture
  const rackCanvas = document.createElement('canvas');
  rackCanvas.width = 256;
  rackCanvas.height = 512;
  const rctx = rackCanvas.getContext('2d')!;
  rctx.fillStyle = '#090d14';
  rctx.fillRect(0, 0, 256, 512);
  rctx.strokeStyle = '#1e293b';
  rctx.lineWidth = 6;
  rctx.strokeRect(4, 4, 248, 504);

  for (let row = 0; row < 16; row++) {
    const ry = 18 + row * 30;
    rctx.fillStyle = '#111827';
    rctx.fillRect(16, ry, 224, 22);
    rctx.strokeStyle = '#1f2937';
    rctx.lineWidth = 1;
    rctx.strokeRect(16, ry, 224, 22);

    // Ventilation slots
    rctx.fillStyle = '#05080f';
    for (let s = 0; s < 10; s++) {
      rctx.fillRect(24 + s * 13, ry + 6, 8, 10);
    }

    // Status LEDs
    const ledColors = ['#10b981', '#06b6d4', '#f59e0b', accentHex];
    for (let l = 0; l < 3; l++) {
      rctx.fillStyle = (row + l) % 4 === 0 ? accentHex : ledColors[(row + l) % ledColors.length];
      rctx.fillRect(175 + l * 18, ry + 8, 8, 5);
    }
  }
  const serverRackColor = new THREE.CanvasTexture(rackCanvas);
  serverRackColor.colorSpace = THREE.SRGBColorSpace;
  serverRackColor.anisotropy = maxAniso;

  // 3. Hazard Caution Stripe Texture
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 64;
  const hctx = hazCanvas.getContext('2d')!;
  hctx.fillStyle = '#18181b';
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
  const hazardColor = new THREE.CanvasTexture(hazCanvas);
  hazardColor.colorSpace = THREE.SRGBColorSpace;
  hazardColor.wrapS = THREE.RepeatWrapping;
  hazardColor.wrapT = THREE.RepeatWrapping;
  hazardColor.repeat.set(4, 1);
  hazardColor.anisotropy = maxAniso;

  // 4. Holographic Terminal Screen Texture
  const termCanvas = document.createElement('canvas');
  termCanvas.width = 256;
  termCanvas.height = 192;
  const tctx = termCanvas.getContext('2d')!;
  tctx.fillStyle = '#03120c';
  tctx.fillRect(0, 0, 256, 192);
  tctx.strokeStyle = accentHex;
  tctx.lineWidth = 3;
  tctx.strokeRect(4, 4, 248, 184);
  tctx.fillStyle = accentHex;
  tctx.font = 'bold 14px monospace';
  tctx.fillText('OTW // BANDIT NODE', 18, 28);
  tctx.fillStyle = '#34d399';
  tctx.font = '11px monospace';
  tctx.fillText('$ ssh bandit@localhost', 18, 56);
  tctx.fillText('> RSA_KEY: VERIFIED', 18, 78);
  tctx.fillText('> SHELL: /bin/bash', 18, 98);
  tctx.fillText('> [PRESS E TO JACK IN]', 18, 134);
  // Scanlines
  tctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < 192; y += 4) {
    tctx.fillRect(0, y, 256, 1);
  }
  const terminalScreenColor = new THREE.CanvasTexture(termCanvas);
  terminalScreenColor.colorSpace = THREE.SRGBColorSpace;
  terminalScreenColor.anisotropy = maxAniso;

  // 5. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.3)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  return {
    floorColor,
    serverRackColor,
    hazardColor,
    terminalScreenColor,
    contactShadow,
    dispose: () => {
      floorColor.dispose();
      serverRackColor.dispose();
      hazardColor.dispose();
      terminalScreenColor.dispose();
      contactShadow.dispose();
    },
  };
}
