import { GameClient } from './client';

export const metadata = {
  title: 'Study Hub — SpaceStudy',
  description: 'A 2D multiplayer study room: focus together among the stars.',
};

export default function GamePage() {
  return <GameClient />;
}
