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

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Kolkata',
  'Asia/Dubai',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();
  const { addToast } = useToast();
  const [formData, setFormData] = useState({
    email: '',
    username: '',
    password: '',
    confirmPassword: '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const validateField = (name: string, value: string): string => {
    switch (name) {
      case 'email':
        if (!value) return 'Email is required';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Invalid email format';
        return '';
      case 'username':
        if (!value) return 'Username is required';
        if (value.length < 3 || value.length > 20) return 'Username must be 3-20 characters';
        if (!/^[a-z0-9_]+$/.test(value)) return 'Only lowercase letters, numbers, and underscores';
        return '';
      case 'password':
        if (!value) return 'Password is required';
        if (value.length < 8) return 'Password must be at least 8 characters';
        if (value.length > 128) return 'Password too long';
        return '';
      case 'confirmPassword':
        if (!value) return 'Please confirm your password';
        if (value !== formData.password) return 'Passwords do not match';
        return '';
      case 'timezone':
        if (!value) return 'Timezone is required';
        return '';
      default:
        return '';
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: Record<string, string> = {};
    Object.keys(formData).forEach((key) => {
      const error = validateField(key, formData[key as keyof typeof formData]);
      if (error) newErrors[key] = error;
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    try {
      await register({
        email: formData.email,
        username: formData.username,
        password: formData.password,
        timezone: formData.timezone,
      });
      addToast({ type: 'success', title: 'Account created!', message: 'Welcome to SpaceStudy.' });
      router.push('/dashboard');
      router.refresh();
    } catch (err: unknown) {
      const apiError = err as { code?: string; message?: string };
      if (apiError.code === 'CONFLICT') {
        if (apiError.message?.includes('email')) {
          setErrors({ email: 'This email is already registered' });
        } else {
          setErrors({ username: 'This username is already taken' });
        }
      } else if (apiError.code === 'UNSUPPORTED_TIMEZONE') {
        setErrors({ timezone: 'Invalid timezone selected' });
      } else if (apiError.code === 'RATE_LIMITED') {
        addToast({ type: 'error', title: 'Too many attempts', message: 'Please try again later.' });
      } else {
        addToast({ type: 'error', title: 'Registration failed', message: apiError.message ?? 'Please try again.' });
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
          <h1 className="text-3xl font-bold text-space-900 dark:text-white">Create your account</h1>
          <p className="mt-2 text-space-500 dark:text-space-400">Start your focus journey among the stars</p>
        </div>

        <Card className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
              required
              autoComplete="email"
              error={errors.email}
              disabled={loading}
            />

            <Input
              label="Username"
              name="username"
              type="text"
              value={formData.username}
              onChange={handleChange}
              placeholder="pilot_123"
              required
              autoComplete="username"
              error={errors.username}
              helperText="3-20 characters, lowercase, numbers, underscores only"
              disabled={loading}
            />

            <Input
              label="Password"
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              error={errors.password}
              helperText="At least 8 characters"
              disabled={loading}
            />

            <Input
              label="Confirm Password"
              name="confirmPassword"
              type="password"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="••••••••"
              required
              autoComplete="new-password"
              error={errors.confirmPassword}
              disabled={loading}
            />

            <div>
              <label htmlFor="timezone" className="block text-sm font-medium text-space-700 dark:text-space-300 mb-1.5">
                Timezone
              </label>
              <select
                id="timezone"
                name="timezone"
                value={formData.timezone}
                onChange={handleChange}
                className={`
                  w-full rounded-lg px-4 py-2.5 text-sm text-space-900
                  focus:outline-none focus:ring-2 focus:ring-accent-500/20 transition-all duration-200
                  ${errors.timezone
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-space-300 bg-white focus:border-accent-500 dark:border-space-600 dark:bg-space-800 dark:text-space-100'
                  }
                `}
                disabled={loading}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
              {errors.timezone && (
                <p className="mt-1.5 text-sm text-red-500" role="alert">{errors.timezone}</p>
              )}
            </div>

            <Button type="submit" className="w-full" size="lg" loading={loading}>
              Create Account
            </Button>
          </form>

          <p className="text-center text-sm text-space-500 dark:text-space-400">
            Already have an account?{' '}
            <Link href="/login" className="text-accent-500 hover:text-accent-600 font-medium">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}