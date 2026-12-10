import { useEffect, useRef } from 'react';
import { radioNext, useRadio } from '../game/radio';
import { audio } from '../systems/audio';

/**
 * Bottom-of-screen radio captions with a burst of static per line.
 */
export function RadioSubtitles() {
  const line = useRadio();
  const timer = useRef(0);

  useEffect(() => {
    if (!line) return;
    audio.static(0.4);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => radioNext(), line.ms ?? 4200);
    return () => window.clearTimeout(timer.current);
  }, [line]);

  if (!line) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 z-30 flex justify-center" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}>
      <div className="mx-3 max-w-[430px] rounded-lg border border-ice/40 bg-black/75 px-3 py-1.5 text-center" dir="rtl">
        <div className="mb-0.5 flex items-center justify-center gap-1.5 text-[9px] font-bold tracking-wide text-ice/80">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-ice" />
          {line.tag ?? 'راديو'}
        </div>
        <div className="text-[12px] font-bold leading-snug text-white/95">{line.text}</div>
      </div>
    </div>
  );
}
