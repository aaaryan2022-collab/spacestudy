'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import dynamic from 'next/dynamic';
import { setPlayerIdentity } from '@/game/layout';

// Phaser is browser-only. Load the canvas + HUD on the client so the server
// render never touches it. No SSR, no loading spinner: the room art fades in.
const RoomCanvas = dynamic(() => import('@/game/RoomCanvas').then((m) => m.RoomCanvas), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-space-950 text-space-400">
      Loading room…
    </div>
  ),
});

export function GameClient() {
  const { user } = useAuth();
  const [hud, setHud] = useState(false);

  useEffect(() => {
    if (user) {
      setPlayerIdentity(user.displayName ?? user.username);
    }
    setHud(true);
  }, [user]);

  return (
    <div className="relative h-screen w-full overflow-hidden bg-space-950">
      <RoomCanvas />
      {hud && <DynamicHud />}
    </div>
  );
}

const DynamicHud = dynamic(() => import('@/game/GameHud').then((m) => m.GameHud), {
  ssr: false,
});
