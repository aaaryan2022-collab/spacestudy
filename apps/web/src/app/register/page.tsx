'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { RocketLaunchIcon } from '@heroicons/react/24/outline';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';

export default function RegisterPage() {
  const { register, user } = useAuth();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setSubmitting(true);
      setError(null);
      try {
        await register!({
          email,
          username,
          password,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        });
        // Redirect to login on success
        window.location.href = '/login';
      } catch (err: any) {
        setError(err.message || 'Registration failed. Please try again.');
      } finally {
        setSubmitting(false);
      }
    },
    [email, username, password, register],
  );

  if (user) {
    window.location.href = '/dashboard';
    return null;
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-space-950 dark:bg-space-5 py-12 px-4 sm:px-6">
      <div className="w-full max-w-md space-y-6">
        <Card className="p-8 space-y-4">
          <CardHeader className="p-0">
            <div className="flex items-center justify-between">
              <RocketLaunchIcon className="h-6 w-6 text-space-400 dark:text:text-600" />
              <h2 className="text-xl font-bold text-space-900 dark:text-white">
                Create your study account
              </h2>
            </div>
          </CardHeader>

          {error && (
            <CardContent>
              <ExclamationTriangleIcon className="h-5 w-5 text-red-500 dark:text-red-400" />
              <p className="mt-1 text-sm text-space-500 dark:text-space-400">{error}</p>
            </CardContent>
          )}

          <CardContent>
            <form
              onSubmit={handleSubmit}
              className="space-y-4"
              noValidate
            >
              <Input
                type="email"
                placeholder="pilot@spacestudy.dev"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                required
                className="space-y-2"
                label="Email address"
                helperText="We'll never share your email"
              />

              <Input
                type="text"
                placeholder="pilot"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={submitting}
                required
                className="space-y-2"
                label="Username"
                helperText="Choose a display name"
              />

              <Input
                type="password"
                placeholder="••••••••••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting}
                required
                className="space-y-2"
                label="Password"
                helperText="Minimum 8 characters"
              />

              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? (
                  <span className="flex items-center justify-center">
                    <span className="animate-spin h-4 w-4 mr-2" />
                    Creating account...
                  </span>
                ) : (
                  'Create account'
                )}
              </Button>

              <div className="text-center text-sm text-space-500 dark:text-space-400">
                <a href="/login" className="underline hover:underline-opacity-50">
                  Already have an account? Sign in
                </a>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
