'use client';

import { useMemo, useState } from 'react';
import {
  HomeIcon,
  UsersIcon,
  UserPlusIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  PlayIcon,
  PauseIcon,
  StopIcon,
  ArrowUpOnSquareIcon,
} from '@heroicons/react/24/outline';
import { useFocusTimer, useNearDesk } from './hooks';
import { focusTimer } from './timer-store';

function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHud() {
  const timer = useFocusTimer();
  const nearDesk = useNearDesk();
  const running = timer.status === 'running';
  const paused = timer.status === 'paused';
  const finished = timer.status === 'finished';

  const progress = timer.totalMs ? timer.remainingMs / timer.totalMs : 0;

  const hudFade = running ? 'opacity-40 pointer-events-none' : 'opacity-100';
  const mainButton = useMemo(() => {
    if (finished) return 'Finish';
    if (running) return 'Pause';
    if (paused) return 'Resume';
    return 'Start Study';
  }, [running, paused, finished]);

  return (
    <div className="pointer-events-none absolute inset-0 select-none font-display text-white">
      {/* Top-left: profile + XP */}
      <div className={`absolute left-4 top-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/10 bg-space-950/70 p-3 pr-5 shadow-glow backdrop-blur">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-[#5b4bd6] to-[#8a6bff] text-2xl ring-2 ring-white/20">
            🧑‍🚀
          </div>
          <div className="min-w-[180px]">
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold">NovaDreamer</span>
              <span className="text-base">👑</span>
            </div>
            <div className="text-xs text-space-300">Level 12 • Astronaut</div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-space-800">
                <div className="h-full rounded-full bg-[#5b4bd6]" style={{ width: '78%' }} />
              </div>
              <span className="text-[11px] tabular-nums text-space-300">780 / 1,000 XP</span>
            </div>
          </div>
        </div>
      </div>

      {/* Left: collapsible sidebar */}
      <div className={`absolute left-4 top-1/2 -translate-y-1/2 transition-opacity duration-300 ${hudFade}`}>
        <Sidebar />
      </div>

      {/* Top-right: currency + friends + settings */}
      <div className={`absolute right-4 top-4 flex items-center gap-3 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-space-950/70 px-3 py-2 backdrop-blur">
          <span className="text-lg">💎</span>
          <span className="text-sm font-semibold tabular-nums">250</span>
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-space-950/70 px-3 py-2 backdrop-blur">
          <span className="text-lg">⭐</span>
          <span className="text-sm font-semibold tabular-nums">42</span>
        </div>
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-space-950/70 px-3 py-2 backdrop-blur">
          <span className="h-2 w-2 rounded-full bg-success-400" />
          <span className="text-xs">Online Friends</span>
          <span className="text-xs text-space-400">(3)</span>
        </div>
        <div className="pointer-events-auto grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-space-950/70 backdrop-blur">
          <Cog6ToothIcon className="h-5 w-5 text-space-300" />
        </div>
      </div>

      {/* Bottom-left: room card */}
      <div className={`absolute bottom-4 left-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/10 bg-space-950/70 p-3 pr-4 backdrop-blur">
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-[#2b3a68] text-xl">🪐</div>
          <div>
            <div className="text-xs text-space-400">Current Room</div>
            <div className="text-sm font-semibold">Study Hub</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-space-300">
              <span className="h-1.5 w-1.5 rounded-full bg-success-400" />
              4 / 8 players
            </div>
          </div>
          <button className="ml-2 rounded-lg bg-[#6C4CF1] px-3 py-1.5 text-xs font-semibold hover:brightness-110">
            Leave
          </button>
        </div>
      </div>

      {/* Bottom-right: minimap */}
      <div className={`absolute bottom-4 right-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto rounded-2xl border border-white/10 bg-space-950/70 p-2 backdrop-blur">
          <div className="h-20 w-24 rounded-lg bg-[#1a2140] p-1.5">
            <Minimap />
          </div>
        </div>
      </div>

      {/* Center: focus timer + interaction pill + stand-up control */}
      <div className="absolute inset-x-0 top-24 flex flex-col items-center gap-3">
        <div className={`flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-space-950/80 px-7 py-4 shadow-glow backdrop-blur ${hudFade}`}>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-cyan-300">
            Focus Timer
            {nearDesk && !running && !paused && !finished && (
              <span className="rounded-full bg-[#35e0ff]/15 px-2 py-0.5 text-cyan-200">Press E to interact</span>
            )}
          </div>
          <div className="text-5xl font-bold tabular-nums text-white">
            {formatClock(timer.remainingMs)}
          </div>
          <div className="h-1.5 w-56 overflow-hidden rounded-full bg-space-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#35e0ff] to-[#5b4bd6]"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>

          {finished ? (
            <div className="mt-1 flex items-center gap-2 text-sm text-success-400">
              <ArrowUpOnSquareIcon className="h-4 w-4" /> Session complete!
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <button
                onClick={() => {
                  if (running) focusTimer.pause();
                  else if (paused) focusTimer.resume();
                  else focusTimer.start();
                }}
                className="flex items-center gap-2 rounded-lg bg-success-500 px-5 py-2 text-sm font-semibold text-white shadow-glow-green hover:brightness-110"
              >
                {running ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
                {mainButton}
              </button>
              {(running || paused) && (
                <button
                  onClick={() => focusTimer.stop()}
                  className="flex items-center gap-2 rounded-lg border border-white/15 bg-space-800/70 px-4 py-2 text-sm font-semibold text-space-100 hover:bg-space-700"
                >
                  <StopIcon className="h-4 w-4" /> Stand up
                </button>
              )}
            </div>
          )}
        </div>

        {paused && (
          <div className="pointer-events-auto rounded-full bg-space-950/80 px-4 py-1.5 text-xs text-space-200 backdrop-blur">
            Paused — press E or <button onClick={() => focusTimer.resume()} className="font-semibold text-cyan-300 underline">Resume</button>
          </div>
        )}
      </div>

      {/* Stand-up / close affordance, always available */}
      <div className={`absolute right-1/2 top-4 translate-x-1/2 ${running ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <button
          onClick={() => focusTimer.stop()}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/15 bg-space-950/70 px-3 py-1.5 text-xs font-medium text-space-100 backdrop-blur hover:bg-space-800"
        >
          <XMarkIcon className="h-4 w-4" /> Stand up
        </button>
      </div>
    </div>
  );
}

function Sidebar() {
  const [open, setOpen] = useState(true);
  const items = [
    { label: 'Home', icon: HomeIcon, active: true },
    { label: 'Rooms', icon: UsersIcon },
    { label: 'Friends', icon: UserPlusIcon },
    { label: 'Stats', icon: ChartBarIcon },
    { label: 'Settings', icon: Cog6ToothIcon },
  ];
  return (
    <div className="pointer-events-auto flex items-center gap-2">
      <div className={`flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-space-950/70 p-2 backdrop-blur transition-all ${open ? '' : 'opacity-60'}`}>
        {items.map((it) => (
          <button
            key={it.label}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
              it.active
                ? 'bg-[#6C4CF1] font-semibold text-white shadow-glow'
                : 'text-space-200 hover:bg-white/5'
            } ${!open ? 'w-10 justify-center' : ''}`}
          >
            <it.icon className="h-5 w-5" />
            {open && it.label}
          </button>
        ))}
      </div>
      <button
        onClick={() => setOpen((v: boolean) => !v)}
        className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-space-950/70 text-space-300 backdrop-blur hover:bg-space-800"
        aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        {open ? <ChevronLeftIcon className="h-5 w-5" /> : <ChevronRightIcon className="h-5 w-5" />}
      </button>
    </div>
  );
}

function Minimap() {
  // Tiny abstract map: a few dots + the player marker, top-right corner.
  return (
    <svg viewBox="0 0 96 80" className="h-full w-full">
      <rect x="6" y="6" width="84" height="68" rx="8" fill="#1a2140" stroke="#3d4d7d" strokeWidth="2" />
      <circle cx="78" cy="60" r="10" fill="#2b3a68" />
      <circle cx="30" cy="40" r="4" fill="#e8873c" />
      <circle cx="64" cy="30" r="4" fill="#3fae6f" />
      <circle cx="52" cy="44" r="4" fill="#7fe7ff" />
      <path d="M44 52 l6 10 l6 -10 z" fill="#f5f2fa" />
    </svg>
  );
}

