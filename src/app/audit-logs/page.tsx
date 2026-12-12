'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard-shell';
import { Badge, Card, ListSkeleton } from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr } from '@/lib/formatters';

interface AuditItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  createdAt: string;
  user?: { fullNameAr?: string; fullName: string; email: string } | null;
}

export default function AuditLogsPage() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => {
      const { data } = await apiClient.get<AuditItem[]>('/audit-logs');
      return data;
    },
  });

  return (
    <DashboardShell
      title="سجل العمليات (Audit Log)"
      subtitle="تتبع كافة التعديلات المالية والإدارية وتغييرات المحتوى"
    >
      <Card className="space-y-2">
        {isLoading ? (
          <ListSkeleton count={5} />
        ) : logs.length === 0 ? (
          <p className="text-sm text-zinc-400 text-center py-6">
            لا توجد سجلات بعد.
          </p>
        ) : (
          logs.map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-xs"
            >
              <div className="flex items-center gap-2">
                <Badge tone="info">{log.action}</Badge>
                <span className="text-white font-medium">
                  {log.entityType} ({log.entityId})
                </span>
              </div>
              <div className="text-zinc-400">
                {log.user?.fullNameAr || log.user?.email || 'النظام'} •{' '}
                {formatDateAr(log.createdAt)}
              </div>
            </div>
          ))
        )}
      </Card>
    </DashboardShell>
  );
}
