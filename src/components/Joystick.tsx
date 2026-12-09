import { useCallback, useRef, useState } from 'react';
import { input } from '../systems/input';

const RADIUS = 52;
const SIZE = 132;

/**
 * Floating touch stick: the whole bottom-left zone accepts the thumb, and the
 * stick appears wherever the touch lands. Fixed-position sticks are missed
 * constantly on phones because the thumb rarely lands on the visible circle.
 */
export function Joystick() {
  const zoneRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const [base, setBase] = useState<{ x: number; y: number } | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const update = useCallback((clientX: number, clientY: number) => {
    const dx = clientX - origin.current.x;
    const dy = clientY - origin.current.y;
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(len, RADIUS);
    const nx = len > 0 ? (dx / len) * clamped : 0;
    const ny = len > 0 ? (dy / len) * clamped : 0;
    setKnob({ x: nx, y: ny });
    const dead = 0.12;
    const mx = nx / RADIUS;
    const my = -ny / RADIUS;
    input.moveX = Math.abs(mx) < dead ? 0 : mx;
    input.moveY = Math.abs(my) < dead ? 0 : my;
  }, []);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== null) return;
    pointerId.current = e.pointerId;
    const rect = zoneRef.current?.getBoundingClientRect();
    origin.current = { x: e.clientX, y: e.clientY };
    if (rect) setBase({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    input.stickActive = true;
    input.moveX = 0;
    input.moveY = 0;
    setKnob({ x: 0, y: 0 });
    setActive(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    e.stopPropagation();
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return;
    update(e.clientX, e.clientY);
    e.stopPropagation();
  };

  const release = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return;
    pointerId.current = null;
    input.moveX = 0;
    input.moveY = 0;
    input.stickActive = false;
    setKnob({ x: 0, y: 0 });
    setActive(false);
    e.stopPropagation();
  };

  return (
    <div
      ref={zoneRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={release}
      onPointerCancel={release}
      className="pointer-events-auto absolute bottom-0 left-0 h-[64%] w-[46%] touch-none select-none"
    >
      <div
        className={
          'absolute rounded-full border border-white/25 bg-black/30 backdrop-blur-sm transition-opacity duration-150 ' +
          (base ? '' : 'bottom-4 left-4')
        }
        style={{
          width: SIZE,
          height: SIZE,
          opacity: active ? 1 : 0.62,
          boxShadow: 'inset 0 0 24px rgba(143,215,255,0.18)',
          ...(base ? { left: base.x, top: base.y, transform: 'translate(-50%, -50%)' } : {}),
        }}
      >
        <div className="absolute inset-3 rounded-full border border-white/10" />
        <div
          className="absolute left-1/2 top-1/2 h-[58px] w-[58px] rounded-full border border-white/40"
          style={{
            transform: 'translate(calc(-50% + ' + knob.x + 'px), calc(-50% + ' + knob.y + 'px))',
            background: active
              ? 'radial-gradient(circle at 35% 30%, rgba(200,240,255,0.95), rgba(90,170,220,0.75))'
              : 'radial-gradient(circle at 35% 30%, rgba(230,245,255,0.8), rgba(120,160,190,0.5))',
            transition: active ? 'none' : 'transform 0.12s ease-out',
          }}
        />
      </div>
    </div>
  );
}
