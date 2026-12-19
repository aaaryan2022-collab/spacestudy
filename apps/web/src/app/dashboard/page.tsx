'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { api, type StatsSummary, type FocusSession, type Spaceship, type Unlock, type HistoryPage } from '@/lib/api';
import { computeElapsedMs } from '@spacestudy/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { RocketLaunchIcon, ChartBarIcon, ClockIcon, TrophyIcon, ArrowRightIcon, FireIcon, ExclamationTriangleIcon, ArrowPathIcon, UsersIcon } from '@heroicons/react/24/outline';
import { cn, formatDuration, formatDate, formatDateTime } from '@/lib/utils';

const THEME_LABELS: Record<Spaceship['environmentTheme'], string> = {
  starter: 'Starter',
  commander: 'Commander',
  explorer: 'Explorer',
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<StatsSummary | null>(null);
  const [daily, setDaily] = useState<StatsSummary | null>(null);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [spaceship, setSpaceship] = useState<Spaceship | null>(null);
  const [unlocks, setUnlocks] = useState<Unlock[] | null>(null);
  const [history, setHistory] = useState<HistoryPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [summaryData, dailyData, sessionData, shipData, unlocksData, historyData] = await Promise.all([
        api.stats.summary('week'),
        api.stats.summary('day'),
        api.focus.getActive(),
        api.spaceship.getMine(),
        api.spaceship.getUnlocks(),
        api.focus.history(5),
      ]);
      setSummary(summaryData);
      setDaily(dailyData);
      setActiveSession(sessionData.session);
      setSpaceship(shipData);
      setUnlocks(unlocksData.unlocks);
      setHistory(historyData);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keep the active-session progress bar live while it's running.
  useEffect(() => {
    if (activeSession?.status !== 'running') return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [activeSession?.status]);

  const progressPct = useMemo(() => {
    if (!activeSession) return 0;
    const { elapsedMs, remainingMs } = computeElapsedMs({
      startedAtMs: new Date(activeSession.startedAt).getTime(),
      endsAtMs: new Date(activeSession.endsAt).getTime(),
      totalPausedMs: activeSession.totalPausedMs,
      pausedAtMs: activeSession.pausedAt ? new Date(activeSession.pausedAt).getTime() : null,
      nowMs: Date.now(),
    });
    const total = elapsedMs + remainingMs;
    void tick;
    return total > 0 ? Math.round((elapsedMs / total) * 100) : 0;
  }, [activeSession, tick]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div>
            <div className="h-7 w-56 rounded bg-space-200 dark:bg-space-800" />
            <div className="mt-2 h-4 w-44 rounded bg-space-200 dark:bg-space-800" />
          </div>
          <div className="h-12 w-44 rounded-lg bg-space-200 dark:bg-space-800" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="h-24" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="h-64" />
          <Card className="h-64" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ExclamationTriangleIcon className="h-10 w-10 text-red-500 dark:text-red-400" />
        <h2 className="mt-4 text-lg font-semibold text-space-900 dark:text-white">
          Couldn&apos;t load your dashboard
        </h2>
        <p className="mt-1 max-w-sm text-sm text-space-500 dark:text-space-400">
          The connection to the server failed. Check your network and try again.
        </p>
        <Button className="mt-4" onClick={() => loadData()}>
          <ArrowPathIcon className="h-4 w-4" />
          Try again
        </Button>
      </div>
    );
  }

  const todayFocus = daily?.focusSeconds ?? 0;
  const unlockCount = unlocks?.length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-space-900 dark:text-white">
            Welcome back, {user?.displayName.split(' ')[0]}! 🚀
          </h1>
          <p className="text-space-500 dark:text-space-400">Here&apos;s your focus overview for this week</p>
        </div>
        <Button asChild size="lg">
          <Link href="/dashboard/focus">
            Start Focus Session
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Focus Time"
          value={formatDuration(summary?.focusSeconds ?? 0)}
          icon={ClockIcon}
          color="accent"
          trend={todayFocus > 0 ? `${formatDuration(todayFocus)} today` : 'No focus yet today'}
        />
        <StatCard
          title="Sessions Completed"
          value={summary?.sessionsCompleted ?? 0}
          icon={ChartBarIcon}
          color="success"
          trend={summary?.sessionsCancelled ? `${summary.sessionsCancelled} cancelled` : undefined}
        />
        <StatCard
          title="Current Streak"
          value={`${summary?.currentStreak ?? 0} days`}
          icon={FireIcon}
          color="warning"
          subtitle={`Longest: ${summary?.longestStreak ?? 0} days`}
        />
        <StatCard
          title="Best Day"
          value={summary?.bestDaySeconds ? formatDuration(summary.bestDaySeconds) : '—'}
          icon={TrophyIcon}
          color="accent"
          subtitle={summary?.bestDayDate ? formatDate(summary.bestDayDate) : 'No data yet'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Your Spaceship</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/spaceship">
                Customize <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 rounded-2xl bg-gradient-to-br from-space-800 to-space-900 flex items-center justify-center overflow-hidden">
                <RocketLaunchIcon className="h-12 w-12 text-accent-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-space-900 dark:text-white truncate">{user?.displayName?.split(' ')[0] ?? ''}&apos;s Ship</p>
                <div className="mt-2 flex items-center gap-2">
                  <Badge variant="default" size="sm">
                    Theme: {THEME_LABELS[spaceship?.environmentTheme ?? 'starter']}
                  </Badge>
                  <span className="text-xs text-space-500 dark:text-space-400">
                    {unlockCount} item{unlockCount === 1 ? '' : 's'} unlocked
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Focus Together / Room card */}
        <Card variant="hover">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Focus Together</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/game">
                Enter <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 rounded-2xl bg-gradient-to-br from-[#6C4CF1] to-[#3fae6f] flex items-center justify-center overflow-hidden">
                <UsersIcon className="h-12 w-12 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-space-900 dark:text-white truncate">Study Hub</p>
                <div className="mt-2 flex items-center gap-2 text-xs text-space-500 dark:text-space-400">
                  <span className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-success-400" />
                    Personal session (room coming soon)
                  </span>
                </div>
                <p className="mt-2 text-sm text-space-400 dark:text-space-500">
                  Walk up to the desk and press E to start a focus timer.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Active Session</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/dashboard/focus">
                View <ArrowRightIcon className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {activeSession ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-space-500 dark:text-space-400">Status</span>
                  <span
                    className={cn(
                      'badge',
                      activeSession.status === 'running' && 'badge-success',
                      activeSession.status === 'paused' && 'badge-warning',
                    )}
                  >
                    {activeSession.status}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-space-500 dark:text-space-400">Focus Duration</span>
                  <span className="font-mono font-medium text-space-900 dark:text-white">
                    {formatDuration(activeSession.focusDurationS)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-space-500 dark:text-space-400">Break Duration</span>
                  <span className="font-mono font-medium text-space-900 dark:text-white">
                    {formatDuration(activeSession.breakDurationS)}
                  </span>
                </div>
                <div className="h-2 bg-space-200 dark:bg-space-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-accent-500 rounded-full transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <p className="text-xs text-space-500 dark:text-space-400 text-center">{progressPct}% complete</p>
              </div>
            ) : (
              <div className="text-center py-8">
                <ChartBarIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
                <p className="text-space-500 dark:text-space-400">No active session</p>
                <Button asChild className="mt-3 w-full">
                  <Link href="/dashboard/focus">Start a Session</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Weekly Focus Chart</CardTitle>
        </CardHeader>
        <CardContent>
          {summary?.days && summary.days.length > 0 ? (
            <div
              className="h-48 flex items-end justify-between gap-1 px-2"
              role="img"
              aria-label={`Focus time per day this week: ${summary.days
                .map((d) => `${formatDate(d.date)} ${formatDuration(d.focusSeconds)}`)
                .join(', ')}`}
            >
              {summary.days.map((day: { date: string; focusSeconds: number }, index: number) => (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-accent-500 transition-all duration-300 hover:bg-accent-400"
                    style={{
                      height: `${Math.max((day.focusSeconds / Math.max(summary?.bestDaySeconds ?? 1, 1)) * 100, 2)}%`,
                      minHeight: '4px',
                    }}
                    title={`${formatDate(day.date)}: ${formatDuration(day.focusSeconds)}`}
                  />
                  <span className="text-xs text-space-500 dark:text-space-400">
                    {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <ChartBarIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
              <p className="text-space-500 dark:text-space-400">No data for this week yet</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Recent Sessions</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link href="/dashboard/stats">
              View all <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {history?.items && history.items.length > 0 ? (
            <ul className="divide-y divide-space-100 dark:divide-space-800">
              {history.items.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge
                      variant={item.status === 'completed' ? 'success' : item.status === 'cancelled' ? 'danger' : 'default'}
                      size="sm"
                    >
                      {item.status}
                    </Badge>
                    <span className="truncate text-sm text-space-600 dark:text-space-300">
                      {formatDateTime(item.startedAt)}
                    </span>
                  </div>
                  <span className="font-mono text-sm text-space-900 dark:text-white">
                    {formatDuration(item.creditedFocusS ?? 0)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-center py-8">
              <ClockIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
              <p className="text-space-500 dark:text-space-400">No sessions recorded yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  color,
  trend,
  subtitle,
}: {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'accent' | 'success' | 'warning';
  trend?: string;
  subtitle?: string;
}) {
  const colors = {
    accent: 'bg-accent-500/10 text-accent-500 dark:bg-accent-500/20 dark:text-accent-400',
    success: 'bg-success-500/10 text-success-500 dark:bg-success-500/20 dark:text-success-400',
    warning: 'bg-amber-500/10 text-amber-500 dark:bg-amber-500/20 dark:text-amber-400',
  };

  return (
    <Card variant="hover">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-space-500 dark:text-space-400">{title}</p>
            <p className="mt-1 text-2xl font-bold text-space-900 dark:text-white">{value}</p>
            {subtitle && <p className="mt-1 text-sm text-space-500 dark:text-space-400">{subtitle}</p>}
          </div>
          <div className={cn('p-3 rounded-xl', colors[color])}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
        {trend && (
          <p className="mt-3 text-xs text-space-500 dark:text-space-400">{trend}</p>
        )}
      </CardContent>
    </Card>
  );
}
