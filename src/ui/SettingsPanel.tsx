import { audio } from '../systems/audio';
import { updateSettings, useAppValue, type Quality } from '../game/state';

const QUALITY_LABELS: { id: Quality; label: string; note: string }[] = [
  { id: 'high', label: 'عالية', note: 'ظلال 2048 · جزيئات كاملة · توهج' },
  { id: 'medium', label: 'متوسطة', note: 'ظلال 1024 · توازن بين الشكل والأداء' },
  { id: 'low', label: 'منخفضة', note: 'أخف إعداد للأجهزة الضعيفة' },
];

export function SettingsPanel({ onBack }: { onBack: () => void }) {
  const settings = useAppValue((s) => s.settings);

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#05080f]/97 backdrop-blur-md">
      <div className="safe-t flex items-center justify-between px-4 pb-2 pt-4">
        <h2 className="text-[18px] font-black text-white">الإعدادات</h2>
        <button
          type="button"
          onClick={onBack}
          className="rounded-xl border border-ice/40 bg-ice/15 px-3 py-1.5 text-[12px] font-bold text-white"
        >
          تم
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-4 pb-10">
        <section>
          <h3 className="mb-2 text-[12px] font-bold text-ice/80">جودة الرسوميات</h3>
          <div className="space-y-2">
            {QUALITY_LABELS.map((q) => {
              const active = settings.quality === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => updateSettings({ quality: q.id })}
                  className={
                    'w-full rounded-xl border px-3 py-2.5 text-right ' +
                    (active ? 'border-ice/60 bg-ice/15' : 'border-white/10 bg-white/[0.03]')
                  }
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-black text-white">{q.label}</span>
                    {active && <span className="text-[10px] font-bold text-ice">مختارة</span>}
                  </div>
                  <div className="mt-0.5 text-[10px] text-white/45">{q.note}</div>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-[12px] font-bold text-ice/80">الصوت</h3>
          <button
            type="button"
            onClick={() => {
              const next = !settings.muted;
              updateSettings({ muted: next });
              audio.setMuted(next);
              if (!next) audio.init();
            }}
            className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3"
          >
            <span className="text-[13px] font-bold text-white">كتم الصوت</span>
            <span
              className={
                'flex h-6 w-11 items-center rounded-full px-0.5 transition-colors ' +
                (settings.muted ? 'bg-white/15' : 'bg-ice/60')
              }
            >
              <span
                className={
                  'h-5 w-5 rounded-full bg-white transition-transform ' +
                  (settings.muted ? 'translate-x-0' : '-translate-x-5')
                }
              />
            </span>
          </button>
        </section>

        <section>
          <h3 className="mb-2 flex items-center justify-between text-[12px] font-bold text-ice/80">
            <span>حساسية النظر</span>
            <span className="tabular-nums text-white/60">{settings.lookSensitivity.toFixed(1)}×</span>
          </h3>
          <input
            type="range"
            min={0.4}
            max={2.2}
            step={0.1}
            value={settings.lookSensitivity}
            onChange={(e) => updateSettings({ lookSensitivity: Number(e.target.value) })}
            className="w-full"
          />
        </section>

        <p className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-[10.5px] leading-relaxed text-white/45">
          التقدّم والفصول المفتوحة والإعدادات تُحفظ تلقائيًا على هذا الجهاز.
          <br />
          إعداد الجودة «منخفضة» يوقف التوهج ويقلّل الظلال والجزيئات لتحسين الإطارات على الأجهزة المتوسطة.
        </p>
        <div className="text-center text-[9.5px] text-white/25">النسخة 1.0 · ما وراء الأفق</div>
      </div>
    </div>
  );
}
