'use client';

import { useSyncExternalStore, useEffect, useState } from 'react';
import { focusTimer, type TimerState } from './timer-store';
import { nearDesk } from './signals';

/**
 * Stable-snapshot subscription (status transitions). While running, React
 * ticks a 250 ms clock to re-read the derived remaining ms so the visible
 * countdown advances — the value itself is always timestamp-based.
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
  return useSyncExternalStore(nearDesk.subscribe, () => nearDesk.isNear);
}
