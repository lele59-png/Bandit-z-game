import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { MinimapSnapshot } from '../game/types';

interface TopCenterMinimapProps {
  minimap?: MinimapSnapshot;
  activeLevel: number;
}

export const TopCenterMinimap: React.FC<TopCenterMinimapProps> = ({
  minimap,
  activeLevel,
}) => {
  const [expanded, setExpanded] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !minimap) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(120, Math.round(rect.width));
    const cssH = Math.max(54, Math.round(rect.height));

    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear background
    ctx.fillStyle = '#04080e';
    ctx.fillRect(0, 0, cssW, cssH);

    // Tactical radar range (centered on player; -Z is UP on screen)
    const viewSpanZ = expanded ? 148 : 82;
    const scale = cssH / viewSpanZ;
    const cx = cssW * 0.5;
    const cy = cssH * 0.54;

    const toScreenX = (wx: number) => cx + (wx - minimap.playerX) * scale;
    const toScreenY = (wz: number) => cy + (wz - minimap.playerZ) * scale;

    // 1. Arena corridor floor
    const leftX = toScreenX(-minimap.arenaHalfW);
    const rightX = toScreenX(minimap.arenaHalfW);
    const topZ = toScreenY(minimap.minZ);
    const botZ = toScreenY(minimap.maxZ);

    const floorTop = Math.max(0, topZ);
    const floorBot = Math.min(cssH, botZ);
    const floorLeft = Math.max(0, leftX);
    const floorRight = Math.min(cssW, rightX);

    if (floorBot > floorTop && floorRight > floorLeft) {
      ctx.fillStyle = '#0b1523';
      ctx.fillRect(floorLeft, floorTop, floorRight - floorLeft, floorBot - floorTop);
    }

    // Subtle 10m tactical grid inside corridor
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 1;
    const startZGrid = Math.floor((minimap.playerZ - viewSpanZ) / 10) * 10;
    const endZGrid = Math.ceil((minimap.playerZ + viewSpanZ) / 10) * 10;
    for (let gz = startZGrid; gz <= endZGrid; gz += 10) {
      if (gz < minimap.minZ || gz > minimap.maxZ) continue;
      const sy = toScreenY(gz);
      if (sy >= 0 && sy <= cssH) {
        ctx.beginPath();
        ctx.moveTo(Math.max(0, leftX), sy);
        ctx.lineTo(Math.min(cssW, rightX), sy);
        ctx.stroke();
      }
    }

    // Corridor outer guardrails
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
    ctx.lineWidth = 1.5;
    if (leftX >= 0 && leftX <= cssW) {
      ctx.beginPath();
      ctx.moveTo(leftX, floorTop);
      ctx.lineTo(leftX, floorBot);
      ctx.stroke();
    }
    if (rightX >= 0 && rightX <= cssW) {
      ctx.beginPath();
      ctx.moveTo(rightX, floorTop);
      ctx.lineTo(rightX, floorBot);
      ctx.stroke();
    }

    // 2. Blast Gates & flanking walls
    for (const g of minimap.gates) {
      const sy = toScreenY(g.z);
      if (sy < -8 || sy > cssH + 8) continue;
      const gateLeft = toScreenX(-g.halfWidth);
      const gateRight = toScreenX(g.halfWidth);

      // Flanking solid walls from corridor edge to doorway
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(leftX, sy);
      ctx.lineTo(gateLeft, sy);
      ctx.moveTo(gateRight, sy);
      ctx.lineTo(rightX, sy);
      ctx.stroke();

      // Door barrier
      if (!g.open) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(gateLeft, sy);
        ctx.lineTo(gateRight, sy);
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gateLeft, sy - 2);
        ctx.lineTo(gateLeft, sy + 2);
        ctx.moveTo(gateRight, sy - 2);
        ctx.lineTo(gateRight, sy + 2);
        ctx.stroke();
      }
    }

    // 3. Laser beams
    for (const l of minimap.lasers) {
      if (l.disabled) continue;
      const sy = toScreenY(l.z);
      if (sy < -6 || sy > cssH + 6) continue;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(toScreenX(-l.halfSpanX), sy);
      ctx.lineTo(toScreenX(l.halfSpanX), sy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Pickups
    for (const pk of minimap.pickups) {
      const sx = toScreenX(pk.x);
      const sy = toScreenY(pk.z);
      if (sx < -6 || sx > cssW + 6 || sy < -6 || sy > cssH + 6) continue;
      ctx.fillStyle =
        pk.kind === 'emp'
          ? '#22d3ee'
          : pk.kind === 'shield'
          ? '#34d399'
          : pk.kind === 'jammer'
          ? '#a855f7'
          : pk.kind === 'destroyer'
          ? '#f97316'
          : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 3);
      ctx.lineTo(sx + 3, sy);
      ctx.lineTo(sx, sy + 3);
      ctx.lineTo(sx - 3, sy);
      ctx.closePath();
      ctx.fill();
    }

    // 5. Server Terminals (and offscreen directional indicator for active level)
    let activeTerm: MinimapSnapshot['terminals'][number] | undefined;
    for (const t of minimap.terminals) {
      if (t.level === activeLevel) activeTerm = t;
      const sx = toScreenX(t.x);
      const sy = toScreenY(t.z);
      if (sx < -10 || sx > cssW + 10 || sy < -10 || sy > cssH + 10) continue;

      const isTarget = t.level === activeLevel;
      const size = isTarget ? 5.5 : 4;
      ctx.fillStyle = t.cleared
        ? '#10b981'
        : isTarget
        ? '#fbbf24'
        : '#38bdf8';
      ctx.fillRect(sx - size / 2, sy - size / 2, size, size);

      if (isTarget) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(sx - 4.5, sy - 4.5, 9, 9);
      }

      if (expanded || isTarget) {
        ctx.fillStyle = t.cleared ? '#6ee7b7' : isTarget ? '#fef08a' : '#bae6fd';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(t.level).padStart(2, '0'), sx + 6, sy);
      }
    }

    // Active terminal off-screen indicator
    if (activeTerm) {
      const tx = toScreenX(activeTerm.x);
      const ty = toScreenY(activeTerm.z);
      if (tx < 6 || tx > cssW - 6 || ty < 6 || ty > cssH - 6) {
        const clampedX = Math.max(10, Math.min(cssW - 10, tx));
        const clampedY = Math.max(9, Math.min(cssH - 9, ty));
        const angle = Math.atan2(ty - cy, tx - cx);
        ctx.save();
        ctx.translate(clampedX, clampedY);
        ctx.rotate(angle);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(-4, -3.5);
        ctx.lineTo(-4, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Sentinel Drones
    for (const d of minimap.drones) {
      const sx = toScreenX(d.x);
      const sy = toScreenY(d.z);
      if (sx < -8 || sx > cssW + 8 || sy < -8 || sy > cssH + 8) continue;
      ctx.fillStyle = d.stunned ? '#38bdf8' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(sx, sy, expanded ? 3.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Remote Squadmates
    for (const m of minimap.teammates) {
      const sx = toScreenX(m.x);
      const sy = toScreenY(m.z);
      if (sx < -8 || sx > cssW + 8 || sy < -8 || sy > cssH + 8) continue;
      const color = `#${m.colorHex.toString(16).padStart(6, '0')}`;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (expanded) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(m.name.slice(0, 8), sx, sy - 6);
      }
    }

    // 8. Local Camera FOV Cone
    const camAngle = Math.atan2(-Math.cos(minimap.camYaw), -Math.sin(minimap.camYaw));
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, expanded ? 28 : 19, camAngle - 0.42, camAngle + 0.42);
    ctx.closePath();
    ctx.fill();

    // 9. Local Player Heading Arrow
    const playerAngle = Math.atan2(
      Math.cos(minimap.playerYaw),
      Math.sin(minimap.playerYaw)
    );
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(playerAngle);
    ctx.fillStyle = '#10b981';
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(6.5, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [minimap, expanded, activeLevel]);

  return (
    <div
      className={`pointer-events-auto rounded-xl border border-emerald-600/60 bg-[#060b12]/92 shadow-xl overflow-hidden transition-all ${
        expanded
          ? 'w-[260px] sm:w-[340px]'
          : 'w-[162px] sm:w-[216px]'
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#04080e] px-2 py-1">
        <span className="font-mono text-[10px] font-bold tracking-wider text-emerald-400 truncate">
          PETA RADAR · B{String(activeLevel).padStart(2, '0')}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? 'Perkecil Peta' : 'Perbesar Peta'}
          aria-label={expanded ? 'Perkecil Peta' : 'Perbesar Peta'}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 px-1.5 py-0.5 font-mono text-[9px] text-slate-300 cursor-pointer shrink-0"
        >
          {expanded ? (
            <>
              <Minimize2 className="w-2.5 h-2.5 text-cyan-400" />
              <span className="hidden sm:inline">Kecil</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-2.5 h-2.5 text-emerald-400" />
              <span className="hidden sm:inline">Besar</span>
            </>
          )}
        </button>
      </div>

      <div
        onClick={() => setExpanded((v) => !v)}
        className={`relative w-full cursor-pointer ${
          expanded ? 'h-[120px] sm:h-[154px]' : 'h-[62px] sm:h-[78px]'
        }`}
        title="Ketuk peta untuk perbesar / perkecil"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
    </div>
  );
};
