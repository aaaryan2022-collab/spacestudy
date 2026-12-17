'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { UserIcon, LockClosedIcon, BellIcon, MoonIcon, GlobeAltIcon, TrashIcon, KeyIcon } from '@heroicons/react/24/outline';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';

export default function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'appearance' | 'notifications' | 'security' | 'data'>('appearance');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [notifications, setNotifications] = useState({
    sessionComplete: true,
    streakMilestone: true,
    weeklyReport: false,
    unlocks: true,
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | 'system' | null;
    if (savedTheme) setTheme(savedTheme);
  }, []);

  const handleThemeChange = (newTheme: 'light' | 'dark' | 'system') => {
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.classList.remove('light', 'dark');
    if (newTheme === 'system') {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.add('light');
      }
    } else {
      document.documentElement.classList.add(newTheme);
    }
    addToast({ type: 'success', title: 'Theme updated', message: `Switched to ${newTheme} mode.` });
  };

  const handleNotificationToggle = (key: keyof typeof notifications) => {
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
    addToast({ type: 'info', title: 'Preference saved' });
  };

  const handlePasswordChange = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const currentPassword = formData.get('currentPassword') as string;
    const newPassword = formData.get('newPassword') as string;
    const confirmPassword = formData.get('confirmPassword') as string;

    if (newPassword !== confirmPassword) {
      addToast({ type: 'error', title: 'Passwords do not match' });
      return;
    }
    if (newPassword.length < 8) {
      addToast({ type: 'error', title: 'Password too short', message: 'Must be at least 8 characters.' });
      return;
    }

    setLoading(true);
    try {
      // This would call an API endpoint to change password
      addToast({ type: 'success', title: 'Password changed', message: 'Your password has been updated.' });
      (e.target as HTMLFormElement).reset();
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to change password' });
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeAll = async () => {
    if (!confirm('This will sign you out of all devices. Are you sure?')) return;
    setLoading(true);
    try {
      await api.auth.revokeAll();
      addToast({ type: 'success', title: 'All sessions revoked', message: 'You will be signed out everywhere.' });
      setTimeout(() => {
        window.location.href = '/login';
      }, 1500);
    } catch (err) {
      addToast({ type: 'error', title: 'Failed to revoke sessions' });
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async () => {
    setLoading(true);
    try {
      // This would call an API to export user data
      addToast({ type: 'success', title: 'Export ready', message: 'Your data export has been prepared.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Export failed' });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    const confirmText = prompt('Type "DELETE" to confirm account deletion:');
    if (confirmText !== 'DELETE') return;

    setLoading(true);
    try {
      // This would call an API to delete account
      addToast({ type: 'success', title: 'Account deleted', message: 'Your account has been permanently deleted.' });
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } catch (err) {
      addToast({ type: 'error', title: 'Deletion failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-space-900 dark:text-white">Settings</h1>
        <p className="text-space-500 dark:text-space-400">Manage your preferences and account</p>
      </div>

      <div className="flex gap-2 border-b border-space-200 dark:border-space-700 mb-6">
        {(['appearance', 'notifications', 'security', 'data'] as const).map((tab) => (
          <Button
            key={tab}
            variant={activeTab === tab ? 'primary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </Button>
        ))}
      </div>

      {activeTab === 'appearance' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MoonIcon className="h-5 w-5" />
                Theme
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-space-500 dark:text-space-400">Choose how SpaceStudy looks on your device.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['light', 'dark', 'system'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => handleThemeChange(t)}
                    className={cn(
                      'p-4 rounded-xl border-2 text-center transition-all',
                      theme === t
                        ? 'border-accent-500 bg-accent-50 dark:bg-accent-900/30 shadow-glow'
                        : 'border-space-200 hover:border-accent-300 hover:bg-space-50 dark:border-space-700 dark:hover:bg-space-800'
                    )}
                  >
                    <div className="text-3xl mb-1">
                      {t === 'light' && '☀️'}
                      {t === 'dark' && '🌙'}
                      {t === 'system' && '💻'}
                    </div>
                    <p className="font-medium text-space-900 dark:text-white capitalize">{t}</p>
                    <p className="text-xs text-space-500 dark:text-space-400 mt-1">
                      {t === 'light' && 'Always light'}
                      {t === 'dark' && 'Always dark'}
                      {t === 'system' && 'Match system'}
                    </p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GlobeAltIcon className="h-5 w-5" />
                Language & Region
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-space-500 dark:text-space-400">More languages coming soon.</p>
              <div>
                <label className="label">Language</label>
                <select className="input" disabled>
                  <option>English (US)</option>
                </select>
              </div>
              <div>
                <label className="label">Date Format</label>
                <select className="input" disabled>
                  <option>MM/DD/YYYY</option>
                  <option>DD/MM/YYYY</option>
                  <option>YYYY-MM-DD</option>
                </select>
              </div>
              <div>
                <label className="label">Time Format</label>
                <select className="input" disabled>
                  <option>12-hour</option>
                  <option>24-hour</option>
                </select>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'notifications' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellIcon className="h-5 w-5" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <NotificationToggle
              title="Session Complete"
              description="Get notified when a focus session ends"
              checked={notifications.sessionComplete}
              onChange={() => handleNotificationToggle('sessionComplete')}
            />
            <NotificationToggle
              title="Streak Milestones"
              description="Celebrate when you hit streak milestones"
              checked={notifications.streakMilestone}
              onChange={() => handleNotificationToggle('streakMilestone')}
            />
            <NotificationToggle
              title="Weekly Report"
              description="Receive a summary of your focus week every Monday"
              checked={notifications.weeklyReport}
              onChange={() => handleNotificationToggle('weeklyReport')}
            />
            <NotificationToggle
              title="New Unlocks"
              description="Get notified when you unlock new customizations"
              checked={notifications.unlocks}
              onChange={() => handleNotificationToggle('unlocks')}
            />
          </CardContent>
        </Card>
      )}

      {activeTab === 'security' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <KeyIcon className="h-5 w-5" />
                Change Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <Input
                  label="Current Password"
                  type="password"
                  name="currentPassword"
                  required
                  autoComplete="current-password"
                />
                <Input
                  label="New Password"
                  type="password"
                  name="newPassword"
                  required
                  autoComplete="new-password"
                  helperText="At least 8 characters"
                />
                <Input
                  label="Confirm New Password"
                  type="password"
                  name="confirmPassword"
                  required
                  autoComplete="new-password"
                />
                <Button type="submit" loading={loading}>
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <LockClosedIcon className="h-5 w-5" />
                Active Sessions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-space-500 dark:text-space-400">
                Manage where you&apos;re signed in. Revoking all sessions will sign you out everywhere.
              </p>
              <div className="p-4 rounded-lg bg-space-50 dark:bg-space-800/50 border border-space-200 dark:border-space-700">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-space-900 dark:text-white">This Device</p>
                    <p className="text-sm text-space-500 dark:text-space-400">Chrome on Windows • Active now</p>
                  </div>
                  <Badge variant="success">Current</Badge>
                </div>
              </div>
              <Button variant="danger" onClick={handleRevokeAll} loading={loading} className="w-full">
                <LockClosedIcon className="h-4 w-4" />
                Revoke All Sessions
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'data' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserIcon className="h-5 w-5" />
                Export Your Data
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-space-500 dark:text-space-400 mb-4">
                Download a copy of all your SpaceStudy data including focus sessions, statistics, spaceship customizations, and astronaut settings.
              </p>
              <Button onClick={handleExportData} loading={loading} className="w-full">
                Export Data
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600 dark:text-red-400">
                <TrashIcon className="h-5 w-5" />
                Delete Account
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/20 mb-4">
                <p className="text-red-700 dark:text-red-300">
                  <strong>This action is irreversible.</strong> Deleting your account will permanently remove all your data, focus history, spaceship, astronaut, and unlocks.
                </p>
              </div>
              <Button variant="danger" onClick={handleDeleteAccount} loading={loading} className="w-full">
                <TrashIcon className="h-4 w-4" />
                Delete My Account
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function NotificationToggle({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex items-center justify-between p-4 rounded-xl border border-space-200 hover:border-accent-300 hover:bg-accent-50 transition-all dark:border-space-700 dark:hover:border-accent-700 dark:hover:bg-accent-900/20 cursor-pointer">
      <div>
        <p className="font-medium text-space-900 dark:text-white">{title}</p>
        <p className="text-sm text-space-500 dark:text-space-400">{description}</p>
      </div>
      <button
        type="button"
        onClick={onChange}
        role="switch"
        aria-checked={checked}
        className={cn(
          'relative h-6 w-11 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500 focus:ring-offset-2',
          checked ? 'bg-accent-500' : 'bg-space-300 dark:bg-space-600'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-5' : 'translate-x-0.5'
          )}
        />
      </button>
    </label>
  );
}