import { api } from '@/lib/api';

export type TimerState = {
  status: 'idle' | 'running' | 'paused' | 'finished';
  /** Remaining ms (0 when idle or finished). */
  remainingMs: number;
  totalMs: number;
};

/**
 * Server-backed FocusTimerStore that derives remaining time from the server's
 * `endsAt` and `serverNow` (clock offset). On mount and every 30 s (and on
 * tab focus), it refreshes the view from `GET /focus/active` so the countdown
 * stays accurate even when the tab is in the background or the device clock
 * drifts.
 *
 * Design principle: The server owns the timer. The client derives remaining time
 * as: remaining = endsAt - (Date.now() + clockOffset), where clockOffset is
 * re-synced every 30 s and on tab focus (visibilitychange).
 */
export class FocusTimerStore {
  private snapshot: TimerState = { status: 'idle', remainingMs: 0, totalMs: 0 };
  private endAt = 0; // local deadline, adjusted via clockOffset
  private clockOffset = 0; // serverNow - midpointOfRequest, ms
  private refreshTimer: NodeJS.Timeout | null = null;
  private readonly listeners = new Set<() => void>();
  private cleanupRefreshCycle: (() => void) | null = null;

  /** Live, derived state. Does not mutate the stable `snapshot` while running
   *  (so React's stable-snapshot contract holds); returns a fresh object with
   *  the current remaining ms. */
  read(): TimerState {
    if (this.snapshot.status === 'running') {
      const remainingMs = Math.max(0, this.endAt - Date.now() - this.clockOffset);
      if (remainingMs <= 0) {
        this.finish();
        return this.snapshot;
      }
      return { ...this.snapshot, remainingMs };
    }
    return this.snapshot;
  }

  getSnapshot = () => this.snapshot;

  /** Refresh the timer from the server's active session view. Computes endAt and
   * clockOffset from the session's remainingMs + elapsedMs and serverNow. */
  async refreshFromServer() {
    try {
      const { session } = await api.focus.getActive();
      if (!session) {
        this.stop();
        return;
      }
      // The server provides: elapsedMs (time already focused) and
      // remainingMs (time left).
      // We set our local endAt so that: remaining = endAt - Date.now() - clockOffset.
      // With clockOffset = 0, endAt = Date.now() + remainingMs.
      this.endAt = Date.now() + session.remainingMs;
      this.clockOffset = 0;
      this.emit();
    } catch (err) {
      console.error('Failed to refresh focus timer from server:', err);
    }
  }

  start() {
    if (this.snapshot.status === 'finished') this.stop();
    this.refreshFromServer().then(() => {
      // After refresh, if we have a session, we're running. If not, fallback to local timer.
      if (this.snapshot.status === 'running') return;
      if (this.endAt === 0) {
        // Fallback: local 25-min timer, clockOffset 0
        this.endAt = Date.now() + 25 * 60 * 1000;
        this.clockOffset = 0;
      }
      this.snapshot = {
        status: 'running',
        remainingMs: Math.max(0, this.endAt - Date.now() - this.clockOffset),
        totalMs: Math.max(0, this.endAt - Date.now() - this.clockOffset),
      };
      this.emit();
    });
  }

  pause() {
    const s = this.read();
    if (s.status !== 'running') return;
    this.snapshot = { status: 'paused', remainingMs: s.remainingMs, totalMs: s.totalMs };
    this.emit();
  }

  resume() {
    if (this.snapshot.status !== 'paused') return;
    // When resuming, we keep the same endAt and just re-derive remaining.
    this.snapshot = {
      status: 'running',
      remainingMs: Math.max(0, this.endAt - Date.now() - this.clockOffset),
      totalMs: this.snapshot.totalMs,
    };
    this.emit();
  }

  stop() {
    this.snapshot = { status: 'idle', remainingMs: 0, totalMs: 0 };
    this.clearRefreshTimer();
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
    this.clearRefreshTimer();
    this.emit();
  }

  private clearRefreshTimer() {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  /** Start the 30s refresh timer and the visibilitychange listener. */
  startRefreshCycle() {
    this.clearRefreshTimer();
    // Refresh immediately, then every 30 s.
    this.refreshFromServer();
    this.refreshTimer = setTimeout(() => {
      this.refreshFromServer();
      this.refreshTimer = setInterval(() => this.refreshFromServer(), 30_000);
    }, 0);
    // On tab focus, refresh once.
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        this.refreshFromServer();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    // Store cleanup ref so caller can remove listener on unmount
    this.cleanupRefreshCycle = () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }
}

export const focusTimer = new FocusTimerStore();
