import { api, type FocusSession, type StartFocusInput } from '@/lib/api';

type Session = FocusSession;

export type TimerState = {
  status: 'idle' | 'running' | 'paused' | 'finished';
  /** 'focus' until the focus block ends; 'break' while a break follows. */
  phase: 'focus' | 'break';
  /** Remaining ms of the current phase (0 when idle or finished). */
  remainingMs: number;
  totalMs: number;
};

export type TimerStartInput = Pick<StartFocusInput, 'focusMinutes' | 'breakMinutes' | 'roomId'>;

/**
 * Server-owned focus timer. The API is the source of truth: start/pause/
 * resume/end all hit `api.focus.*` with the session's optimistic `version`,
 * and `refreshFromServer()` re-reads the active session so the countdown stays
 * accurate across tab backgrounding and clock drift.
 *
 * A module singleton shared by every surface that embeds it: the /game HUD
 * and the dashboard Focus page track the same session.
 */
export class FocusTimerStore {
  private snapshot: TimerState = { status: 'idle', phase: 'focus', remainingMs: 0, totalMs: 0 };
  private activeSession: Session | null = null;
  private lastVersion = 0;
  private refreshTimer: ReturnType<typeof setInterval> | null = null;
  private cleanupVisibility: (() => void) | null = null;
  private readonly listeners = new Set<() => void>();
  private mutating = false;

  read(): TimerState {
    if (this.snapshot.status === 'running' && this.activeSession) {
      const { phase, endAtMs } = this.phaseOf(this.activeSession);
      const remainingMs = Math.max(0, endAtMs - Date.now());
      if (remainingMs <= 0) {
        this.finish();
        return this.snapshot;
      }
      return { ...this.snapshot, phase, totalMs: this.snapshot.totalMs, remainingMs };
    }
    return this.snapshot;
  }

  getSnapshot = () => this.snapshot;

  getActiveSession = () => this.activeSession;

  getActiveVersion = () => this.lastVersion;

  /**
   * Create a real focus session on the server. Resolves the session or
   * rejects with the API error so callers can toast specific codes.
   */
  start(input?: Partial<TimerStartInput>, idempotencyKey?: string): Promise<Session> {
    if (this.snapshot.status !== 'idle' && this.snapshot.status !== 'finished') {
      return Promise.reject(new Error('A focus session is already active.'));
    }
    this.mutating = true;
    return api
      .focus.start(
        {
          focusMinutes: input?.focusMinutes ?? 25,
          breakMinutes: input?.breakMinutes ?? 0,
          roomId: null,
        },
        idempotencyKey ?? crypto.randomUUID()
      )
      .then((session) => {
        this.adopt(session);
        this.startRefreshCycle();
        this.emit();
        return session;
      })
      .catch((err) => {
        this.emit();
        throw err;
      })
      .finally(() => {
        this.mutating = false;
      });
  }

  /** Resolves true when the mutation succeeded (or the session wasn't active). */
  pause(): Promise<boolean> {
    if (this.snapshot.status !== 'running' || !this.activeSession) return Promise.resolve(true);
    return this.mutate(() => api.focus.pause(this.activeSession!.id, this.lastVersion));
  }

  resume(): Promise<boolean> {
    if (this.snapshot.status !== 'paused' || !this.activeSession) return Promise.resolve(true);
    return this.mutate(() => api.focus.resume(this.activeSession!.id, this.lastVersion));
  }

  /**
   * End the active session on the server, then go idle. Resolves on success
   * (including 409 resync) or rejects if both the mutation and the fallback
   * resync failed.
   */
  stop(): Promise<void> {
    const session = this.activeSession;
    this.activeSession = null;
    this.lastVersion = 0;
    this.snapshot = { status: 'idle', phase: 'focus', remainingMs: 0, totalMs: 0 };
    this.clearRefresh();
    this.emit();
    if (!session) return Promise.resolve();
    return api.focus
      .end(session.id, session.version)
      .then(() => {})
      .catch(async (err: unknown) => {
        // Stale version (worker completed it first): resync and treat as done.
        const status = (err as { status?: number }).status;
        if (status === 409) {
          await this.refreshFromServer();
          return;
        }
        throw err;
      });
  }

  /** Mark a locally-detected completion without a server mutation. */
  finish() {
    this.snapshot = { ...this.snapshot, status: 'finished', remainingMs: 0 };
    this.clearRefresh();
    this.emit();
  }

  /**
   * Adopt a session the page already loaded from the API (e.g. the Focus page
   * started it). `null` clears the store and stops polling.
   */
  syncFromSession(session: Session | null) {
    if (session && (session.status === 'completed' || session.status === 'cancelled')) {
      this.stop();
      return;
    }
    this.adopt(session);
    if (!session) return;
    this.snapshot = {
      status: session.status === 'paused' ? 'paused' : 'running',
      phase: this.phaseOf(session).phase,
      remainingMs: Math.max(0, this.phaseOf(session).endAtMs - Date.now()),
      totalMs: (session.focusDurationS + session.breakDurationS) * 1000,
    };
    this.startRefreshCycle();
    this.emit();
  }

  /** Re-read the active session from the server and derive the countdown. */
  async refreshFromServer() {
    try {
      const { session } = await api.focus.getActive();
      if (!session || session.status === 'completed' || session.status === 'cancelled') {
        if (this.activeSession || this.snapshot.status !== 'idle') {
          this.activeSession = null;
          this.lastVersion = 0;
          this.snapshot = { status: 'idle', phase: 'focus', remainingMs: 0, totalMs: 0 };
          this.clearRefresh();
        }
        this.emit();
        return;
      }
      this.adopt(session);
      this.snapshot = {
        status: session.status === 'paused' ? 'paused' : 'running',
        phase: this.phaseOf(session).phase,
        remainingMs: this.phaseOf(session).endAtMs > Date.now() ? Math.max(0, this.phaseOf(session).endAtMs - Date.now()) : 0,
        totalMs: (session.focusDurationS + session.breakDurationS) * 1000,
      };
      this.emit();
    } catch (err) {
      console.error('Failed to refresh focus timer from server:', err);
    }
  }

  /** Poll every 30 s and on tab focus; the poller self-stops when idle. */
  startRefreshCycle() {
    this.clearRefresh();
    void this.refreshFromServer();
    this.refreshTimer = setInterval(() => {
      if (this.snapshot.status === 'idle') this.clearRefresh();
      else void this.refreshFromServer();
    }, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void this.refreshFromServer();
    };
    document.addEventListener('visibilitychange', onVisibility);
    this.cleanupVisibility = () => document.removeEventListener('visibilitychange', onVisibility);
  }

  stopRefreshCycle() {
    this.clearRefresh();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private adopt(session: Session | null) {
    this.activeSession = session;
    this.lastVersion = session ? session.version : 0;
  }

  private phaseOf(session: Session): { phase: TimerState['phase']; endAtMs: number } {
    const focusEndMs = new Date(session.endsAt).getTime();
    if (session.breakEndsAt && Date.now() >= focusEndMs) {
      return { phase: 'break', endAtMs: new Date(session.breakEndsAt).getTime() };
    }
    return { phase: 'focus', endAtMs: focusEndMs };
  }

  private async mutate(op: () => Promise<Session>): Promise<boolean> {
    if (this.mutating) return false;
    this.mutating = true;
    try {
      const updated = await op();
      this.adopt(updated);
      this.snapshot = {
        status: updated.status === 'paused' ? 'paused' : 'running',
        phase: this.phaseOf(updated).phase,
        remainingMs: Math.max(0, this.phaseOf(updated).endAtMs - Date.now()),
        totalMs: (updated.focusDurationS + updated.breakDurationS) * 1000,
      };
      this.emit();
      return true;
    } catch (err) {
      // Stale version (409) or session already ended: resync from the server.
      console.error('Focus mutation failed, resyncing:', err);
      await this.refreshFromServer();
      return false;
    } finally {
      this.mutating = false;
    }
  }

  private clearRefresh() {
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
    if (this.cleanupVisibility) {
      this.cleanupVisibility();
      this.cleanupVisibility = null;
    }
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

export const focusTimer = new FocusTimerStore();
