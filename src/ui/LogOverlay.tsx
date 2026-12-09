import { closeLog, useLogs } from '../game/logs';

/** Arabic radio-log overlay: a short atmospheric entry from the previous crew. */
export function LogOverlay() {
  const { open } = useLogs();
  if (!open) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center px-3">
      <div className="pointer-events-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-ice/35 bg-[#050a12]/95 shadow-[0_0_40px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between border-b border-white/10 bg-ice/10 px-3 py-2">
          <span className="text-[12px] font-black text-ice">سجلات البعثة</span>
          <button
            type="button"
            onClick={closeLog}
            className="rounded-lg border border-white/20 bg-white/5 px-2 py-0.5 text-[11px] font-bold text-white/80"
          >
            إغلاق
          </button>
        </div>
        <div className="px-3 py-2.5">
          <div className="text-[12.5px] font-black text-white">{open.title}</div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-white/75">{open.body}</p>
          <p className="mt-2 text-[9.5px] font-semibold text-ice/50">تسجيل صوتي محفوظ من الطاقم السابق</p>
        </div>
      </div>
    </div>
  );
}
