'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { setPlayerIdentity, type SuitColorId } from '@/game/layout';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';

// Phaser is browser-only. Load the canvas + HUD on the client so the server
// render never touches it. No SSR, no loading spinner: the room art fades in.
const RoomCanvas = dynamic(() => import('@/game/RoomCanvas').then((m) => m.RoomCanvas), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-[#070b18] text-space-400">
      Loading ship cabin…
    </div>
  ),
});

export function GameClient() {
  const { user } = useAuth();
  const [hud, setHud] = useState(false);

  useEffect(() => {
    let active = true;
    const name = user ? (user.displayName ?? user.username) : 'Pilot';
    setPlayerIdentity(name);

    if (user) {
      api.astronaut
        .getMine()
        .then((astro) => {
          if (!active) return;
          const color = astro.colorScheme as SuitColorId | null | undefined;
          if (color) {
            setPlayerIdentity(name, color);
          }
        })
        .catch(() => {
          // Ignore if astronaut record isn't fetched; fallback identity already set
        });
    }

    setHud(true);
    return () => {
      active = false;
    };
  }, [user]);

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#070b18]">
      <RoomCanvas />
      {hud && <DynamicHud />}
    </div>
  );
}

const DynamicHud = dynamic(() => import('@/game/GameHud').then((m) => m.GameHud), {
  ssr: false,
});
