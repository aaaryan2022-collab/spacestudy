'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { HomeIcon, RocketLaunchIcon, ChartBarIcon, Cog6ToothIcon, UserCircleIcon, ArrowRightOnRectangleIcon, XMarkIcon, ClockIcon, UsersIcon } from '@heroicons/react/24/outline';
import { cn } from '@/lib/utils';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
  { name: 'Spaceship', href: '/dashboard/spaceship', icon: RocketLaunchIcon },
  { name: 'Focus', href: '/dashboard/focus', icon: ClockIcon },
  { name: 'Room', href: '/game', icon: UsersIcon },
  { name: 'Statistics', href: '/dashboard/stats', icon: ChartBarIcon },
  { name: 'Profile', href: '/dashboard/profile', icon: UserCircleIcon },
  { name: 'Settings', href: '/dashboard/settings', icon: Cog6ToothIcon },
];

export function Sidebar({ className = '', onClose }: { className?: string; onClose?: () => void }) {
  const pathname = usePathname();

  return (
    <aside className={cn('fixed inset-y-0 left-0 z-40 w-64 transform bg-white dark:bg-space-900 border-r border-space-200 dark:border-space-700 transition-transform duration-200 ease-in-out lg:translate-x-0', className)} aria-label="Primary">
      <div className="flex h-16 items-center justify-between px-6 border-b border-space-200 dark:border-space-700">
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-accent-500 to-amber-500 flex items-center justify-center">
            <RocketLaunchIcon className="h-5 w-5 text-white" />
          </div>
          <span className="font-display text-xl font-bold text-space-900 dark:text-white">SpaceStudy</span>
        </Link>
        {onClose && (
          <button
            type="button"
            className="lg:hidden rounded-lg p-2 text-space-500 hover:bg-space-100 dark:hover:bg-space-800"
            onClick={onClose}
            aria-label="Close menu"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-4 space-y-1" aria-label="Main navigation">
        {navigation.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-accent-50 text-accent-600 dark:bg-accent-900/30 dark:text-accent-400'
                  : 'text-space-600 hover:bg-space-100 hover:text-space-900 dark:text-space-400 dark:hover:bg-space-800 dark:hover:text-space-100'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-space-200 p-4 dark:border-space-700">
        <Link
          href="/api/auth/logout"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition-colors dark:text-red-400 dark:hover:bg-red-900/30"
        >
          <ArrowRightOnRectangleIcon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
          Sign Out
        </Link>
      </div>
    </aside>
  );
}