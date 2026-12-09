export function CompletionCard({ onContinue, onMenu }: { onContinue: () => void; onMenu: () => void }) {
  return (
    <div className="absolute inset-0 z-[45] flex items-center justify-center bg-black/60 p-5 backdrop-blur-sm">
      <div className="fade-up w-full max-w-[330px] rounded-3xl border border-ice/30 bg-[#070d18]/96 p-5 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-ice/40 bg-ice/15 text-2xl">
          ✦
        </div>
        <h2 className="text-[18px] font-black text-white">أكملت التدريب</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-white/60">
          الحركة والكاميرا والجويستيك والدفع النفاث كلها تعمل. الخطوة التالية: الفصل الأول (المدار والثقب الدودي)
          وهو قيد البناء الآن.
        </p>
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={onContinue}
            className="w-full rounded-xl border border-white/15 bg-white/5 py-2.5 text-[13px] font-bold text-white/85"
          >
            أكمل الاستكشاف
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="w-full rounded-xl border border-ice/40 bg-ice/15 py-2.5 text-[13px] font-black text-white"
          >
            القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}
