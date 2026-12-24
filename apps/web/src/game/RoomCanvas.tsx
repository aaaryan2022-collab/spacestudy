'use client';

import { useEffect, useRef, useState } from 'react';
import { mountThreeRoom } from './ThreeRoom';

/**
 * Hosts the Three.js 3D spaceship study room. Mounted client-side only
 * (see GameClient's dynamic import).
 */
export function RoomCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const cleanup = mountThreeRoom(host);
    setLoading(false);

    return () => {
      cleanup();
    };
  }, []);

  return (
    <div ref={hostRef} className="absolute inset-0">
      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-[#070b18] text-space-400 font-display select-none">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 rounded-full border-4 border-cyan-400 border-t-transparent animate-spin" />
            <p className="text-lg">Loading 3D Cabin...</p>
          </div>
        </div>
      )}
    </div>
  );
}
