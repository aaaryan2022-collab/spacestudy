'use client';

import { DashboardLayout } from '@/components/layout/DashboardLayout';

export default function DashboardLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout
      user={{
        displayName: 'Pilot',
        username: 'pilot',
        avatarUrl: null,
      }}
    >
      {children}
    </DashboardLayout>
  );
}