'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/dashboard-shell';
import { Badge, Card, ListSkeleton, Select } from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr } from '@/lib/formatters';
import type { BookingRequest, BookingStatus } from '@/types/domain';

const STATUS_LABELS: Record<BookingStatus, string> = {
  NEW: 'جديد',
  CONTACTED: 'تم التواصل',
  SCHEDULED: 'تم تحديد موعد',
  CONVERTED: 'تحول لاشتراك',
  CANCELLED: 'ملغي',
};

export default function BookingsPage() {
  const qc = useQueryClient();

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings'],
    queryFn: async () => {
      const { data } = await apiClient.get<BookingRequest[]>('/bookings');
      return data;
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: BookingStatus }) => {
      await apiClient.patch(`/bookings/${id}/status`, { status });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bookings'] }),
  });

  return (
    <DashboardShell
      title="طلبات الحجز من الموقع"
      subtitle="متابعة طلبات الحصة التجريبية المجانية والتدريب الخاص 1-on-1"
    >
      <Card className="space-y-3">
        {isLoading ? (
          <ListSkeleton count={4} />
        ) : bookings.length === 0 ? (
          <p className="text-sm text-zinc-400 text-center py-6">
            لا توجد حجوزات حتى الآن.
          </p>
        ) : (
          bookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-white">{b.athleteName}</span>
                  <Badge tone={b.mode === 'PRIVATE' ? 'warning' : 'info'}>
                    {b.mode === 'PRIVATE' ? 'تدريب خاص 1-on-1' : 'حصة تجريبية'}
                  </Badge>
                  <Badge
                    tone={
                      b.status === 'NEW'
                        ? 'danger'
                        : b.status === 'CONVERTED'
                          ? 'success'
                          : 'default'
                    }
                  >
                    {STATUS_LABELS[b.status]}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-400">
                  {b.phone} • {b.programLabel} • {formatDateAr(b.createdAt)}
                </p>
                {b.notes ? (
                  <p className="text-xs text-zinc-300">ملاحظات: {b.notes}</p>
                ) : null}
              </div>

              <Select
                className="w-44"
                value={b.status}
                onChange={(e) =>
                  updateStatus.mutate({
                    id: b.id,
                    status: e.target.value as BookingStatus,
                  })
                }
              >
                {Object.entries(STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>
          ))
        )}
      </Card>
    </DashboardShell>
  );
}
