import { useSyncExternalStore, useEffect, useState } from 'react';
import { TimerState, focusTimer } from './timer-store';
import { nearDesk, playerPos, roomNotice } from './signals';
import type { FocusSession } from '@/lib/api';

/**
 * Server-backed FocusTimerStore that derives remaining time from the server's
 * `endsAt` + `serverNow` (clock offset). On mount and every 30 s (and on
 * tab focus), it refreshes the view from `GET /focus/active` so the countdown
 * stays accurate even when the tab is in the background or the device clock
 * drifts.
 *
 * While running, React ticks a 250 ms clock to re-read the derived remaining ms
 * so the visible countdown advances — the value itself is always timestamp-based.
 */
export function useFocusTimer(): TimerState {
  const snapshot = useSyncExternalStore(focusTimer.subscribe, focusTimer.getSnapshot);
  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    if (snapshot.status !== 'running') return;
    const id = setInterval(() => setNowTick((t) => t + 1), 250);
    return () => clearInterval(id);
  }, [snapshot.status]);
  void nowTick;
  return focusTimer.read();
}

export function useNearDesk(): boolean {
  return useSyncExternalStore((cb) => nearDesk.subscribe(cb), () => nearDesk.isNear);
}

export function useNearZone(): { isNear: boolean; label: string } {
  const isNear = useSyncExternalStore((cb) => nearDesk.subscribe(cb), () => nearDesk.isNear);
  const label = useSyncExternalStore((cb) => nearDesk.subscribe(cb), () => nearDesk.zoneLabel);
  return { isNear, label };
}

export function usePlayerPos(): { x: number; y: number } {
  return useSyncExternalStore(playerPos.subscribe, playerPos.getSnapshot);
}

export function useRoomNotice(): string | null {
  return useSyncExternalStore(roomNotice.subscribe, roomNotice.getSnapshot);
}

/**
 * The server session the timer is currently tracking (running or paused).
 * Null when the timer is idle. Backed by the same store as `useFocusTimer`.
 */
export function useFocusSession(): FocusSession | null {
  const snapshot = useSyncExternalStore(focusTimer.subscribe, focusTimer.getSnapshot);
  void snapshot;
  return focusTimer.getActiveSession();
}
