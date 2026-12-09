import { useHud } from '../game/state';

function barColor(value: number) {
  if (value > 55) return 'linear-gradient(90deg,#37e0a2,#8ff0d0)';
  if (value > 25) return 'linear-gradient(90deg,#ffc24a,#ffd98a)';
  return 'linear-gradient(90deg,#ff5f5f,#ff9a9a)';
}

function Vital({ label, value, unit = '%', color }: { label: string; value: number; unit?: string; color?: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2">
      <span className="w-14 text-[11px] font-semibold text-ice/80">{label}</span>
      <div className="h-[7px] flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="vital-bar h-full rounded-full" style={{ width: pct + '%', background: color ?? barColor(pct) }} />
      </div>
      <span className="w-9 text-left text-[11px] font-bold tabular-nums text-white/85">
        {Math.round(value)}
        {unit}
      </span>
    </div>
  );
}

export function Hud({ onPause }: { onPause: () => void }) {
  const hud = useHud();

  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      <div className="safe-t absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3">
        <div className="glass w-[52%] max-w-[300px] rounded-2xl px-3 py-2.5">
          <div className="flex flex-col gap-1.5">
            <Vital label="الصحة" value={hud.health} />
            <Vital label="الأكسجين" value={hud.oxygen} color="linear-gradient(90deg,#4fb3ff,#9ad9ff)" />
            <Vital label="الوقود" value={hud.fuel} color="linear-gradient(90deg,#ff9a3c,#ffd08a)" />
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <div className="glass rounded-xl px-2.5 py-1.5 text-center">
              <div className="text-[9px] font-semibold text-ice/70">الجاذبية</div>
              <div className="text-[13px] font-black leading-tight tabular-nums text-white">{hud.gravity.toFixed(2)}G</div>
            </div>
            <button
              type="button"
              onClick={onPause}
              className="glass pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl text-[11px] text-white/90 active:scale-95"
              aria-label="إيقاف مؤقت"
            >
              ❚❚
            </button>
          </div>
          {hud.jet && (
            <div className="pulse-soft rounded-lg bg-ice/20 px-2 py-1 text-[10px] font-bold text-ice">دفع نفاث</div>
          )}
        </div>
      </div>

      <div className="absolute inset-x-0 top-[104px] flex justify-center px-4">
        <div className="glass max-w-[420px] rounded-2xl px-3.5 py-2 text-center">
          <div className="text-[13px] font-bold leading-snug text-white">{hud.objective}</div>
          {hud.hint ? <div className="mt-0.5 text-[10.5px] text-ice/70">{hud.hint}</div> : null}
        </div>
      </div>

      {hud.prompt && (
        <div className="absolute inset-x-0 bottom-[190px] flex justify-center px-4">
          <div className="fade-up rounded-full border border-ice/40 bg-ice/15 px-4 py-1.5 text-[12px] font-bold text-ice backdrop-blur">
            {hud.prompt}
          </div>
        </div>
      )}
    </div>
  );
}
