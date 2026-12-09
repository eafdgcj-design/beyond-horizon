import { CHAPTERS } from '../game/chapters';
import { useAppValue } from '../game/state';

export function ChapterSelect(props: { onSelect: (id: number) => void; onBack: () => void }) {
  const unlocked = useAppValue((s) => s.progress.unlockedChapter);
  const completed = useAppValue((s) => s.progress.completed);

  return (
    <div className="flex h-full w-full flex-col bg-[#05080f]">
      <div className="safe-t flex items-center justify-between px-4 pb-2 pt-4">
        <h2 className="text-[18px] font-black text-white">اختيار الفصل</h2>
        <button
          type="button"
          onClick={props.onBack}
          className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-bold text-white/80"
        >
          رجوع
        </button>
      </div>
      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-8">
        {CHAPTERS.map((chapter) => {
          const locked = chapter.id > unlocked || !chapter.ready;
          const done = completed.includes(chapter.id);
          return (
            <button
              key={chapter.id}
              type="button"
              disabled={locked}
              onClick={() => props.onSelect(chapter.id)}
              className={
                'w-full rounded-2xl border p-3.5 text-right transition-transform active:scale-[0.99] ' +
                (locked
                  ? 'border-white/8 bg-white/[0.02] opacity-60'
                  : 'border-ice/35 bg-gradient-to-l from-ice/15 to-transparent')
              }
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-black text-white">{chapter.title}</span>
                <span className="shrink-0 rounded-full border border-white/15 bg-black/30 px-2 py-0.5 text-[9.5px] font-bold text-ice/80">
                  {chapter.gravity.toFixed(2)}G
                </span>
              </div>
              <div className="mt-1 text-[11px] text-white/55">{chapter.subtitle}</div>
              <div className="mt-1.5 text-[10.5px] leading-relaxed text-white/40">{chapter.brief}</div>
              <div className="mt-2 flex items-center gap-2 text-[9.5px] font-bold">
                {done && <span className="rounded bg-emerald-400/15 px-1.5 py-0.5 text-emerald-300">مكتمل</span>}
                {locked && <span className="rounded bg-white/10 px-1.5 py-0.5 text-white/60">قيد البناء</span>}
                {!locked && !done && <span className="rounded bg-ice/15 px-1.5 py-0.5 text-ice">متاح</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
