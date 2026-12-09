import { useEffect, useRef, useState } from 'react';
import { useHud } from '../game/state';
import { useToasts } from '../game/toast';

function barColor(value: number) {
  if (value > 55) return 'linear-gradient(90deg,#37e0a2,#8ff0d0)';
  if (value > 25) return 'linear-gradient(90deg,#ffc24a,#ffd98a)';
  return 'linear-gradient(90deg,#ff5f5f,#ff9a9a)';
}

function Vital({ label, value, unit = '%', color }: { label: string; value: number; unit?: string; color?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <span className="w-12 text-[10px] font-semibold text-ice/80">{label}</span>
      <div className="h-[6px] flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="vital-bar h-full rounded-full" style={{ width: pct + '%', background: color ?? barColor(pct) }} />
      </div>
      <span className="w-8 text-left text-[10px] font-bold tabular-nums text-white/85">
        {Math.round(value)}
        {unit}
      </span>
    </div>
  );
}

export function Hud({ onPause }: { onPause: () => void }) {
  const hud = useHud();
  const toasts = useToasts();
  const [showObjective, setShowObjective] = useState(true);
  const lastObjective = useRef('');
  const timer = useRef<number | null>(null);

  const flashObjective = () => {
    setShowObjective(true);
    if (timer.current) window.clearTimeout(timer.current);
    if (hud.sticky) return;
    timer.current = window.setTimeout(() => setShowObjective(false), 5200);
  };

  useEffect(() => {
    if (hud.objective && hud.objective !== lastObjective.current) {
      lastObjective.current = hud.objective;
      flashObjective();
    }
    return undefined;
  }, [hud.objective]);

  useEffect(() => {
    if (hud.hint && hud.objective) {
      flashObjective();
    }
    return undefined;
  }, [hud.hint]);

  useEffect(() => {
    if (hud.sticky) setShowObjective(true);
  }, [hud.sticky]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      {/* vitals */}
      <div className="safe-t absolute right-2 top-0 w-[44%] max-w-[240px]">
        <div className="glass mt-2 rounded-2xl px-2.5 py-2">
          <div className="flex flex-col gap-1">
            <Vital label="الصحة" value={hud.health} />
            <Vital
              label="الأكسجين"
              value={hud.oxygen}
              color={
                hud.o2Refill
                  ? 'linear-gradient(90deg,#37e0a2,#c9ffe6)'
                  : 'linear-gradient(90deg,#4fb3ff,#9ad9ff)'
              }
            />
            <Vital label="الوقود" value={hud.fuel} color="linear-gradient(90deg,#ff9a3c,#ffd08a)" />
          </div>
          {hud.o2Refill && (
            <div className="pulse-soft mt-1 rounded-lg bg-emerald-400/20 px-2 py-0.5 text-center text-[9px] font-bold text-emerald-200">
              ترميل الأكسجين
            </div>
          )}
        </div>
      </div>

      {/* gravity + pause */}
      <div className="safe-t absolute left-2 top-0 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onPause}
          className="glass pointer-events-auto mt-2 flex h-9 w-9 items-center justify-center rounded-xl text-[10px] text-white/90 active:scale-95"
          aria-label="إيقاف مؤقت"
        >
          ❚❚
        </button>
        <div className="glass mt-2 rounded-xl px-2 py-1 text-center">
          <div className="text-[8px] font-semibold leading-none text-ice/70">الجاذبية</div>
          <div className="text-[12px] font-black leading-tight tabular-nums text-white">{hud.gravity.toFixed(2)}G</div>
        </div>
        {hud.jet && (
          <div className="pulse-soft mt-2 rounded-lg bg-ice/20 px-2 py-1 text-[9px] font-bold text-ice">دفع نفاث</div>
        )}
      </div>

      {/* objective strip: one compact line at the very top, auto-hides */}
      <div className="objective-strip pointer-events-none absolute inset-x-0 flex justify-center px-2">
        <button
          type="button"
          onClick={flashObjective}
          className={
            'pointer-events-auto mt-1 rounded-full border border-ice/25 bg-black/55 px-3 py-1 text-center backdrop-blur transition-opacity duration-300 ' +
            (hud.sticky ? 'max-w-[78%] border-ice/45 ' : 'max-w-[64%] ') +
            ((showObjective || hud.sticky) && hud.objective ? 'opacity-100' : 'pointer-events-none opacity-0')
          }
        >
          <span className={'block truncate font-bold leading-tight text-white ' + (hud.sticky ? 'text-[11.5px]' : 'text-[10.5px]')}>{hud.objective}</span>
          {hud.hint ? (
            <span className={'block truncate leading-tight text-ice/70 ' + (hud.sticky ? 'text-[9.5px]' : 'text-[8.5px]')}>{hud.hint}</span>
          ) : null}
        </button>
      </div>

      {/* reward / damage feedback numbers */}
      <div className="absolute left-1/2 top-[42%] flex -translate-x-1/2 flex-col items-center gap-1">
        {toasts.map((t) => (
          <span
            key={t.id}
            className={
              'fade-up rounded-full px-2.5 py-0.5 text-[13px] font-black ' +
              (t.tone === 'danger' ? 'bg-red-500/25 text-red-200' : 'bg-amber-300/20 text-amber-200')
            }
          >
            {t.text}
          </span>
        ))}
      </div>

      {/* interaction prompt: above the action buttons, never over the player */}
      {hud.prompt && (
        <div className="absolute bottom-[104px] left-1/2 -translate-x-1/2">
          <div className="fade-up rounded-full border border-ice/40 bg-ice/20 px-3 py-1 text-[11px] font-bold text-ice backdrop-blur">
            {hud.prompt}
          </div>
        </div>
      )}
    </div>
  );
}
