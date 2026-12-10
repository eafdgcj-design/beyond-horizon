export interface InputState {
  moveX: number;
  moveY: number;
  lookDX: number;
  lookDY: number;
  sprint: boolean;
  jumpHeld: boolean;
  interactQueued: boolean;
  scanQueued: boolean;
  lampQueued: boolean;
  stickActive: boolean;
  keyX: number;
  keyY: number;
}

export const input: InputState = {
  moveX: 0,
  moveY: 0,
  lookDX: 0,
  lookDY: 0,
  sprint: false,
  jumpHeld: false,
  interactQueued: false,
  scanQueued: false,
  lampQueued: false,
  stickActive: false,
  keyX: 0,
  keyY: 0,
};

export function resetInput() {
  input.moveX = 0;
  input.moveY = 0;
  input.lookDX = 0;
  input.lookDY = 0;
  input.sprint = false;
  input.jumpHeld = false;
  input.interactQueued = false;
  input.scanQueued = false;
  input.lampQueued = false;
  input.stickActive = false;
  input.keyX = 0;
  input.keyY = 0;
}

export function consumeLook(): { dx: number; dy: number } {
  const dx = input.lookDX;
  const dy = input.lookDY;
  input.lookDX = 0;
  input.lookDY = 0;
  return { dx, dy };
}

export function consumeInteract(): boolean {
  if (input.interactQueued) {
    input.interactQueued = false;
    return true;
  }
  return false;
}

export function consumeLamp(): boolean {
  if (input.lampQueued) {
    input.lampQueued = false;
    return true;
  }
  return false;
}

export function consumeScan(): boolean {
  if (input.scanQueued) {
    input.scanQueued = false;
  input.lampQueued = false;
    return true;
  }
  return false;
}

export function moveVector(): { x: number; y: number } {
  const x = input.stickActive ? input.moveX : input.keyX;
  const y = input.stickActive ? input.moveY : input.keyY;
  const len = Math.hypot(x, y);
  if (len > 1) return { x: x / len, y: y / len };
  return { x, y };
}

let attached = false;

export function attachKeyboard(target: Window = window) {
  if (attached) return;
  attached = true;
  const keys = new Set<string>();

  const sync = () => {
    let x = 0;
    let y = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    input.keyX = x;
    input.keyY = y;
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || input.sprint;
    input.jumpHeld = keys.has('Space');
  };

  target.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    keys.add(e.code);
    if (e.code === 'KeyE') input.interactQueued = true;
    if (e.code === 'KeyF') input.scanQueued = true;
    if (e.code === 'KeyL') input.lampQueued = true;
    sync();
  });
  target.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.sprint = false;
    sync();
  });
  target.addEventListener('blur', () => {
    keys.clear();
    sync();
  });
}
