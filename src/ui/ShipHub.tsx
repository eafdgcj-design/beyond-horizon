import { useProgression, addCredits } from '../game/progression';
import { REFUEL_COST, REPAIR_COST, landingFuelCost, refuelShip, repairShip, useShip } from '../game/ship';
import { pushToast } from '../game/toast';
import { audio } from '../systems/audio';
import { DESTINATIONS } from '../scenes/OrbitScene';
import { SURFACE_WORLDS } from '../scenes/SurfaceScene';

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full transition-[width]" style={{ width: value + '%', background: color }} />
    </div>
  );
}

/** Mothership hub: status, repair, refuel, and the planning numbers for each world. */
export function ShipHub({ onClose, onShop }: { onClose: () => void; onShop: () => void }) {
  const ship = useShip();
  const { credits } = useProgression();

  return (
    <div className="absolute inset-0 z-50 flex items-stretch justify-center bg-black/70 p-2 backdrop-blur-sm">
      <div className="flex w-full max-w-[560px] flex-col overflow-hidden rounded-2xl border border-ice/25 bg-[#070c14]/95">
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
          <div className="text-[13px] font-black text-white">المركبة الأم · إنديورانس</div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/20 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white/80"
          >
            إغلاق
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-2.5">
          <div className="grid grid-cols-3 gap-2 text-[10.5px] font-bold">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2">
              <div className="mb-1 flex justify-between text-white/70">
                <span>الهيكل</span>
                <span className="text-white">{Math.round(ship.hull)}%</span>
              </div>
              <Bar value={ship.hull} color="#7fd8ff" />
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2">
              <div className="mb-1 flex justify-between text-white/70">
                <span>الوقود</span>
                <span className="text-white">{Math.round(ship.fuel)}%</span>
              </div>
              <Bar value={ship.fuel} color="#ffcf6a" />
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2">
              <div className="mb-1 flex justify-between text-white/70">
                <span>الطاقم</span>
                <span className="text-white">{ship.crew}</span>
              </div>
              <Bar value={(ship.crew / 3) * 100} color="#8affc0" />
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (credits < REPAIR_COST) {
                  pushToast('محتاج ' + REPAIR_COST + ' عملة', 'danger');
                  return;
                }
                if (!repairShip()) {
                  pushToast('الهيكل سليم');
                  return;
                }
                addCredits(-REPAIR_COST);
                audio.chime();
                pushToast('تم إصلاح الهيكل', 'reward');
              }}
              className="rounded-xl border border-ice/40 bg-ice/15 py-2 text-[12px] font-black text-white active:scale-[0.99]"
            >
              إصلاح الهيكل · {REPAIR_COST}
            </button>
            <button
              type="button"
              onClick={() => {
                if (credits < REFUEL_COST) {
                  pushToast('محتاج ' + REFUEL_COST + ' عملة', 'danger');
                  return;
                }
                if (!refuelShip()) {
                  pushToast('الخزان ممتلئ');
                  return;
                }
                addCredits(-REFUEL_COST);
                audio.chime();
                pushToast('تم شحن الوقود', 'reward');
              }}
              className="rounded-xl border border-amber-300/40 bg-amber-300/15 py-2 text-[12px] font-black text-white active:scale-[0.99]"
            >
              شحن وقود · {REFUEL_COST}
            </button>
          </div>

          <button
            type="button"
            onClick={onShop}
            className="mt-2 w-full rounded-xl border border-emerald-300/40 bg-emerald-300/15 py-2 text-[12px] font-black text-white active:scale-[0.99]"
          >
            متجر الترقيات · عندك {credits} عملة
          </button>

          <div className="mt-3 text-[11px] font-black text-white/70">الوجهات · قبل ما تنزل احسب الأكسجين والوقود</div>
          <div className="mt-1.5 space-y-1.5">
            {DESTINATIONS.map((d) => {
              const w = SURFACE_WORLDS[d.id];
              const dist = Math.hypot(d.position[0], d.position[1], d.position[2]);
              const cost = landingFuelCost(dist);
              const short = ship.fuel < cost;
              return (
                <div key={d.id} className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2">
                  <div className="flex items-center justify-between text-[11.5px] font-bold text-white">
                    <span>{d.name}</span>
                    <span className={short ? 'text-red-300' : 'text-ice'}>وقود الهبوط {cost}</span>
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-white/50">
                    جاذبية {w.gravity.toFixed(2)}G · {w.vacuum ? 'بدون هواء — الأكسجين بينفد' : 'هواء قابل للتنفس'} · {d.subtitle}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-3 text-[10px] leading-relaxed text-white/40">
            كل هبوط بياخد وقود من المركبة الأم. ارجع بالخردة وقطع الغيار، وبعدها اشحن وصلّح من هنا.
          </p>
        </div>
      </div>
    </div>
  );
}
