'use client';

import { useEffect, useRef, useState } from 'react';
import * as Phaser from 'phaser';
import { RoomScene } from './RoomScene';
import { WORLD } from './layout';

/**
 * Hosts the Phaser game. Phaser is imported here (never at module top of
 * server code) and the game is created in an effect, so this component must
 * only ever mount on the client (see GameClient's dynamic import).
 */
export function RoomCanvas() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hostRef.current || gameRef.current) return;

    // Calculate scale based on container size and devicePixelRatio
    const container = hostRef.current;
    const dpr = window.devicePixelRatio || 1;
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: hostRef.current,
      width: WORLD.width,
      height: WORLD.height,
      backgroundColor: '#101529',
      pixelArt: false,
      antialias: true,
      physics: {
        default: 'arcade',
        arcade: { debug: process.env.NODE_ENV === 'development' },
      },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: containerWidth,
        height: containerHeight,
        zoom: Math.min(dpr, 2), // cap at 2x for performance
      },
      render: {
        antialias: true,
        antialiasGL: true,
        pixelArt: false,
        roundPixels: false, // we handle rounding in camera
      },
      scene: [RoomScene],
    });
    gameRef.current = game;

    // Hide loading when scene starts
    game.events.once('ready', () => {
      setLoading(false);
    });

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  return (
    <div ref={hostRef} className="absolute inset-0">
      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-space-950 text-space-400 font-display select-none">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 rounded-full border-4 border-cyan-400 border-t-transparent animate-spin" />
            <p className="text-lg">Loading Study Room...</p>
          </div>
        </div>
      )}
    </div>
  );
}
