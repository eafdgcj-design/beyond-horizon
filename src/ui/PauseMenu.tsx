export function PauseMenu(props: { onResume: () => void; onSettings: () => void; onQuit: () => void }) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[3px]">
      <div className="fade-up w-[86%] max-w-[320px] rounded-3xl border border-white/12 bg-[#070d18]/95 p-5">
        <h2 className="mb-4 text-center text-[17px] font-black text-white">إيقاف مؤقت</h2>
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={props.onResume}
            className="w-full rounded-xl border border-ice/50 bg-ice/20 py-3 text-[14px] font-black text-white"
          >
            استئناف
          </button>
          <button
            type="button"
            onClick={props.onSettings}
            className="w-full rounded-xl border border-white/12 bg-white/5 py-2.5 text-[13px] font-bold text-white/85"
          >
            الإعدادات
          </button>
          <button
            type="button"
            onClick={props.onQuit}
            className="w-full rounded-xl border border-white/10 bg-white/[0.02] py-2.5 text-[13px] font-bold text-white/60"
          >
            الخروج للقائمة
          </button>
        </div>
      </div>
    </div>
  );
}
