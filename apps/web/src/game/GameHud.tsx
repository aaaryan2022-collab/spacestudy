'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api, type StatsSummary, type Spaceship, type Astronaut } from '@/lib/api';
import { useFocusTimer, useNearDesk } from './hooks';
import { focusTimer } from './timer-store';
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
  GlobeAltIcon,
  MapPinIcon,
} from '@heroicons/react/24/outline';
import { StarIcon } from '@heroicons/react/24/solid';

function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) {
    return `${hours}h ${minutes}m${secs > 0 ? ` ${secs}s` : ''}`;
  }
  return `${minutes}m${secs > 0 ? ` ${secs}s` : ''}`;
}

export function GameHud() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [spaceship, setSpaceship] = useState<Spaceship | null>(null);
  const [astronaut, setAstronaut] = useState<Astronaut | null>(null);
  const [loading, setLoading] = useState(true);

  const timer = useFocusTimer();
  const nearDesk = useNearDesk();
  const running = timer.status === 'running';
  const paused = timer.status === 'paused';
  const finished = timer.status === 'finished';

  const hudFade = running ? 'opacity-40 pointer-events-none' : 'opacity-100';
  const mainButton = useMemo(() => {
    if (finished) return 'Finish';
    if (running) return 'Pause';
    if (paused) return 'Resume';
    return 'Start Study';
  }, [running, paused, finished]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    async function load() {
      try {
        const [s, sp, a] = await Promise.all([
          api.stats.summary('week'),
          api.spaceship.getMine(),
          api.astronaut.getMine(),
        ]);
        setStats(s);
        setSpaceship(sp);
        setAstronaut(a);
      } catch (err) {
        console.error('Failed to load HUD data:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user]);

  // Logged-out fallback identity so the room chrome still renders.
  const displayName = user ? (user.displayName ?? user.username) : 'Pilot';
  const focusMinutes = (user?.focusDefaults?.focusMinutes ?? 25) as 5 | 10 | 15 | 25 | 45 | 60 | 90 | 120;
  const breakMinutes = (user?.focusDefaults?.breakMinutes ?? 5) as 0 | 5 | 10 | 15 | 30;
  // Idle shows the upcoming session length; the store reports 0 when idle.
  const idleMs = focusMinutes * 60_000;
  const clockMs = timer.status === 'idle' ? idleMs : timer.remainingMs;
  const progress =
    timer.status === 'idle'
      ? 1
      : timer.status === 'finished'
        ? 0
        : timer.totalMs
          ? timer.remainingMs / timer.totalMs
          : 0;
  const sessionsCompleted = stats?.sessionsCompleted ?? 0;
  const currentStreak = stats?.currentStreak ?? 0;
  const totalFocusSeconds = stats?.focusSeconds ?? 0;
  const environmentTheme = spaceship?.environmentTheme ?? 'starter';
  // Placeholder level/XP — derived from sessions so it's meaningful without a
  // dedicated progression model. Swap for real data when levels land.
  const level = Math.min(99, 1 + Math.floor(sessionsCompleted / 10));
  const xp = Math.min(1000, (sessionsCompleted % 10) * 100 + (currentStreak > 0 ? currentStreak * 15 : 100));
  const xpLabel = currentStreak > 0 ? `${Math.round((currentStreak / 7) * 142)} / 1,000 XP` : '350 / 1,000 XP';

  // Loading skeleton only while actually fetching (logged-in path).
  if (authLoading || (user && loading)) {
    return (
      <div className="pointer-events-none absolute inset-0 select-none font-sans text-space-50">
        <div className="absolute left-4 top-4 flex items-center gap-4 rounded-xl border border-space-700/60 bg-space-900/70 p-4 backdrop-blur-md animate-pulse">
          <div className="h-14 w-14 rounded-full bg-space-800" />
          <div className="min-w-[180px] space-y-2">
            <div className="h-4 w-32 rounded bg-space-800" />
            <div className="h-3 w-40 rounded bg-space-800" />
            <div className="h-2.5 w-40 rounded-full bg-space-800" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 select-none font-sans text-space-50">
      {/* ===== TOP-LEFT: profile + level + XP, then menu rail ===== */}
      <div className={`absolute left-4 top-4 flex flex-col gap-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto flex items-center gap-4 rounded-xl border border-space-700/60 bg-space-900/70 p-4 backdrop-blur-md">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-space-800 font-display text-2xl font-semibold text-blue-300 ring-2 ring-blue-500/50">
            <span aria-hidden>{displayName.charAt(0).toUpperCase()}</span>
          </div>
          <div className="min-w-[180px]">
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-semibold">{displayName}</span>
              <StarIcon className="h-4 w-4 text-amber-400" aria-hidden />
            </div>
            <div className="text-xs text-space-400">
              Level {level} · Astronaut
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-space-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400"
                  style={{ width: `${Math.min(100, Math.max(0, xp / 10))}%` }}
                />
              </div>
              <span className="font-mono text-xs text-space-400">{xpLabel}</span>
            </div>
          </div>
        </div>
        <Sidebar />
      </div>

      {/* ===== TOP-RIGHT: resources + settings, then focus timer ===== */}
      <div className={`absolute right-4 top-4 flex flex-col items-end gap-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-space-700/60 bg-space-900/70 px-4 py-2 backdrop-blur-md">
            <span className="block h-3 w-3 rotate-45 rounded-[3px] bg-violet-500" aria-hidden />
            <span className="font-mono text-sm text-space-100">250</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-space-700/60 bg-space-900/70 px-4 py-2 backdrop-blur-md">
            <StarIcon className="h-4 w-4 text-amber-400" />
            <span className="font-mono text-sm text-space-100">42</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-space-700/60 bg-space-900/70 px-4 py-2 backdrop-blur-md">
            <UsersIcon className="h-4 w-4 text-space-400" />
            <span className="font-mono text-sm text-space-100">3</span>
            <span className="h-2 w-2 rounded-full bg-success-400" aria-label="Crew online" />
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-space-700/60 bg-space-900/70 px-4 py-2 backdrop-blur-md">
            <MapPinIcon className="h-4 w-4 text-space-400" />
            <span className="text-xs font-medium capitalize text-space-300">{environmentTheme}</span>
          </div>
          <div className="grid h-10 w-10 place-items-center rounded-xl border border-space-700/60 bg-space-900/70 backdrop-blur-md">
            <Cog6ToothIcon className="h-5 w-5 text-space-300" />
          </div>
        </div>

        {/* Focus Timer card */}
        <div className="pointer-events-auto flex flex-col items-center gap-4 rounded-xl border border-space-700/60 bg-space-900/80 px-6 py-4 backdrop-blur-md">
          <div className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-300/80">
            Focus Timer
          </div>
          <div className="font-mono text-5xl font-semibold tabular-nums text-space-50">
            {formatClock(clockMs)}
          </div>
          <div className="h-2.5 w-48 overflow-hidden rounded-full bg-space-800">
            <div
              className="h-full rounded-full bg-emerald-500"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>

          {finished ? (
            <div className="flex items-center gap-2 text-sm font-medium text-success-400">
              <ArrowUpOnSquareIcon className="h-4 w-4" /> Session complete
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (running) focusTimer.pause();
                  else if (paused) focusTimer.resume();
                  else focusTimer.start({ focusMinutes, breakMinutes });
                }}
                className="flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 shadow-glow-green transition-all duration-200 hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <span className="text-sm font-medium text-white">
                  {running ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
                  <span>{mainButton}</span>
                </span>
              </button>
              {(running || paused) && (
                <button
                  onClick={() => focusTimer.stop()}
                  className="flex h-10 items-center gap-2 rounded-lg border border-space-700 bg-space-800/70 px-4 transition-all duration-200 hover:bg-space-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-space-500"
                >
                  <StopIcon className="h-4 w-4 text-space-300" />
                  <span className="text-sm font-medium text-space-100">Stand up</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===== BOTTOM-LEFT: current room card ===== */}
      <div className={`absolute bottom-4 left-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto w-60 rounded-xl border border-space-700/60 bg-space-900/70 p-4 backdrop-blur-md">
          <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.15em] text-space-400">
            <MapPinIcon className="h-4 w-4 text-cyan-400" /> Current Room
          </div>
          <div className="flex items-center gap-4">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-space-800 ring-1 ring-space-700">
              <GlobeAltIcon className="h-6 w-6 text-cyan-400" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-semibold text-space-100">Study Hub</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-space-400">
                <span className="h-2 w-2 rounded-full bg-success-400" />
                4 / 8 players
              </div>
            </div>
          </div>
          <button className="mt-4 w-full rounded-lg bg-violet-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_16px_rgba(139,92,246,0.4)] transition-all duration-200 hover:bg-violet-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
            Leave
          </button>
        </div>
      </div>

      {/* ===== BOTTOM-RIGHT: minimap ===== */}
      <div className={`absolute bottom-4 right-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto rounded-xl border border-space-700/60 bg-space-900/70 p-2 backdrop-blur-md">
          <div className="h-24 w-28 rounded-lg bg-[#1a2140] p-2">
            <Minimap />
          </div>
        </div>
      </div>

      {/* ===== BOTTOM-CENTER: interaction hint ===== */}
      {nearDesk && !running && !paused && !finished && (
        <div className={`absolute bottom-6 left-1/2 -translate-x-1/2 ${hudFade}`}>
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-space-700/60 bg-space-900/80 px-4 py-2 text-xs text-space-300 backdrop-blur-md">
            Press <kbd className="rounded bg-space-800 px-2 py-0.5 font-mono text-xs text-cyan-300">E</kbd> to interact
          </div>
        </div>
      )}

      {/* ===== STAND-UP / CLOSE, always available ===== */}
      <div className={`absolute right-1/2 top-4 translate-x-1/2 ${running ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <button
          onClick={() => focusTimer.stop()}
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-space-700/60 bg-space-900/70 px-4 py-2 text-sm font-medium text-space-300 backdrop-blur-md transition-all duration-200 hover:bg-space-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-space-500"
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
      <div className={`flex flex-col gap-2 rounded-xl border border-space-700/60 bg-space-900/70 p-2 backdrop-blur-md transition-all ${open ? '' : 'opacity-60'}`}>
        {items.map((it) => (
          <button
            key={it.label}
            className={`flex items-center gap-4 rounded-lg px-4 py-2 text-sm transition-colors duration-200 ${
              it.active
                ? 'bg-violet-500 font-semibold text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]'
                : 'font-medium text-space-300 hover:bg-space-800 hover:text-space-100'
            } ${!open ? 'w-10 justify-center px-0' : ''}`}
          >
            <it.icon className="h-5 w-5 shrink-0" />
            {open && it.label}
          </button>
        ))}
      </div>
      <button
        onClick={() => setOpen((v: boolean) => !v)}
        className="grid h-9 w-9 place-items-center rounded-lg border border-space-700/60 bg-space-900/70 text-space-400 backdrop-blur-md transition-all duration-200 hover:bg-space-800 hover:text-space-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-space-500"
        aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        {open ? <ChevronLeftIcon className="h-5 w-5" /> : <ChevronRightIcon className="h-5 w-5" />}
      </button>
    </div>
  );
}

function Minimap() {
  return (
    <svg viewBox="0 0 96 80" className="h-full w-full">
      <rect x="6" y="6" width="84" height="68" rx="8" fill="#1a2140" stroke="#3d4d7d" strokeWidth="2" />
      <circle cx="48" cy="44" r="16" fill="#2b3a68" />
      <circle cx="30" cy="40" r="4" fill="#e8873c" />
      <circle cx="64" cy="30" r="4" fill="#3fae6f" />
      <circle cx="52" cy="44" r="4" fill="#7fe7ff" />
      <path d="M44 52 l6 10 l6 -10 z" fill="#f5f2fa" />
    </svg>
  );
}
