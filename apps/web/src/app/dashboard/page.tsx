'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api, type StatsSummary, type FocusSession } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CircularProgress } from '@/components/ui/Progress';
import { Avatar } from '@/components/ui/Avatar';
import { RocketLaunchIcon, ChartBarIcon, ClockIcon, TrophyIcon, ArrowRightIcon, FireIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { cn, formatDuration, formatDate } from '@/lib/utils';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsData, sessionData] = await Promise.all([
        api.stats.summary('week'),
        api.focus.getActive(),
      ]);
      setStats(statsData);
      setActiveSession(sessionData.session);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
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

  const streakPercentage = stats ? Math.min((stats.currentStreak / Math.max(stats.longestStreak, 1)) * 100, 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-space-900 dark:text-white">
            Welcome back, {user?.displayName.split(' ')[0]}! 🚀
          </h1>
          <p className="text-space-500 dark:text-space-400">Here&apos;s your focus overview for this week</p>
        </div>
        <Button size="lg">
          <Link href="/dashboard/focus">
            <span className="flex items-center gap-2">
              Start Focus Session
              <ArrowRightIcon className="h-4 w-4" />
            </span>
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Focus Time"
          value={formatDuration(stats?.focusSeconds ?? 0)}
          icon={ClockIcon}
          color="accent"
          trend="+12% from last week"
        />
        <StatCard
          title="Sessions Completed"
          value={stats?.sessionsCompleted ?? 0}
          icon={ChartBarIcon}
          color="success"
          trend={stats?.sessionsCancelled ? `${stats.sessionsCancelled} cancelled` : undefined}
        />
        <StatCard
          title="Current Streak"
          value={`${stats?.currentStreak ?? 0} days`}
          icon={FireIcon}
          color="warning"
          subtitle={`Longest: ${stats?.longestStreak ?? 0} days`}
        />
        <StatCard
          title="Best Day"
          value={stats?.bestDaySeconds ? formatDuration(stats.bestDaySeconds) : '—'}
          icon={TrophyIcon}
          color="blue"
          subtitle={stats?.bestDayDate ? formatDate(stats.bestDayDate) : 'No data yet'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Your Spaceship</CardTitle>
            <Button variant="ghost" size="sm">
              <Link href="/dashboard/spaceship">Customize <ArrowRightIcon className="h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 rounded-2xl bg-gradient-to-br from-space-800 to-space-900 flex items-center justify-center overflow-hidden">
                <RocketLaunchIcon className="h-12 w-12 text-accent-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-space-900 dark:text-white truncate">{user?.displayName}&apos;s Ship</p>
                <p className="text-sm text-space-500 dark:text-space-400">Theme: Commander</p>
                <div className="mt-3">
                  <CircularProgress value={streakPercentage} max={100} size={48} strokeWidth={4} showLabel={false} variant="default" />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Active Session</CardTitle>
            <Button variant="ghost" size="sm">
              <Link href="/dashboard/focus">View <ArrowRightIcon className="h-4 w-4" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            {activeSession ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-space-500 dark:text-space-400">Status</span>
                  <span className={cn(
                    'badge',
                    activeSession.status === 'running' && 'badge-success',
                    activeSession.status === 'paused' && 'badge-warning',
                  )}>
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
                    style={{ width: '65%' }}
                  />
                </div>
                <p className="text-xs text-space-500 dark:text-space-400 text-center">65% complete</p>
              </div>
            ) : (
              <div className="text-center py-8">
                <ChartBarIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
                <p className="text-space-500 dark:text-space-400">No active session</p>
                <Button className="mt-3 w-full">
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
          {stats?.days && stats.days.length > 0 ? (
            <div className="h-48 flex items-end justify-between gap-1 px-2">
              {stats.days.map((day: { date: string; focusSeconds: number }, index: number) => (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t bg-accent-500 transition-all duration-300 hover:bg-accent-400"
                    style={{
                      height: `${Math.max((day.focusSeconds / Math.max(stats?.bestDaySeconds ?? 1, 1)) * 100, 2)}%`,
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
  color: 'accent' | 'success' | 'warning' | 'blue';
  trend?: string;
  subtitle?: string;
}) {
  const colors = {
    accent: 'bg-accent-500/10 text-accent-500 dark:bg-accent-500/20 dark:text-accent-400',
    success: 'bg-success-500/10 text-success-500 dark:bg-success-500/20 dark:text-success-400',
    warning: 'bg-amber-500/10 text-amber-500 dark:bg-amber-500/20 dark:text-amber-400',
    blue: 'bg-blue-500/10 text-blue-500 dark:bg-blue-500/20 dark:text-blue-400',
  };

  return (
    <Card className="card-hover">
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