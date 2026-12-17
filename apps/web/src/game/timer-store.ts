export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface TimerState {
  status: TimerStatus;
  /** Remaining ms (0 when idle or finished). */
  remainingMs: number;
  totalMs: number;
}

const FOCUS_MS = 25 * 60 * 1000;

/**
 * Focus timer state shared between the React HUD and the Phaser scene.
 *
 * Remaining time is always derived from `endAt` (a wall-clock timestamp),
 * so the countdown stays accurate when the tab is in the background: when
 * the tab becomes visible again, `remainingMs` reflects exactly how much
 * real time has passed.
 *
 * React consumers use `subscribe` + `getSnapshot` (stable snapshot
 * reference that only changes on status transitions), and tick the number
 * themselves while running. Non-React consumers (the Phaser scene) call
 * `read()` which derives the live value.
 */
export class FocusTimerStore {
  private snapshot: TimerState = { status: 'idle', remainingMs: 0, totalMs: FOCUS_MS };
  private endAt = 0;
  private pausedRemainingMs = 0;
  private readonly listeners = new Set<() => void>();

  /** Live, derived state. Does not mutate the stable `snapshot` while
   *  running (so React's stable-snapshot contract holds); returns a fresh
   *  object with the current remaining ms. */
  read(): TimerState {
    if (this.snapshot.status === 'running') {
      const remainingMs = Math.max(0, this.endAt - Date.now());
      if (remainingMs <= 0) {
        this.finish();
        return this.snapshot;
      }
      return { ...this.snapshot, remainingMs };
    }
    return this.snapshot;
  }

  getSnapshot = () => this.snapshot;

  start() {
    if (this.snapshot.status === 'finished') this.stop();
    this.endAt = Date.now() + FOCUS_MS;
    this.snapshot = { status: 'running', remainingMs: FOCUS_MS, totalMs: FOCUS_MS };
    this.emit();
  }

  pause() {
    const s = this.read();
    if (s.status !== 'running') return;
    this.pausedRemainingMs = s.remainingMs;
    this.snapshot = { status: 'paused', remainingMs: s.remainingMs, totalMs: s.totalMs };
    this.emit();
  }

  resume() {
    if (this.snapshot.status !== 'paused') return;
    this.endAt = Date.now() + this.pausedRemainingMs;
    this.snapshot = {
      status: 'running',
      remainingMs: this.pausedRemainingMs,
      totalMs: this.snapshot.totalMs,
    };
    this.emit();
  }

  stop() {
    this.snapshot = { status: 'idle', remainingMs: 0, totalMs: FOCUS_MS };
    this.emit();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private finish() {
    this.snapshot = { status: 'finished', remainingMs: 0, totalMs: this.snapshot.totalMs };
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

export const focusTimer = new FocusTimerStore();
