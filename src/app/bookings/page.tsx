'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  Input,
  ListSkeleton,
  PAGE_SIZE,
  Pagination,
  Select,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr } from '@/lib/formatters';
import { useDisciplines } from '@/lib/use-disciplines';
import type { BookingRequest, BookingStatus, PaginatedResponse } from '@/types/domain';

const STATUS_LABELS: Record<BookingStatus, string> = {
  NEW: 'جديد',
  CONTACTED: 'تم التواصل',
  SCHEDULED: 'تم تحديد موعد',
  CONVERTED: 'تحول لاشتراك',
  CANCELLED: 'ملغي',
};

export default function BookingsPage() {
  const qc = useQueryClient();
  const { labelOf: disciplineLabel } = useDisciplines(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['bookings', page, search, statusFilter],
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<BookingRequest>>(
        '/bookings',
        {
          params: {
            page,
            pageSize: PAGE_SIZE,
            ...(search.trim() ? { q: search.trim() } : {}),
            ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
          },
        },
      );
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const bookings = data?.items ?? [];
  const totalBookings = data?.total ?? 0;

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
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="h-4 w-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              className="pr-10"
              placeholder="ابحث بالاسم أو الهاتف أو البرنامج..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            className="w-44"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as BookingStatus | 'ALL');
              setPage(1);
            }}
          >
            <option value="ALL">كل الحالات</option>
            {Object.entries(STATUS_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </Select>
          {(search || statusFilter !== 'ALL') ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch('');
                setStatusFilter('ALL');
                setPage(1);
              }}
            >
              إعادة ضبط
            </Button>
          ) : null}
        </div>

        {isLoading ? (
          <ListSkeleton count={4} />
        ) : bookings.length === 0 ? (
          <p className="text-sm text-zinc-400 text-center py-6">
            لا توجد حجوزات مطابقة حالياً.
          </p>
        ) : (
          <>
            <div className="space-y-3">
              {bookings.map((b) => (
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
                  {b.program?.discipline ? (
                    <Badge tone="info">
                      {disciplineLabel(b.program.discipline)}
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs text-zinc-400">
                  {b.phone} • {b.programLabel} • {formatDateAr(b.createdAt)}
                </p>
                {b.notes ? (
                  <p className="text-xs text-zinc-300">ملاحظات: {b.notes}</p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                {updateStatus.isPending &&
                updateStatus.variables?.id === b.id ? (
                  <span className="text-xs text-orange-400">جاري التحديث...</span>
                ) : null}
                <Select
                  className="w-44"
                  disabled={updateStatus.isPending}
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
            </div>
              ))}
            </div>
            <Pagination
              page={page}
              totalItems={totalBookings}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </DashboardShell>
  );
}
