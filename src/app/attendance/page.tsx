'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  Clock,
  QrCode,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  Badge,
  Button,
  Card,
  Input,
  PAGE_SIZE,
  Pagination,
  Select,
  TableSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { useDisciplines } from '@/lib/use-disciplines';
import type { Coach, PaginatedResponse } from '@/types/domain';

interface HistoryCheckInItem {
  id: string;
  checkedInAt: string;
  isToday: boolean;
  allocation?: {
    coach?: { id: string; nameAr: string } | null;
    coachTrack?: { id: string; nameAr: string } | null;
  } | null;
  trainee: {
    id: string;
    fullName: string;
    code: string;
    phone?: string | null;
    discipline?: string;
    coach?: { id: string; nameAr: string } | null;
  };
  subscription: {
    id: string;
    remainingSessions: number;
    totalSessions: number;
    remainingBalance: string;
  };
  recordedBy?: {
    id: string;
    fullName: string;
    fullNameAr?: string | null;
  } | null;
}

type HistoryResponse = PaginatedResponse<HistoryCheckInItem> & {
  from: string;
  to: string;
};

function getCairoTodayYmd(offsetDays = 0): string {
  const d = new Date();
  if (offsetDays !== 0) d.setDate(d.getDate() + offsetDays);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function getCairoMonthBounds(monthOffset = 0): { from: string; to: string } {
  const today = getCairoTodayYmd();
  const [y, m] = today.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1 + monthOffset, 1));
  const end =
    monthOffset === 0
      ? null
      : new Date(Date.UTC(y, m + monthOffset, 0));

  const pad = (n: number) => String(n).padStart(2, '0');
  const from = `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}-01`;
  const to = end
    ? `${end.getUTCFullYear()}-${pad(end.getUTCMonth() + 1)}-${pad(end.getUTCDate())}`
    : today;
  return { from, to };
}

function formatCairoDayDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('ar-EG', {
    timeZone: 'Africa/Cairo',
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatCairoTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AttendanceHistoryPage() {
  const { disciplines, labelOf: disciplineLabel } = useDisciplines(true);

  const [mode, setMode] = useState<'RANGE' | 'SINGLE'>('RANGE');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [singleDate, setSingleDate] = useState('');
  const [search, setSearch] = useState('');
  const [coachId, setCoachId] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const monthBounds = getCairoMonthBounds(0);
    const today = getCairoTodayYmd();
    setFromDate((prev) => prev || monthBounds.from);
    setToDate((prev) => prev || monthBounds.to);
    setSingleDate((prev) => prev || today);
  }, []);

  const effectiveFrom = mode === 'SINGLE' ? singleDate : fromDate;
  const effectiveTo = mode === 'SINGLE' ? singleDate : toDate;

  const { data: coaches = [] } = useQuery({
    queryKey: ['coaches-list'],
    queryFn: async () => {
      const { data } = await apiClient.get<Coach[]>('/coaches');
      return data;
    },
  });

  const { data, isLoading, isFetching } = useQuery({
    queryKey: [
      'checkin-history',
      effectiveFrom,
      effectiveTo,
      search,
      coachId,
      discipline,
      page,
    ],
    queryFn: async () => {
      const { data } = await apiClient.get<HistoryResponse>('/check-ins/history', {
        params: {
          from: effectiveFrom || undefined,
          to: effectiveTo || undefined,
          q: search.trim() || undefined,
          coachId: coachId || undefined,
          discipline: discipline || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      });
      return data;
    },
    enabled: Boolean(effectiveFrom && effectiveTo),
    placeholderData: (prev) => prev,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const applyPreset = (preset: 'TODAY' | 'YESTERDAY' | 'WEEK' | 'THIS_MONTH' | 'LAST_MONTH') => {
    setPage(1);
    if (preset === 'TODAY') {
      const t = getCairoTodayYmd(0);
      setMode('SINGLE');
      setSingleDate(t);
      setFromDate(t);
      setToDate(t);
    } else if (preset === 'YESTERDAY') {
      const y = getCairoTodayYmd(-1);
      setMode('SINGLE');
      setSingleDate(y);
      setFromDate(y);
      setToDate(y);
    } else if (preset === 'WEEK') {
      setMode('RANGE');
      setFromDate(getCairoTodayYmd(-6));
      setToDate(getCairoTodayYmd(0));
    } else if (preset === 'THIS_MONTH') {
      const b = getCairoMonthBounds(0);
      setMode('RANGE');
      setFromDate(b.from);
      setToDate(b.to);
    } else if (preset === 'LAST_MONTH') {
      const b = getCairoMonthBounds(-1);
      setMode('RANGE');
      setFromDate(b.from);
      setToDate(b.to);
    }
  };

  return (
    <DashboardShell
      title="سجل الحضور الشامل"
      subtitle="استعرض سجل الحضور التاريخي للنظام بالكامل حسب اليوم أو الفترة الزمنية"
      actions={
        <Link href="/check-in">
          <Button>
            <QrCode className="h-4 w-4" />
            <span>تسجيل الحضور اليومي</span>
          </Button>
        </Link>
      }
    >
      <div className="space-y-4">
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={mode === 'SINGLE' ? 'primary' : 'outline'}
                onClick={() => {
                  setMode('SINGLE');
                  setPage(1);
                }}
              >
                يوم محدد
              </Button>
              <Button
                size="sm"
                variant={mode === 'RANGE' ? 'primary' : 'outline'}
                onClick={() => {
                  setMode('RANGE');
                  setPage(1);
                }}
              >
                من يوم إلى يوم
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => applyPreset('TODAY')}>
                اليوم
              </Button>
              <Button size="sm" variant="ghost" onClick={() => applyPreset('YESTERDAY')}>
                أمس
              </Button>
              <Button size="sm" variant="ghost" onClick={() => applyPreset('WEEK')}>
                آخر 7 أيام
              </Button>
              <Button size="sm" variant="ghost" onClick={() => applyPreset('THIS_MONTH')}>
                هذا الشهر
              </Button>
              <Button size="sm" variant="ghost" onClick={() => applyPreset('LAST_MONTH')}>
                الشهر الماضي
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            {mode === 'SINGLE' ? (
              <div className="space-y-1">
                <label className="text-xs text-zinc-400">التاريخ</label>
                <DatePicker
                  className="w-full"
                  value={singleDate}
                  onChange={(val) => {
                    setSingleDate(val);
                    setPage(1);
                  }}
                />
              </div>
            ) : (
              <>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">من تاريخ</label>
                  <DatePicker
                    className="w-full"
                    value={fromDate}
                    onChange={(val) => {
                      setFromDate(val);
                      if (toDate && val > toDate) setToDate(val);
                      setPage(1);
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">إلى تاريخ</label>
                  <DatePicker
                    className="w-full"
                    value={toDate}
                    onChange={(val) => {
                      setToDate(val);
                      if (fromDate && val < fromDate) setFromDate(val);
                      setPage(1);
                    }}
                  />
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-xs text-zinc-400">بحث بالمتدرب</label>
              <div className="relative">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-zinc-500" />
                <Input
                  className="pr-9"
                  placeholder="الاسم / الكود / الهاتف"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-zinc-400">الرياضة</label>
              <Select
                value={discipline}
                onChange={(e) => {
                  setDiscipline(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">كل الرياضات</option>
                {disciplines.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.nameAr}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-xs text-zinc-400">الكابتن</label>
              <Select
                value={coachId}
                onChange={(e) => {
                  setCoachId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">كل المدربين</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80 text-xs text-zinc-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-white font-semibold">
                <Users className="h-4 w-4 text-orange-500" />
                إجمالي الحضور في الفترة: {total}
              </span>
              {data?.from && data?.to ? (
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5 text-zinc-500" />
                  {data.from === data.to ? data.from : `${data.from} ← ${data.to}`}
                </span>
              ) : null}
              {isFetching && !isLoading ? (
                <span className="text-orange-400">جاري التحديث...</span>
              ) : null}
            </div>

            {(search || coachId || discipline) ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch('');
                  setCoachId('');
                  setDiscipline('');
                  setPage(1);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>مسح الفلاتر</span>
              </Button>
            ) : null}
          </div>
        </Card>

        <Card className="space-y-3">
          {isLoading ? (
            <TableSkeleton rows={8} cols={6} />
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 py-12 text-center text-sm text-zinc-500">
              لا توجد سجلات حضور مطابقة للفترة أو الفلاتر المحددة.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-right">
                  <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                    <tr>
                      <th className="py-2.5 px-2">اليوم والتاريخ</th>
                      <th className="py-2.5 px-2">الساعة</th>
                      <th className="py-2.5 px-2">المتدرب</th>
                      <th className="py-2.5 px-2">الرياضة</th>
                      <th className="py-2.5 px-2">الكابتن</th>
                      <th className="py-2.5 px-2">المتبقي بعد الحصة</th>
                      <th className="py-2.5 px-2">سُجل بواسطة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {items.map((r) => {
                      const coachName = r.allocation?.coach
                        ? r.allocation.coach.nameAr
                        : r.trainee.coach
                          ? r.trainee.coach.nameAr
                          : 'أكاديمية مباشر';
                      const recordedName =
                        r.recordedBy?.fullNameAr || r.recordedBy?.fullName || '—';
                      return (
                        <tr key={r.id} className="hover:bg-zinc-900/40">
                          <td className="py-2.5 px-2 whitespace-nowrap text-zinc-200">
                            <div className="flex items-center gap-1.5">
                              <span>{formatCairoDayDate(r.checkedInAt)}</span>
                              {r.isToday ? <Badge tone="success">اليوم</Badge> : null}
                            </div>
                          </td>
                          <td className="py-2.5 px-2 whitespace-nowrap text-zinc-300">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-orange-400" />
                              {formatCairoTime(r.checkedInAt)}
                            </span>
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-white">
                                {r.trainee.fullName}
                              </span>
                              <Badge tone="info">{r.trainee.code}</Badge>
                            </div>
                          </td>
                          <td className="py-2.5 px-2">
                            <Badge>{disciplineLabel(r.trainee.discipline)}</Badge>
                          </td>
                          <td className="py-2.5 px-2 text-zinc-200">{coachName}</td>
                          <td className="py-2.5 px-2">
                            <Badge tone="success">
                              {r.subscription.remainingSessions} حصص
                            </Badge>
                          </td>
                          <td className="py-2.5 px-2 text-xs text-zinc-400">
                            {recordedName}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <Pagination
                page={page}
                totalItems={total}
                onPageChange={setPage}
              />
            </>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
