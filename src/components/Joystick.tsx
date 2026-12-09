import { useCallback, useRef, useState } from 'react';
import { input } from '../systems/input';

const RADIUS = 52;

export function Joystick() {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerId = useRef<number | null>(null);
  const center = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const update = useCallback((clientX: number, clientY: number) => {
    const dx = clientX - center.current.x;
    const dy = clientY - center.current.y;
    const len = Math.hypot(dx, dy);
    const clamped = Math.min(len, RADIUS);
    const nx = len > 0 ? (dx / len) * clamped : 0;
    const ny = len > 0 ? (dy / len) * clamped : 0;
    setKnob({ x: nx, y: ny });
    const dead = 0.14;
    const mx = nx / RADIUS;
    const my = -ny / RADIUS;
    input.moveX = Math.abs(mx) < dead ? 0 : mx;
    input.moveY = Math.abs(my) < dead ? 0 : my;
  }, []);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;
    center.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    pointerId.current = e.pointerId;
    input.stickActive = true;
    setActive(true);
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    update(e.clientX, e.clientY);
    e.stopPropagation();
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== e.pointerId) return;
    update(e.clientX, e.clientY);
    e.stopPropagation();
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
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
      ref={baseRef}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="pointer-events-auto relative h-[132px] w-[132px] touch-none rounded-full border border-white/25 bg-black/30 backdrop-blur-sm"
      style={{ boxShadow: 'inset 0 0 24px rgba(143,215,255,0.18)' }}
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
  );
}
