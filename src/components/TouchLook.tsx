import { useEffect, useRef } from 'react';
import { input } from '../systems/input';

/** Full-screen look layer: drag anywhere except on the controls to orbit the camera. */
export function TouchLook() {
  const active = useRef<number | null>(null);
  const last = useRef({ x: 0, y: 0 });
  const moved = useRef(0);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement) {
        input.lookDX += e.movementX;
        input.lookDY += e.movementY;
      }
    };
    document.addEventListener('mousemove', onMouseMove);
    return () => document.removeEventListener('mousemove', onMouseMove);
  }, []);

  return (
    <div
      className="absolute inset-0 z-10 touch-none"
      onPointerDown={(e) => {
        if (active.current !== null) return;
        active.current = e.pointerId;
        last.current = { x: e.clientX, y: e.clientY };
        moved.current = 0;
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (active.current !== e.pointerId) return;
        const dx = e.clientX - last.current.x;
        const dy = e.clientY - last.current.y;
        last.current = { x: e.clientX, y: e.clientY };
        moved.current += Math.abs(dx) + Math.abs(dy);
        input.lookDX += dx;
        input.lookDY += dy;
      }}
      onPointerUp={(e) => {
        if (active.current !== e.pointerId) return;
        active.current = null;
        if (moved.current < 6 && window.matchMedia('(pointer: fine)').matches) {
          const el = document.querySelector('canvas');
          if (el && !document.pointerLockElement) void (el as HTMLCanvasElement).requestPointerLock?.();
        }
      }}
      onPointerCancel={() => {
        active.current = null;
      }}
    />
  );
}
