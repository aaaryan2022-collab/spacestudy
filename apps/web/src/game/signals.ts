import { PLAYER } from './layout';

export class NearDeskSignal {
  private value = false;
  private label = 'interact';
  private readonly listeners = new Set<() => void>();

  get isNear() {
    return this.value;
  }

  get zoneLabel() {
    return this.label;
  }

  set(next: boolean, label = 'interact') {
    if (next === this.value && label === this.label) return;
    this.value = next;
    this.label = label;
    for (const l of this.listeners) l();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

export class PlayerPosSignal {
  private pos: { x: number; y: number } = { x: PLAYER.startX, y: PLAYER.startY };
  private readonly listeners = new Set<() => void>();

  getSnapshot = () => this.pos;

  set(x: number, y: number) {
    if (Math.abs(x - this.pos.x) < 2 && Math.abs(y - this.pos.y) < 2) return;
    this.pos = { x, y };
    for (const l of this.listeners) l();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export class RoomNoticeSignal {
  private message: string | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly listeners = new Set<() => void>();

  getSnapshot = () => this.message;

  show(msg: string, durationMs = 2800) {
    if (this.timer) clearTimeout(this.timer);
    this.message = msg;
    for (const l of this.listeners) l();
    this.timer = setTimeout(() => {
      this.message = null;
      for (const l of this.listeners) l();
    }, durationMs);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

export const nearDesk = new NearDeskSignal();
export const playerPos = new PlayerPosSignal();
export const roomNotice = new RoomNoticeSignal();
