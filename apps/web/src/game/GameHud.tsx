'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { api, type StatsSummary, type Spaceship, type Astronaut } from '@/lib/api';
import { WORLD, NPCS } from './layout';
import { useFocusTimer, useNearZone, usePlayerPos, useRoomNotice } from './hooks';
import { focusTimer } from './timer-store';
import { roomNotice } from './signals';
import { ambientAudio, type AmbientTrack } from './ambient-audio';
import {
  HomeIcon,
  UsersIcon,
  UserPlusIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  XMarkIcon,
  PlayIcon,
  PauseIcon,
  StopIcon,
  ArrowUpOnSquareIcon,
  ClockIcon,
  MapPinIcon,
  MusicalNoteIcon,
} from '@heroicons/react/24/outline';
import { StarIcon, TrophyIcon } from '@heroicons/react/24/solid';

function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHud() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [spaceship, setSpaceship] = useState<Spaceship | null>(null);
  const [astronaut, setAstronaut] = useState<Astronaut | null>(null);
  const [loading, setLoading] = useState(true);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [activeTracks, setActiveTracks] = useState<Record<AmbientTrack, boolean>>({
    space: false,
    rain: false,
    lofi: false,
  });
  const [studyTask, setStudyTask] = useState('');

  const timer = useFocusTimer();
  const { isNear, label: zoneLabel } = useNearZone();
  const pos = usePlayerPos();
  const notice = useRoomNotice();

  const running = timer.status === 'running';
  const paused = timer.status === 'paused';
  const finished = timer.status === 'finished';

  const hudFade = running ? 'opacity-35 pointer-events-none' : 'opacity-100';
  const mainButton = useMemo(() => {
    if (finished) return 'Finish';
    if (running) return 'Pause';
    if (paused) return 'Resume';
    return 'Start Study';
  }, [running, paused, finished]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('spacestudy_task');
      if (saved) setStudyTask(saved);
    } catch {}
  }, []);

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

  const displayName = user ? (user.displayName ?? user.username) : 'NovaDreamer';
  const suitColor = astronaut?.colorScheme ?? 'purple';
  const focusMinutes = (user?.focusDefaults?.focusMinutes ?? 25) as 5 | 10 | 15 | 25 | 45 | 60 | 90 | 120;
  const breakMinutes = (user?.focusDefaults?.breakMinutes ?? 5) as 0 | 5 | 10 | 15 | 30;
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
  const totalFocusMinutes = Math.floor((stats?.focusSeconds ?? 0) / 60);
  const environmentTheme = spaceship?.environmentTheme ?? 'Study Hub';

  // Derived progression from real focus stats (with sensible starter values)
  const level = Math.min(99, 1 + Math.floor(sessionsCompleted / 5));
  const xp = user ? Math.min(1000, (sessionsCompleted % 5) * 200 + currentStreak * 25) : 780;
  const xpLabel = `${xp} / 1,000 XP`;
  const gems = user ? 50 + sessionsCompleted * 25 : 250;
  const stars = user ? Math.max(currentStreak, sessionsCompleted) : 42;

  if (authLoading || (user && loading)) {
    return (
      <div className="pointer-events-none absolute inset-0 select-none font-sans text-space-50">
        <div className="absolute left-4 top-4 flex items-center gap-4 rounded-2xl border border-white/10 bg-[#10162b]/80 p-3.5 backdrop-blur-md animate-pulse">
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
      <div className={`absolute left-4 top-4 flex flex-col gap-3 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto flex items-center gap-3.5 rounded-2xl border border-white/10 bg-[#10162b]/80 p-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-[#17213e] ring-2 ring-cyan-400/70">
            <img
              src={`/game/astronaut_${suitColor}.svg`}
              alt={displayName}
              className="h-11 w-11 object-contain"
            />
            <span className="sr-only">{displayName}</span>
          </div>
          <div className="min-w-[185px]">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-base font-bold tracking-tight text-white">
                {displayName}
              </span>
              <TrophyIcon className="h-4 w-4 text-amber-400" aria-hidden />
            </div>
            <div className="text-xs text-space-300">
              Level {level} • Astronaut
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1b2544]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-sky-300 transition-all duration-500"
                style={{ width: `${Math.min(100, Math.max(4, xp / 10))}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-space-300">
              <span>{xpLabel}</span>
              {user && <span className="text-cyan-300/80">{totalFocusMinutes}m</span>}
            </div>
          </div>
        </div>

        <Sidebar onToggleFriends={() => setFriendsOpen((v) => !v)} />
      </div>

      {/* ===== TOP-RIGHT: status pills + settings, then focus timer ===== */}
      <div className={`absolute right-4 top-4 flex flex-col items-end gap-3 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto relative flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#10162b]/80 px-3.5 py-2 shadow-lg backdrop-blur-md">
            <span className="block h-3 w-3 rotate-45 rounded-[3px] bg-gradient-to-br from-fuchsia-400 to-violet-600 shadow-[0_0_8px_rgba(192,132,252,0.7)]" aria-hidden />
            <span className="font-mono text-sm font-semibold text-white">{gems}</span>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#10162b]/80 px-3.5 py-2 shadow-lg backdrop-blur-md">
            <StarIcon className="h-4 w-4 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
            <span className="font-mono text-sm font-semibold text-white">{stars}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setAudioOpen((v) => !v);
              setFriendsOpen(false);
            }}
            aria-label="Ambient sound mixer"
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium shadow-lg backdrop-blur-md transition ${
              Object.values(activeTracks).some(Boolean)
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                : 'border-white/10 bg-[#10162b]/80 text-space-200 hover:border-cyan-400/40 hover:text-white'
            }`}
          >
            <MusicalNoteIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Ambient</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFriendsOpen((v) => !v);
              setAudioOpen(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#10162b]/80 px-3.5 py-2 text-xs font-medium text-space-100 shadow-lg backdrop-blur-md transition hover:border-cyan-400/40 hover:bg-[#17213e]"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            <span>Online Friends ({NPCS.length + 1})</span>
            <ChevronDownIcon className={`h-3.5 w-3.5 text-space-400 transition-transform ${friendsOpen ? 'rotate-180' : ''}`} />
          </button>

          <Link
            href="/dashboard/settings"
            aria-label="Open settings"
            className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-[#10162b]/80 text-space-200 shadow-lg backdrop-blur-md transition hover:border-cyan-400/40 hover:text-white"
          >
            <Cog6ToothIcon className="h-5 w-5" />
          </Link>

          {audioOpen && (
            <div className="absolute right-12 top-12 z-20 w-56 rounded-2xl border border-white/10 bg-[#10162b]/95 p-3 shadow-2xl backdrop-blur-md">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-space-400">
                Ambient Soundscape
              </div>
              <div className="space-y-1.5 text-xs">
                {(
                  [
                    { id: 'space', label: 'Deep Space Hum' },
                    { id: 'rain', label: 'Rain on Hull' },
                    { id: 'lofi', label: 'Soft Lo-Fi Pad' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      const playing = ambientAudio.toggle(t.id);
                      setActiveTracks((prev) => ({ ...prev, [t.id]: playing }));
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 transition ${
                      activeTracks[t.id]
                        ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40'
                        : 'bg-white/5 text-space-200 hover:bg-white/10'
                    }`}
                  >
                    <span>{t.label}</span>
                    <span className="text-[10px] font-semibold uppercase">
                      {activeTracks[t.id] ? 'On' : 'Off'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {friendsOpen && (
            <div className="absolute right-0 top-12 z-20 w-56 rounded-2xl border border-white/10 bg-[#10162b]/95 p-3 shadow-2xl backdrop-blur-md">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-space-400">
                Crew in Cabin
              </div>
              <div className="space-y-2 text-xs">
                {NPCS.map((npc) => (
                  <div key={npc.key} className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5">
                    <span className="font-medium text-white">{npc.name}</span>
                    <span className="text-[11px] text-emerald-400">Focusing</span>
                  </div>
                ))}
                <div className="flex items-center justify-between rounded-lg bg-cyan-500/10 px-2.5 py-1.5">
                  <span className="font-medium text-cyan-200">{displayName} (You)</span>
                  <span className="text-[11px] text-cyan-300">{running ? 'Focusing' : 'Online'}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Focus Timer sci-fi panel */}
        <div className="pointer-events-auto relative flex min-w-[260px] flex-col items-center gap-3 rounded-2xl border border-cyan-400/25 bg-[#0d1428]/85 px-6 py-4 shadow-[0_0_32px_rgba(6,182,212,0.14)] backdrop-blur-md">
          {/* Subtle corner brackets */}
          <span aria-hidden className="absolute left-2.5 top-2.5 h-3 w-3 border-l-2 border-t-2 border-cyan-400/50 rounded-tl-sm" />
          <span aria-hidden className="absolute right-2.5 top-2.5 h-3 w-3 border-r-2 border-t-2 border-cyan-400/50 rounded-tr-sm" />

          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300/90">
            {timer.phase === 'break' ? 'Break Timer' : 'Focus Timer'}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-5xl font-bold tabular-nums tracking-tight text-white">
              {formatClock(clockMs)}
            </span>
            <ClockIcon className="h-7 w-7 text-cyan-300/80" aria-hidden />
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#1b2544]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>

          <input
            type="text"
            value={studyTask}
            onChange={(e) => {
              setStudyTask(e.target.value);
              try {
                localStorage.setItem('spacestudy_task', e.target.value);
              } catch {}
            }}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="Current study task..."
            className="w-full rounded-lg border border-white/10 bg-[#080d1d]/80 px-3 py-1.5 text-xs text-space-100 placeholder:text-space-500 focus:border-cyan-400/50 focus:outline-none"
          />

          {finished ? (
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-400">
              <ArrowUpOnSquareIcon className="h-4 w-4" /> Session complete
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-0.5">
              <button
                onClick={() => {
                  if (running) focusTimer.pause();
                  else if (paused) focusTimer.resume();
                  else focusTimer.start({ focusMinutes, breakMinutes });
                }}
                className="flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(16,185,129,0.45)] transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                {running ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4" />}
                <span>{mainButton}</span>
              </button>
              {(running || paused) && (
                <button
                  onClick={() => focusTimer.stop()}
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-space-800/80 px-3.5 text-sm font-medium text-space-100 transition hover:bg-space-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-space-400"
                >
                  <StopIcon className="h-4 w-4 text-space-300" />
                  <span>Stand up</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ===== BOTTOM-LEFT: current room card ===== */}
      <div className={`absolute bottom-4 left-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto w-64 rounded-2xl border border-white/10 bg-[#10162b]/80 p-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-space-300">
            <MapPinIcon className="h-3.5 w-3.5 text-cyan-400" /> Current Room
          </div>
          <div className="flex items-center gap-3">
            <div className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#0b1022]">
              <img
                src="/game/room_bg.svg"
                alt="Room preview"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-sm font-semibold capitalize text-white">
                {environmentTheme === 'starter' ? 'Study Hub' : environmentTheme}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-space-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
                {NPCS.length + 1} / 8 players
              </div>
            </div>
            <Link
              href="/dashboard"
              className="shrink-0 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(139,92,246,0.45)] transition hover:bg-violet-500"
            >
              Leave
            </Link>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2">
            <span className="text-[11px] text-space-400">Send cheer</span>
            <div className="flex items-center gap-1">
              {['☕', '🚀', '✨'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => roomNotice.show(`${displayName} sent ${emoji} to the cabin!`)}
                  className="rounded-lg bg-white/5 px-2 py-0.5 text-xs transition hover:bg-white/15"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ===== BOTTOM-RIGHT: live minimap ===== */}
      <div className={`absolute bottom-4 right-4 transition-opacity duration-300 ${hudFade}`}>
        <div className="pointer-events-auto rounded-2xl border border-white/10 bg-[#10162b]/85 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md">
          <div className="h-24 w-32 overflow-hidden rounded-xl border border-white/10 bg-[#131b36] p-1">
            <Minimap playerX={pos.x} playerY={pos.y} />
          </div>
        </div>
      </div>

      {/* ===== BOTTOM-CENTER: interaction hint & room notice ===== */}
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        {notice && (
          <div className="rounded-full border border-cyan-400/30 bg-[#10162b]/90 px-4 py-1.5 text-xs font-medium text-cyan-200 shadow-lg backdrop-blur-md">
            {notice}
          </div>
        )}
        {isNear && !running && !paused && !finished && (
          <div className={`transition-opacity duration-300 ${hudFade}`}>
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/15 bg-[#10162b]/85 px-4 py-2 text-xs font-medium text-space-100 shadow-lg backdrop-blur-md">
              Press{' '}
              <kbd className="rounded-md border border-white/20 bg-space-800 px-2 py-0.5 font-mono text-xs font-bold text-cyan-300">
                E
              </kbd>{' '}
              to {zoneLabel}
            </div>
          </div>
        )}
      </div>

      {/* ===== TOP-CENTER: Stand-up / Pause bar while focusing ===== */}
      <div className={`absolute left-1/2 top-4 -translate-x-1/2 transition-opacity duration-300 ${running ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/15 bg-[#10162b]/90 px-4 py-2 shadow-xl backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          <span className="font-mono text-xs font-semibold text-white">{formatClock(clockMs)}</span>
          <button
            onClick={() => focusTimer.pause()}
            className="ml-2 flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-space-100 transition hover:bg-white/20"
          >
            <PauseIcon className="h-3.5 w-3.5" /> Pause
          </button>
          <button
            onClick={() => focusTimer.stop()}
            className="flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200 transition hover:bg-rose-500/35"
          >
            <XMarkIcon className="h-3.5 w-3.5" /> Stand up
          </button>
        </div>
      </div>
    </div>
  );
}

function Sidebar({ onToggleFriends }: { onToggleFriends: () => void }) {
  const [open, setOpen] = useState(true);
  const items = [
    { label: 'Home', icon: HomeIcon, active: true, href: '/game' },
    { label: 'Rooms', icon: UsersIcon, href: '/dashboard/spaceship' },
    { label: 'Friends', icon: UserPlusIcon, onClick: onToggleFriends },
    { label: 'Stats', icon: ChartBarIcon, href: '/dashboard/stats' },
    { label: 'Settings', icon: Cog6ToothIcon, href: '/dashboard/settings' },
  ];

  return (
    <div className="pointer-events-auto flex items-center gap-2">
      <div className={`flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-[#10162b]/80 p-2 shadow-[0_8px_32px_rgba(0,0,0,0.45)] backdrop-blur-md transition-all ${open ? 'w-40' : 'w-14'}`}>
        {items.map((it) => {
          const classes = `flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-200 ${
            it.active
              ? 'bg-gradient-to-r from-violet-600 to-indigo-500 font-semibold text-white shadow-[0_0_20px_rgba(124,58,237,0.5)]'
              : 'font-medium text-space-200 hover:bg-white/10 hover:text-white'
          } ${!open ? 'justify-center px-0' : ''}`;

          if (it.href) {
            return (
              <Link key={it.label} href={it.href} className={classes} title={it.label}>
                <it.icon className="h-5 w-5 shrink-0" />
                {open && <span>{it.label}</span>}
              </Link>
            );
          }

          return (
            <button
              key={it.label}
              type="button"
              onClick={it.onClick}
              className={classes}
              title={it.label}
            >
              <it.icon className="h-5 w-5 shrink-0" />
              {open && <span>{it.label}</span>}
            </button>
          );
        })}
      </div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-[#10162b]/80 text-space-300 backdrop-blur-md transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
        aria-label={open ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        {open ? <ChevronLeftIcon className="h-4 w-4" /> : <ChevronRightIcon className="h-4 w-4" />}
      </button>
    </div>
  );
}

function Minimap({ playerX, playerY }: { playerX: number; playerY: number }) {
  // Map 1600x900 world coordinates onto 120x80 viewBox
  const px = Math.max(8, Math.min(112, (playerX / WORLD.width) * 120));
  const py = Math.max(8, Math.min(72, (playerY / WORLD.height) * 80));

  return (
    <svg viewBox="0 0 120 80" className="h-full w-full">
      {/* Cabin shell */}
      <rect x="4" y="4" width="112" height="72" rx="8" fill="#172042" stroke="#3b4d82" strokeWidth="1.5" />
      {/* Raised desk platform (right) */}
      <rect x="74" y="24" width="38" height="36" rx="4" fill="#23305e" stroke="#4c619c" strokeWidth="1" />
      {/* Central holographic globe dais */}
      <circle cx="58" cy="54" r="11" fill="#24356b" stroke="#38bdf8" strokeWidth="1" strokeOpacity="0.6" />
      {/* Sofa area (left) */}
      <rect x="14" y="48" width="16" height="10" rx="3" fill="#2b3a68" />
      {/* NPCs */}
      {NPCS.map((n) => (
        <circle
          key={n.key}
          cx={(n.x / WORLD.width) * 120}
          cy={(n.y / WORLD.height) * 80}
          r="3"
          fill={n.key === 'buddy' ? '#f97316' : '#22c55e'}
        />
      ))}
      {/* Live Player dot + pulse ring */}
      <circle cx={px} cy={py} r="6" fill="#22d3ee" fillOpacity="0.25" />
      <circle cx={px} cy={py} r="3.2" fill="#67e8f9" stroke="#ffffff" strokeWidth="1" />
      {/* Location pin */}
      <path d="M92 14 a4 4 0 0 1 8 0 c0 3 -4 7 -4 7 s-4 -4 -4 -7 z" fill="#a855f7" />
    </svg>
  );
}
