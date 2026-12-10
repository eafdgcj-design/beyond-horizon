import { useEffect, useRef, useState } from 'react';
import { useHud } from '../game/state';
import { audio } from '../systems/audio';

/**
 * What low oxygen feels like: frost creeping in from the edges of the visor
 * and a pulse that speeds up as the tank empties. Pure CSS + one audio call
 * per beat, so it costs nothing on a phone.
 */
export function VitalsOverlay() {
  const hud = useHud();
  const maxO2 = 100;
  const pct = Math.max(0, Math.min(100, (hud.oxygen / maxO2) * 100));
  const level = pct >= 30 ? 0 : Math.min(1, (30 - pct) / 22); // 0 → safe, 1 → empty
  const [beat, setBeat] = useState(0);
  const breathRef = useRef(0);

  useEffect(() => {
    if (level <= 0.02) return;
    const period = 1400 - level * 620;
    const id = window.setInterval(() => {
      breathRef.current += 1;
      audio.breath(level);
      if (breathRef.current % 2 === 0) audio.heartbeat(level);
      setBeat((b) => b + 1);
    }, period);
    return () => window.clearInterval(id);
  }, [level]);

  if (level <= 0.01) return null;
  const pulse = 0.55 + 0.45 * Math.sin(beat * 1.2);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          opacity: 0.35 + level * 0.45,
          background:
            'radial-gradient(ellipse at center, rgba(200,240,255,0) 42%, rgba(190,235,255,0.30) 72%, rgba(225,248,255,0.62) 100%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          opacity: (0.18 + level * 0.5) * pulse,
          boxShadow: 'inset 0 0 90px 34px rgba(180,232,255,0.55), inset 0 0 22px 8px rgba(255,255,255,0.35)',
        }}
      />
    </div>
  );
}
