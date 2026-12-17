'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { RocketLaunchIcon } from '@heroicons/react/24/outline';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { addToast } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      addToast({ type: 'success', title: 'Welcome back!', message: 'You have been signed in.' });
      router.push('/dashboard');
      router.refresh();
    } catch (err: unknown) {
      const apiError = err as { code?: string; message?: string };
      if (apiError.code === 'INVALID_CREDENTIALS') {
        setError('Invalid email or password');
      } else if (apiError.code === 'RATE_LIMITED') {
        setError('Too many attempts. Please try again later.');
      } else {
        setError(apiError.message ?? 'Something went wrong. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-space-50 dark:bg-space-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-accent-500 to-amber-500 flex items-center justify-center">
              <RocketLaunchIcon className="h-6 w-6 text-white" />
            </div>
            <span className="font-display text-2xl font-bold text-space-900 dark:text-white">SpaceStudy</span>
          </Link>
          <h1 className="text-3xl font-bold text-space-900 dark:text-white">Welcome back</h1>
          <p className="mt-2 text-space-500 dark:text-space-400">Sign in to continue your journey</p>
        </div>

        <Card className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-red-600 text-sm dark:bg-red-900/30 dark:text-red-400" role="alert">
                {error}
              </div>
            )}

            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
              disabled={loading}
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              autoComplete="current-password"
              disabled={loading}
            />

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Sign In
            </Button>
          </form>

          <p className="text-center text-sm text-space-500 dark:text-space-400">
            Don&apos;t have an account?{' '}
            <Link href="/register" className="text-accent-500 hover:text-accent-600 font-medium">
              Create one
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}