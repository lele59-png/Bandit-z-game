import { ControlSettings, HudButtonId, HudButtonLayout, MovementControlMode } from './types';

export const HUD_BUTTON_IDS: HudButtonId[] = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'joystick',
  'attack',
  'emp',
  'hack',
  'dash',
  'jump',
];

export function getVisibleHudButtonIds(mode: MovementControlMode): HudButtonId[] {
  if (mode === 'joystick') {
    return ['joystick', 'attack', 'emp', 'hack', 'dash', 'jump'];
  }
  return ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'attack', 'emp', 'hack', 'dash', 'jump'];
}

export const HUD_BUTTON_META: Record<
  HudButtonId,
  { label: string; title: string; group: 'move' | 'action' }
> = {
  KeyW: { label: 'MAJU (W)', title: 'Maju (W)', group: 'move' },
  KeyA: { label: 'KIRI (A)', title: 'Kiri (A)', group: 'move' },
  KeyS: { label: 'MUNDUR (S)', title: 'Mundur (S)', group: 'move' },
  KeyD: { label: 'KANAN (D)', title: 'Kanan (D)', group: 'move' },
  joystick: { label: 'JOYSTICK', title: 'Joystick Analog 360°', group: 'move' },
  attack: { label: 'SERANG', title: 'Serangan Jarak Dekat (Q)', group: 'action' },
  emp: { label: 'EMP', title: 'Pulsa EMP (F)', group: 'action' },
  hack: { label: 'HACK', title: 'Buka Terminal (E)', group: 'action' },
  dash: { label: 'DASH', title: 'Tactical Dash (Shift)', group: 'action' },
  jump: { label: 'LOMPAT', title: 'Lompat (Spasi)', group: 'action' },
};

export const BASE_HUD_BUTTON_PX = 52;
export const MIN_BUTTON_SCALE = 0.6;
export const MAX_BUTTON_SCALE = 2.5;

export function clampScale(val: number): number {
  return Math.max(MIN_BUTTON_SCALE, Math.min(MAX_BUTTON_SCALE, val));
}

export function clampPct(val: number): number {
  return Math.max(4, Math.min(96, val));
}

export function getButtonScale(settings: ControlSettings, id: HudButtonId): number {
  const override = settings.buttonLayout?.[id]?.scale;
  return clampScale(typeof override === 'number' ? override : settings.buttonScale);
}

export function getButtonPixelSize(settings: ControlSettings, id: HudButtonId): number {
  const base = id === 'joystick' ? BASE_HUD_BUTTON_PX * 2.35 : BASE_HUD_BUTTON_PX;
  return Math.round(base * getButtonScale(settings, id));
}

export function getDefaultButtonPosition(
  id: HudButtonId,
  settings: ControlSettings,
  containerW: number,
  containerH: number
): { xPct: number; yPct: number } {
  const safeW = Math.max(360, containerW || 800);
  const safeH = Math.max(240, containerH || 420);

  const moveScale = clampScale(settings.buttonScale);
  const movePx = BASE_HUD_BUTTON_PX * moveScale;
  const gapPx = Math.max(6, Math.round(8 * Math.min(moveScale, 1.4)));

  const stepX = ((movePx + gapPx) / safeW) * 100;
  const stepY = ((movePx + gapPx) / safeH) * 100;

  const minLeftPct = ((movePx * 0.5 + 12) / safeW) * 100;
  const minBotMarginPct = ((movePx * 0.5 + 14) / safeH) * 100;

  const dpadCx = Math.max(minLeftPct + stepX, 13);
  const dpadCy = Math.min(100 - minBotMarginPct - stepY, 72);

  if (id === 'joystick') return { xPct: clampPct(dpadCx), yPct: clampPct(dpadCy) };
  if (id === 'KeyW') return { xPct: clampPct(dpadCx), yPct: clampPct(Math.max(18, dpadCy - stepY)) };
  if (id === 'KeyS') return { xPct: clampPct(dpadCx), yPct: clampPct(Math.min(94, dpadCy + stepY)) };
  if (id === 'KeyA') return { xPct: clampPct(Math.max(minLeftPct, dpadCx - stepX)), yPct: clampPct(dpadCy) };
  if (id === 'KeyD') return { xPct: clampPct(Math.min(46, dpadCx + stepX)), yPct: clampPct(dpadCy) };

  const minRightMarginPct = ((movePx * 0.5 + 12) / safeW) * 100;
  const rightColX = Math.min(100 - minRightMarginPct, 93);
  const leftColX = Math.max(54, rightColX - stepX);
  const farColX = Math.max(46, leftColX - stepX);
  const botRowY = Math.min(100 - minBotMarginPct, 87);
  const topRowY = Math.max(20, botRowY - stepY);

  if (id === 'attack') return { xPct: clampPct(farColX), yPct: clampPct(botRowY) };
  if (id === 'emp') return { xPct: clampPct(leftColX), yPct: clampPct(topRowY) };
  if (id === 'hack') return { xPct: clampPct(rightColX), yPct: clampPct(topRowY) };
  if (id === 'dash') return { xPct: clampPct(leftColX), yPct: clampPct(botRowY) };
  return { xPct: clampPct(rightColX), yPct: clampPct(botRowY) };
}

export function resolveHudButtonLayout(
  id: HudButtonId,
  settings: ControlSettings,
  containerW: number,
  containerH: number
): Required<HudButtonLayout> & { sizePx: number } {
  const custom = settings.buttonLayout?.[id];
  const def = getDefaultButtonPosition(id, settings, containerW, containerH);
  const scale = getButtonScale(settings, id);
  const base = id === 'joystick' ? BASE_HUD_BUTTON_PX * 2.35 : BASE_HUD_BUTTON_PX;
  const sizePx = Math.round(base * scale);
  return {
    xPct: clampPct(typeof custom?.xPct === 'number' ? custom.xPct : def.xPct),
    yPct: clampPct(typeof custom?.yPct === 'number' ? custom.yPct : def.yPct),
    scale,
    sizePx,
  };
}

export function clientPointToHudPct(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  isPortrait: boolean
): { xPct: number; yPct: number } {
  if (isPortrait) {
    const xPct = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
    const yPct = ((rect.right - clientX) / Math.max(1, rect.width)) * 100;
    return { xPct: clampPct(xPct), yPct: clampPct(yPct) };
  }
  const xPct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
  const yPct = ((clientY - rect.top) / Math.max(1, rect.height)) * 100;
  return { xPct: clampPct(xPct), yPct: clampPct(yPct) };
}
