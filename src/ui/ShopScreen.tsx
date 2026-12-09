import { UPGRADE_INFO, buyUpgrade, upgradeCost, useProgression, MAX_LEVEL } from '../game/progression';
import { audio } from '../systems/audio';

export function ShopScreen({ onBack }: { onBack: () => void }) {
  const { credits, upgrades } = useProgression();

  return (
    <div className="flex h-full w-full flex-col bg-[#05080f]">
      <div className="safe-t flex items-center justify-between px-4 pb-2 pt-4">
        <div>
          <h2 className="text-[18px] font-black text-white">متجر المركبة والبدلة</h2>
          <p className="mt-0.5 text-[11px] text-white/50">اجمع العملات من الحلقات والعقد واستخدمها هنا. الترقيات محفوظة على جهازك.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-amber-300/40 bg-amber-300/10 px-2.5 py-1 text-[11px] font-black text-amber-200">
            {credits} عملة
          </span>
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-bold text-white/80"
          >
            رجوع
          </button>
        </div>
      </div>
      <div className="flex-1 space-y-2.5 overflow-y-auto px-4 pb-8">
        {UPGRADE_INFO.map((info) => {
          const level = upgrades[info.id];
          const maxed = level >= MAX_LEVEL;
          const cost = upgradeCost(info.id);
          const affordable = !maxed && credits >= cost;
          return (
            <div key={info.id} className="rounded-2xl border border-white/12 bg-white/[0.03] p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-black text-white">{info.title}</div>
                  <div className="mt-0.5 text-[11px] text-white/50">{info.desc}</div>
                </div>
                <button
                  type="button"
                  disabled={!affordable}
                  onClick={() => {
                    if (buyUpgrade(info.id)) {
                      audio.lock();
                    }
                  }}
                  className={
                    'shrink-0 rounded-xl px-3 py-2 text-[11.5px] font-black ' +
                    (maxed
                      ? 'border border-white/10 bg-white/5 text-white/40'
                      : affordable
                        ? 'border border-ice/50 bg-ice/25 text-white active:scale-95'
                        : 'border border-white/10 bg-white/5 text-white/35')
                  }
                >
                  {maxed ? 'أقصى مستوى' : `${cost} عملة`}
                </button>
              </div>
              <div className="mt-2 flex gap-1">
                {Array.from({ length: MAX_LEVEL }).map((_, i) => (
                  <span
                    key={i}
                    className={'h-1.5 flex-1 rounded-full ' + (i < level ? 'bg-ice/70' : 'bg-white/10')}
                  />
                ))}
              </div>
            </div>
          );
        })}
        <p className="pt-2 text-center text-[10px] leading-relaxed text-white/35">
          كل مستوى سرعة +7%، وقود +20، أكسجين +22، وتدريع يقلل الضرر 12%.
        </p>
      </div>
    </div>
  );
}
