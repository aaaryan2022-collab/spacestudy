'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Cog6ToothIcon, UserCircleIcon, ArrowRightOnRectangleIcon, Bars3Icon } from '@heroicons/react/24/outline';
import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/lib/utils';

interface HeaderProps {
  onMenuClick: () => void;
  user?: {
    displayName: string;
    username: string;
    avatarUrl?: string | null;
  } | null;
}

export function Header({ onMenuClick, user }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close the avatar dropdown on Escape and on outside click.
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mobileMenuOpen]);

  return (
    <header className="fixed top-0 right-0 left-0 z-30 h-16 bg-white/80 dark:bg-space-950/80 backdrop-blur-lg border-b border-space-200 dark:border-space-700 lg:left-64">
      <div className="flex h-full items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="lg:hidden rounded-lg p-2 text-space-500 hover:bg-space-100 dark:hover:bg-space-800"
            onClick={onMenuClick}
            aria-label="Open menu"
          >
            <Bars3Icon className="h-6 w-6" />
          </button>

          <div className="hidden lg:flex lg:items-center lg:gap-6">
            <Link href="/dashboard" className="text-sm font-medium text-space-600 hover:text-space-900 dark:text-space-400 dark:hover:text-white">
              Dashboard
            </Link>
            <Link href="/dashboard/spaceship" className="text-sm font-medium text-space-600 hover:text-space-900 dark:text-space-400 dark:hover:text-white">
              Spaceship
            </Link>
            <Link href="/dashboard/stats" className="text-sm font-medium text-space-600 hover:text-space-900 dark:text-space-400 dark:hover:text-white">
              Statistics
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                className="flex items-center gap-2 rounded-lg p-1 hover:bg-space-100 dark:hover:bg-space-800"
                onClick={() => setMobileMenuOpen((open) => !open)}
                aria-expanded={mobileMenuOpen}
                aria-haspopup="true"
              >
                <Avatar src={user.avatarUrl} fallback={user.displayName} size="sm" />
                <span className="hidden sm:block text-sm font-medium text-space-900 dark:text-white">
                  {user.displayName}
                </span>
              </button>

              {mobileMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-48 rounded-lg border border-space-200 bg-white py-1 shadow-lg dark:border-space-700 dark:bg-space-900 animate-in"
                  role="menu"
                >
                  <Link
                    href="/dashboard/profile"
                    role="menuitem"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-space-700 hover:bg-space-50 dark:text-space-300 dark:hover:bg-space-800"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <UserCircleIcon className="h-5 w-5" />
                    Profile
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    role="menuitem"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-space-700 hover:bg-space-50 dark:text-space-300 dark:hover:bg-space-800"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Cog6ToothIcon className="h-5 w-5" />
                    Settings
                  </Link>
                  <hr className="my-1 border-space-200 dark:border-space-700" />
                  <a
                    href="/api/auth/logout"
                    role="menuitem"
                    className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <ArrowRightOnRectangleIcon className="h-5 w-5" />
                    Sign Out
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login" className="hidden sm:block rounded-lg px-4 py-2 text-sm font-medium text-space-600 hover:text-space-900 dark:text-space-400 dark:hover:text-white">
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-accent-500 px-4 py-2 text-sm font-medium text-white hover:bg-accent-600"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
