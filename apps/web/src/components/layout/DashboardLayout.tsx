'use client';

import { useState } from 'react';
import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: ReactNode;
  user?: {
    displayName: string;
    username: string;
    avatarUrl?: string | null;
  } | null;
}

export function DashboardLayout({ children, user }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-space-50 dark:bg-space-950">
      <Sidebar className={cn(sidebarOpen ? 'translate-x-0' : '-translate-x-full')} />
      <div className={cn('lg:pl-64 transition-all duration-200', sidebarOpen ? 'lg:pl-64' : '')}>
        <Header onMenuClick={() => setSidebarOpen(true)} user={user} />
        <main className="pt-16 lg:pt-16 min-h-screen">
          <div className="p-4 lg:p-6 xl:p-8">
            {children}
          </div>
        </main>
      </div>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
    </div>
  );
}