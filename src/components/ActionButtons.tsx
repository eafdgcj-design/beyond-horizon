import { useState } from 'react';
import { input } from '../systems/input';
import { toggleLamp, useLamp } from '../game/feel';

function ActionButton(props: {
  label: string;
  sub?: string;
  active?: boolean;
  size?: number;
  onDown: () => void;
  onUp?: () => void;
}) {
  const { label, sub, active, size = 66, onDown, onUp } = props;
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        onDown();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        onUp?.();
      }}
      onPointerCancel={() => onUp?.()}
      onContextMenu={(e) => e.preventDefault()}
      className={
        'pointer-events-auto flex touch-none select-none flex-col items-center justify-center rounded-full border text-center font-extrabold leading-tight transition-transform active:scale-95 ' +
        (active ? 'border-ice/70 bg-ice/30 text-white' : 'border-white/25 bg-black/35 text-white/90')
      }
      style={{ width: size, height: size, backdropFilter: 'blur(6px)' }}
    >
      <span style={{ fontSize: size > 60 ? 12.5 : 11 }}>{label}</span>
      {sub ? <span className="mt-0.5 text-[8.5px] font-semibold text-white/60">{sub}</span> : null}
    </button>
  );
}

export function ActionButtons({ mode = 'ground' }: { mode?: 'ground' | 'flight' }) {
  const lamp = useLamp();
  const [sprint, setSprint] = useState(false);
  const [thrust, setThrust] = useState(false);
  const [braking, setBraking] = useState(false);

  if (mode === 'flight') {
    return (
      <div className="pointer-events-none flex flex-col items-end gap-2.5">
        <ActionButton
          label="تفاعل"
          sub="التحام"
          size={56}
          onDown={() => {
            input.interactQueued = true;
          }}
        />
        <div className="flex items-end gap-2.5">
          <ActionButton
            label="فرامل"
            sub="إبطاء"
            active={braking}
            size={62}
            onDown={() => {
              const next = !braking;
              setBraking(next);
              input.sprint = next;
            }}
          />
          <ActionButton
            label="دفعة"
            sub="محركات"
            active={thrust}
            size={78}
            onDown={() => {
              input.jumpHeld = true;
              setThrust(true);
            }}
            onUp={() => {
              input.jumpHeld = false;
              setThrust(false);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none flex flex-col items-end gap-2.5">
      <div className="flex items-center gap-2.5">
        <ActionButton label="كشاف" sub="L" size={56} active={lamp} onDown={() => toggleLamp()} />
        <ActionButton
          label="مسح"
          sub="F"
          size={56}
          onDown={() => {
            input.scanQueued = true;
          }}
        />
        <ActionButton
          label="تفاعل"
          sub="E"
          size={56}
          onDown={() => {
            input.interactQueued = true;
          }}
        />
      </div>
      <div className="flex items-end gap-2.5">
        <ActionButton
          label="جري"
          active={sprint}
          onDown={() => {
            const next = !sprint;
            setSprint(next);
            input.sprint = next;
          }}
        />
        <ActionButton
          label="قفز"
          sub="مطوّل = نفاث"
          active={thrust}
          size={78}
          onDown={() => {
            input.jumpHeld = true;
            setThrust(true);
          }}
          onUp={() => {
            input.jumpHeld = false;
            setThrust(false);
          }}
        />
      </div>
    </div>
  );
}
