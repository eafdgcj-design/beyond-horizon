import { useEffect, useRef } from 'react';
import { radar } from '../game/radar';

const SIZE = 132;
const RANGE = 170;

const COLORS: Record<string, string> = {
  landmark: '#8fd7ff',
  loot: '#ffd08a',
  log: '#c9a2ff',
  objective: '#6dffb0',
  ship: '#ffffff',
  rover: '#ffb45c',
};

/**
 * PUBG-style radar: player arrow in the middle, landmarks and loot around it,
 * a pulsing marker for the current objective and a red pulse for hazards.
 */
export function Minimap() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const raf = useRef(0);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    let last = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const px = SIZE * dpr;
    canvas.current!.width = px;
    canvas.current!.height = px;

    const draw = (t: number) => {
      raf.current = requestAnimationFrame(draw);
      if (t - last < 70) return; // ~14 fps is plenty for a radar
      last = t;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      const c = SIZE / 2;
      const r = c - 3;

      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(3,8,14,0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(143,215,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.clip();

      // range rings
      ctx.strokeStyle = 'rgba(143,215,255,0.14)';
      ctx.lineWidth = 1;
      for (const f of [0.33, 0.66]) {
        ctx.beginPath();
        ctx.arc(c, c, r * f, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(c, c - r);
      ctx.lineTo(c, c + r);
      ctx.moveTo(c - r, c);
      ctx.lineTo(c + r, c);
      ctx.stroke();

      const yaw = radar.yaw;
      const cos = Math.cos(-yaw);
      const sin = Math.sin(-yaw);
      const scale = r / RANGE;

      const place = (x: number, z: number) => {
        const dx = x - radar.playerX;
        const dz = z - radar.playerZ;
        // rotate so the player's facing is always up on the radar
        const rx = dx * cos - dz * sin;
        const rz = dx * sin + dz * cos;
        return { sx: c + rx * scale, sy: c - rz * scale, dist: Math.hypot(dx, dz) };
      };

      for (const b of radar.blips) {
        if (b.taken) continue;
        const p = place(b.x, b.z);
        if (p.dist > RANGE) continue;
        const color = COLORS[b.kind] ?? '#8fd7ff';
        ctx.beginPath();
        if (b.kind === 'objective') {
          const pulse = 2.5 + Math.sin(t / 220) * 1.6;
          ctx.fillStyle = color;
          ctx.arc(p.sx, p.sy, pulse + 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, pulse + 5, 0, Math.PI * 2);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (b.kind === 'landmark' || b.kind === 'ship') {
          ctx.fillStyle = color;
          ctx.fillRect(p.sx - 2.2, p.sy - 2.2, 4.4, 4.4);
        } else {
          ctx.fillStyle = color;
          ctx.arc(p.sx, p.sy, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (radar.hazard?.active) {
        const p = place(radar.hazard.x, radar.hazard.z);
        const pulse = 5 + Math.sin(t / 160) * 3;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,90,90,0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // player arrow
      ctx.beginPath();
      ctx.moveTo(c, c - 6);
      ctx.lineTo(c - 4.6, c + 5);
      ctx.lineTo(c, c + 2.4);
      ctx.lineTo(c + 4.6, c + 5);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      // north marker
      ctx.fillStyle = 'rgba(143,215,255,0.85)';
      ctx.font = 'bold 9px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('N', c, 11);
    };
    raf.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  return (
    <div className="minimap pointer-events-none absolute z-30">
      <canvas ref={canvas} style={{ width: SIZE, height: SIZE }} className="drop-shadow-[0_0_12px_rgba(0,0,0,0.6)]" />
    </div>
  );
}
