import { CHAPTERS } from '../game/chapters';
import { useAppValue } from '../game/state';

/** Build stamp injected by the build (see vite.config.ts) so a stale cache is obvious. */
export const buildVersion =
  (typeof document !== 'undefined' && document.querySelector('meta[name="bh-version"]')?.getAttribute('content')) ||
  'dev';

function Starfield() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,#123152_0%,#070c16_45%,#03050a_100%)]" />
      <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(255,180,72,0.22),transparent_65%)] blur-2xl" />
      <div className="absolute -left-16 bottom-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(120,200,255,0.16),transparent_65%)] blur-2xl" />
    </div>
  );
}

export function MainMenu(props: {
  onStart: () => void;
  onChapters: () => void;
  onJourney?: () => void;
  onSettings: () => void;
  onShop: () => void;
}) {
  const progress = useAppValue((s) => s.progress.completed);
  const hasProgress = progress.length > 0;
  const nextChapter = hasProgress ? 0 : 0;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-5 pb-8 pt-12">
      <Starfield />

      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="mb-2 text-[11px] font-bold tracking-[0.35em] text-ice/60">INTERSTELLAR</div>
        <h1 className="text-[42px] font-black leading-tight text-white drop-shadow-[0_0_24px_rgba(143,215,255,0.35)]">
          ما وراء الأفق
        </h1>
        <p className="mt-2 max-w-[300px] text-[12.5px] leading-relaxed text-white/60">
          رحلة نجاة عبر ثقب دودي: قُد المركبة، اهبط على عوالم غريبة، وحُلّ الألغاز داخل العالم نفسه.
        </p>
        <div className="mt-4 flex items-center gap-2 text-[10px] font-semibold text-ice/70">
          <span className="rounded-full border border-ice/30 bg-ice/10 px-2.5 py-1">
            {CHAPTERS.filter((c) => c.ready).length} من {CHAPTERS.length} فصول متاحة
          </span>
          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">عربي بالكامل</span>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-[340px] space-y-2.5">
        <button
          type="button"
          onClick={props.onJourney ?? props.onStart}
          className="w-full rounded-2xl border border-ice/50 bg-gradient-to-l from-ice/30 to-ice/10 py-3.5 text-[15px] font-black text-white shadow-[0_0_28px_rgba(143,215,255,0.22)] active:scale-[0.99]"
        >
          {props.onJourney ? 'ابدأ الرحلة' : hasProgress ? 'متابعة التدريب' : 'ابدأ التجربة'}
        </button>
        <button
          type="button"
          onClick={props.onChapters}
          className="w-full rounded-2xl border border-white/15 bg-white/5 py-3 text-[13.5px] font-bold text-white/90 active:scale-[0.99]"
        >
          اختيار الفصل
        </button>
        <button
          type="button"
          onClick={props.onShop}
          className="w-full rounded-2xl border border-amber-300/30 bg-amber-300/10 py-2.5 text-[13px] font-bold text-amber-100 active:scale-[0.99]"
        >
          متجر الترقيات
        </button>
        <button
          type="button"
          onClick={props.onSettings}
          className="w-full rounded-2xl border border-white/10 bg-white/[0.03] py-3 text-[13.5px] font-bold text-white/70 active:scale-[0.99]"
        >
          الإعدادات
        </button>
        <p className="pt-1 text-center text-[10px] leading-relaxed text-white/35">
          «ابدأ الرحلة» يفتح خريطة الفضاء بالمركبة الأم. الفصول الأربعة متاحة كتنقّل سريع من «اختيار الفصل». التقدّم والجودة والصوت محفوظين على جهازك.
          {hasProgress ? ` تقدّمك محفوظ (${nextChapter === 0 ? 'التدريب مكتمل' : 'جاهز'}).` : ''}
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[9.5px] font-bold text-white/45">
            نسخة {buildVersion}
          </span>
          <button
            type="button"
            onClick={() => {
              const url = window.location.pathname + '?v=' + Date.now();
              window.location.replace(url);
            }}
            className="rounded-full border border-ice/30 bg-ice/10 px-2.5 py-0.5 text-[9.5px] font-bold text-ice/80 active:scale-95"
          >
            تحديث اللعبة
          </button>
        </div>
      </div>
    </div>
  );
}
