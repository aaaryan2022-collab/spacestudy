import Link from 'next/link';
import {
  RocketLaunchIcon,
  ClockIcon,
  SparklesIcon,
  ChartBarIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#070b18] text-space-50">
      {/* Ambient cosmic glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.16),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(139,92,246,0.18),_transparent_50%)]"
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-6 py-10">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 shadow-[0_0_20px_rgba(139,92,246,0.4)]">
              <RocketLaunchIcon className="h-5 w-5 text-white" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              SpaceStudy
            </span>
          </div>

          <nav className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-space-200 transition hover:bg-white/10 hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_16px_rgba(139,92,246,0.45)] transition hover:bg-violet-500"
            >
              Get Started
            </Link>
          </nav>
        </header>

        {/* Hero */}
        <section className="my-16 grid items-center gap-12 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3.5 py-1 text-xs font-medium text-cyan-300">
              <SparklesIcon className="h-4 w-4" />
              Focus Together. Achieve More.
            </div>

            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-6xl">
              Your 2D Spaceship{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                Study Cabin
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-space-300 sm:text-lg">
              Walk around your ship, sit at the command desk, and run server-authoritative
              Pomodoro focus sessions. Build daily study streaks and unlock new ship upgrades
              from real focus time.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                href="/game"
                className="inline-flex items-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-semibold text-white shadow-[0_0_24px_rgba(16,185,129,0.45)] transition hover:bg-emerald-400"
              >
                <RocketLaunchIcon className="h-5 w-5" />
                Enter Your Ship
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-space-900/70 px-6 py-3.5 text-base font-medium text-space-100 backdrop-blur-md transition hover:bg-space-800"
              >
                Open Dashboard
              </Link>
            </div>
          </div>

          {/* Feature cards */}
          <div className="grid gap-4 lg:col-span-5">
            <div className="rounded-2xl border border-white/10 bg-[#10162b]/80 p-5 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-cyan-500/15 text-cyan-400">
                  <RocketLaunchIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Interactive 2D Room
                  </h2>
                  <p className="text-sm text-space-400">
                    Explore with WASD, interact with your desk with E, and lock in during focus.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#10162b]/80 p-5 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <ClockIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Server-Authoritative Timer
                  </h2>
                  <p className="text-sm text-space-400">
                    Backed by PostgreSQL timestamps so background tabs never drift or lose credit.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#10162b]/80 p-5 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-400">
                  <ChartBarIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Streaks &amp; Ship Upgrades
                  </h2>
                  <p className="text-sm text-space-400">
                    Every completed session rolls up into daily stats, streaks, and ship unlocks.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="border-t border-white/10 pt-6 text-xs text-space-500">
          SpaceStudy · Phase 1–2 Vertical Slice
        </footer>
      </div>
    </main>
  );
}
