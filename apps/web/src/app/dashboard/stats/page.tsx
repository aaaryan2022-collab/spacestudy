'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api, type StatsSummary, StatsRange } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { CircularProgress } from '@/components/ui/Progress';
import { TrophyIcon, ChartBarIcon, CalendarDaysIcon, ArrowTrendingUpIcon, FireIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { cn, formatDuration, formatDate } from '@/lib/utils';

const RANGES: { value: StatsRange; label: string }[] = [
  { value: 'day', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'all', label: 'All Time' },
];

export default function StatsPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<StatsRange>('week');

  useEffect(() => {
    loadStats();
  }, [range]);

  const loadStats = async () => {
    setLoading(true);
    try {
      const data = await api.stats.summary(range);
      setStats(data);
    } catch (err) {
      console.error('Failed to load stats:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid gap-4 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="h-28" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="h-80" />
          <Card className="h-80" />
        </div>
        <Card className="h-64" />
      </div>
    );
  }

  const streakProgress = stats
    ? Math.min((stats.currentStreak / Math.max(stats.longestStreak, 1)) * 100, 100)
    : 0;

  const avgDailyFocus = stats?.days?.length
    ? Math.round((stats.focusSeconds / stats.days.length) || 0)
    : 0;

  const completionRate = stats && (stats.sessionsCompleted + stats.sessionsCancelled) > 0
    ? Math.round((stats.sessionsCompleted / (stats.sessionsCompleted + stats.sessionsCancelled)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-space-900 dark:text-white">Statistics</h1>
          <p className="text-space-500 dark:text-space-400">Track your focus journey across the stars</p>
        </div>
        <div className="flex items-center gap-2">
          {RANGES.map((r) => (
            <Button
              key={r.value}
              variant={range === r.value ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setRange(r.value)}
            >
              {r.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Focus Time"
          value={formatDuration(stats?.focusSeconds ?? 0)}
          icon={ChartBarIcon}
          color="accent"
          subtitle={`Daily avg: ${formatDuration(avgDailyFocus)}`}
        />
        <StatCard
          title="Sessions Completed"
          value={stats?.sessionsCompleted ?? 0}
          icon={CheckCircleIcon}
          color="success"
          subtitle={`${completionRate}% completion rate`}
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Streak Progress</CardTitle>
            <Badge variant="info">{stats?.currentStreak ?? 0} / {stats?.longestStreak ?? 0} days</Badge>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row items-center gap-8">
              <div className="relative w-48 h-48 flex-shrink-0">
                <CircularProgress
                  value={streakProgress}
                  max={100}
                  size={192}
                  strokeWidth={12}
                  variant="warning"
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-4xl font-bold text-space-900 dark:text-white">
                    {stats?.currentStreak ?? 0}
                  </span>
                  <span className="text-sm text-space-500 dark:text-space-400">days</span>
                </div>
              </div>
              <div className="flex-1 space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-space-900 dark:text-white">Current Streak</span>
                    <span className="text-sm text-space-500 dark:text-space-400">{stats?.currentStreak ?? 0} days</span>
                  </div>
                  <div className="h-3 bg-space-200 dark:bg-space-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-500"
                      style={{ width: `${streakProgress}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-space-900 dark:text-white">Longest Streak</span>
                    <span className="text-sm text-space-500 dark:text-space-400">{stats?.longestStreak ?? 0} days</span>
                  </div>
                  <div className="h-3 bg-space-200 dark:bg-space-700 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-400/50 rounded-full" style={{ width: '100%' }} />
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="p-4 rounded-lg bg-space-50 dark:bg-space-800/50 text-center">
                    <p className="text-2xl font-bold text-space-900 dark:text-white">{stats?.days?.length ?? 0}</p>
                    <p className="text-sm text-space-500 dark:text-space-400">Days Tracked</p>
                  </div>
                  <div className="p-4 rounded-lg bg-space-50 dark:bg-space-800/50 text-center">
                    <p className="text-2xl font-bold text-space-900 dark:text-white">{stats?.sessionsCancelled ?? 0}</p>
                    <p className="text-sm text-space-500 dark:text-space-400">Cancelled Sessions</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8">
              <h4 className="font-medium text-space-900 dark:text-white mb-4">Streak Calendar</h4>
              <StreakCalendar stats={stats} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Focus Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-80">
            {stats?.days && stats.days.length > 0 ? (
              <FocusDistributionChart days={stats.days} bestDaySeconds={stats.bestDaySeconds} />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <ChartBarIcon className="h-12 w-12 text-space-300 dark:text-space-600 mb-3" />
                <p className="text-space-500 dark:text-space-400">No data for this period</p>
                <p className="text-sm text-space-400 dark:text-space-500 mt-1">Complete a focus session to see your chart</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Daily Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          {stats?.days && stats.days.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-space-200 dark:border-space-700">
                    <th className="text-left py-3 px-4 text-sm font-medium text-space-500 dark:text-space-400">Date</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-space-500 dark:text-space-400">Focus Time</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-space-500 dark:text-space-400">Sessions</th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-space-500 dark:text-space-400">Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.days
                    .slice()
                    .reverse()
                    .map((day) => (
                      <tr
                        key={day.date}
                        className="border-b border-space-100 dark:border-space-800 hover:bg-space-50 dark:hover:bg-space-800/50"
                      >
                        <td className="py-3 px-4 text-sm text-space-900 dark:text-white">
                          {formatDate(day.date)}
                          {day.date === new Date().toISOString().split('T')[0] && (
                            <Badge variant="info" className="ml-2 text-xs">Today</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-space-900 dark:text-white">
                          {formatDuration(day.focusSeconds)}
                        </td>
                        <td className="py-3 px-4 text-right text-sm text-space-500 dark:text-space-400">
                          {day.sessionsCompleted}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="w-32 h-2 bg-space-200 dark:bg-space-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-accent-500 rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max((day.focusSeconds / Math.max(stats?.bestDaySeconds ?? 1, 1)) * 100, day.focusSeconds > 0 ? 5 : 0)}%`,
                              }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8">
              <CalendarDaysIcon className="h-12 w-12 text-space-300 dark:text-space-600 mx-auto mb-3" />
              <p className="text-space-500 dark:text-space-400">No daily data available</p>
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
  subtitle,
}: {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  color: 'accent' | 'success' | 'warning' | 'blue';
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
      </CardContent>
    </Card>
  );
}

function StreakCalendar({ stats }: { stats: StatsSummary | null }) {
  if (!stats?.days) return null;

  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDay = firstDay.getDay();

  const completedDates = new Set(stats.days.filter(d => d.sessionsCompleted > 0).map(d => d.date));

  return (
    <div className="grid grid-cols-7 gap-1">
      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
        <div key={day} className="text-center text-xs font-medium text-space-500 dark:text-space-400 py-1">
          {day}
        </div>
      ))}
      {[...Array(startingDay)].map((_, i) => (
        <div key={i} className="h-8" />
      ))}
      {[...Array(daysInMonth)].map((_, i) => {
        const day = i + 1;
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isCompleted = completedDates.has(dateStr);
        const isToday = day === today.getDate();

        return (
          <div
            key={day}
            className={cn(
              'h-8 w-8 rounded-lg flex items-center justify-center text-sm font-medium transition-colors',
              isToday
                ? 'bg-accent-500 text-white ring-2 ring-accent-500 ring-offset-2 dark:ring-offset-space-900'
                : isCompleted
                ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400'
                : 'text-space-500 dark:text-space-400 hover:bg-space-100 dark:hover:bg-space-800'
            )}
          >
            {day}
          </div>
        );
      })}
    </div>
  );
}

function FocusDistributionChart({
  days,
  bestDaySeconds,
}: {
  days: Array<{ date: string; focusSeconds: number; sessionsCompleted: number }>;
  bestDaySeconds: number;
}) {
  const maxSeconds = bestDaySeconds || 1;

  return (
    <div className="h-full flex items-end justify-between gap-1 px-2">
      {days.map((day) => {
        const height = Math.max((day.focusSeconds / maxSeconds) * 100, day.focusSeconds > 0 ? 4 : 0);
        const isToday = day.date === new Date().toISOString().split('T')[0];

        return (
          <div key={day.date} className="flex-1 flex flex-col items-center gap-1" title={`${formatDate(day.date)}: ${formatDuration(day.focusSeconds)}`}>
            <div
              className={cn(
                'w-full rounded-t transition-all duration-300',
                isToday ? 'bg-accent-500 hover:bg-accent-400' : 'bg-accent-500/60 hover:bg-accent-500'
              )}
              style={{ height: `${height}%`, minHeight: day.focusSeconds > 0 ? '4px' : '0' }}
            />
            <span className={cn('text-xs', isToday ? 'font-medium text-accent-500' : 'text-space-500 dark:text-space-400')}>
              {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
            </span>
          </div>
        );
      })}
    </div>
  );
}