'use client';

import { useEffect, useRef } from 'react';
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

  useEffect(() => {
    if (!hostRef.current || gameRef.current) return;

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
        zoom: 1,
      },
      scene: [RoomScene],
    });
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0" />;
}
