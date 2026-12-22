'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  Search,
  Undo2,
  UserCheck,
  Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  ConfirmModal,
  Input,
  ListSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatEgp, hasPermission } from '@/lib/formatters';
import { useAuth } from '@/components/providers';
import { useDisciplines } from '@/lib/use-disciplines';
import type { Trainee } from '@/types/domain';

interface TodayCheckInItem {
  id: string;
  checkedInAt: string;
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

interface TodayCheckInsResponse {
  date: string;
  totalCount: number;
  items: TodayCheckInItem[];
}

function formatCairoTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatCairoFullDate(ymd: string): string {
  if (!ymd) return '';
  return new Date(`${ymd}T12:00:00`).toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function CheckInPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canUndo = hasPermission(user, 'checkin:create');
  const { labelOf: disciplineLabel } = useDisciplines(true);
  const [query, setQuery] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [undoTarget, setUndoTarget] = useState<TodayCheckInItem | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    alerts?: { hasUnpaidBalance: boolean; remainingBalance: number; lowSessions: boolean };
  } | null>(null);

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const { data: results = [], isFetching: searchFetching } = useQuery({
    queryKey: ['checkin-search', query],
    queryFn: async () => {
      if (!query.trim()) return [];
      const { data } = await apiClient.get<Trainee[]>('/check-ins/search', {
        params: { q: query },
      });
      return data;
    },
    enabled: query.trim().length >= 1,
    staleTime: 10_000,
  });

  const { data: todayData, isLoading: todayLoading } = useQuery({
    queryKey: ['checkin-today'],
    queryFn: async () => {
      const { data } = await apiClient.get<TodayCheckInsResponse>('/check-ins/today');
      return data;
    },
    refetchInterval: 60_000,
  });

  const todayItems = todayData?.items ?? [];
  const todayCount = todayData?.totalCount ?? 0;

  const checkInMutation = useMutation({
    mutationFn: async ({
      identifier,
      allocationId,
    }: {
      identifier: string;
      allocationId?: string;
    }) => {
      setActiveId(allocationId ?? identifier);
      const { data } = await apiClient.post('/check-ins', {
        identifier,
        ...(allocationId ? { allocationId } : {}),
      });
      return data;
    },
    onSuccess: (data) => {
      const coachNote = data.deductedFromCoach?.nameAr
        ? ` (خصم من ${data.deductedFromCoach.nameAr})`
        : '';
      const msg = `تم تسجيل حضور ${data.trainee.fullName}${coachNote} — المتبقي ${data.subscription.remainingSessions} حصص`;
      setFeedback({
        type: 'success',
        message: msg,
        alerts: data.alerts,
      });
      showToast('success', msg);
      setQrCode('');
      queryClient.invalidateQueries({ queryKey: ['checkin-today'] });
      queryClient.invalidateQueries({ queryKey: ['checkin-history'] });
      queryClient.invalidateQueries({ queryKey: ['checkin-search'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'تعذر تسجيل الحضور';
      setFeedback({ type: 'error', message: msg });
      showToast('error', msg);
    },
    onSettled: () => {
      setActiveId(null);
    },
  });

  const undoMutation = useMutation({
    mutationFn: async (checkInId: string) => {
      const { data } = await apiClient.delete<{
        undone: boolean;
        traineeName: string;
        remainingSessions: number;
      }>(`/check-ins/${checkInId}`);
      return data;
    },
    onSuccess: (data) => {
      const msg = `تم إلغاء حضور ${data.traineeName} وإرجاع الحصة (المتبقي الآن ${data.remainingSessions} حصص)`;
      setFeedback({ type: 'success', message: msg });
      showToast('success', msg);
      setUndoTarget(null);
      queryClient.invalidateQueries({ queryKey: ['checkin-today'] });
      queryClient.invalidateQueries({ queryKey: ['checkin-history'] });
      queryClient.invalidateQueries({ queryKey: ['checkin-search'] });
      queryClient.invalidateQueries({ queryKey: ['trainees'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'تعذر إلغاء الحضور';
      showToast('error', msg);
      setUndoTarget(null);
    },
  });

  return (
    <DashboardShell
      title="تسجيل الحضور اليومي (Check-in)"
      subtitle="امسح كود QR أو ابحث بالاسم / رقم الهاتف — كشف اليوم يتجدد تلقائياً الساعة 12 منتصف الليل"
      actions={
        <Link href="/attendance">
          <Button variant="outline">
            <CalendarDays className="h-4 w-4" />
            <span>سجل الحضور الشامل</span>
          </Button>
        </Link>
      }
    >
      {toast ? (
        <div
          className={`fixed bottom-5 left-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold shadow-2xl transition-all ${
            toast.type === 'success'
              ? 'border-emerald-700 bg-emerald-950/95 text-emerald-200'
              : 'border-rose-700 bg-rose-950/95 text-rose-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-4">
          <h2 className="font-bold text-white flex items-center gap-2">
            <QrCode className="h-5 w-5 text-orange-500" />
            <span>مسح QR أو إدخال الكود مباشرة</span>
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qrCode.trim()) checkInMutation.mutate({ identifier: qrCode.trim() });
            }}
            className="flex gap-2"
          >
            <Input
              autoFocus
              placeholder="مثال: UFA-104250 أو رقم الموبايل"
              value={qrCode}
              onChange={(e) => setQrCode(e.target.value)}
            />
            <Button type="submit" disabled={checkInMutation.isPending || !qrCode.trim()}>
              {checkInMutation.isPending && activeId === qrCode.trim() ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>جاري التسجيل...</span>
                </>
              ) : (
                <span>خصم حصة</span>
              )}
            </Button>
          </form>

          {feedback ? (
            <div
              className={`rounded-lg border p-3 text-sm space-y-1 ${
                feedback.type === 'success'
                  ? 'border-emerald-800 bg-emerald-950/60 text-emerald-200'
                  : 'border-rose-800 bg-rose-950/60 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <span>{feedback.message}</span>
              </div>
              {feedback.alerts?.hasUnpaidBalance ? (
                <p className="text-xs text-amber-300 font-medium">
                  تنبيه مالي: يوجد مبلغ متبقي على الاشتراك قدره{' '}
                  {formatEgp(feedback.alerts.remainingBalance)}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <label className="text-xs font-medium text-zinc-400">
              بحث سريع بالاسم أو الهاتف
            </label>
            <div className="relative">
              <Search className="absolute right-3.5 top-3 h-4 w-4 text-zinc-500" />
              <Input
                className="pr-10"
                placeholder="اكتب اسم المتدرب أو رقمه..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            {searchFetching && query.trim() ? (
              <ListSkeleton count={2} />
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {results.map((t) => {
                  const sub = t.subscriptions?.[0];
                  const isBusy = checkInMutation.isPending && activeId === t.id;
                  return (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">{t.fullName}</span>
                          <Badge tone="info">{t.code}</Badge>
                          <Badge>{disciplineLabel(t.discipline)}</Badge>
                        </div>
                        <p className="text-xs text-zinc-400">
                          {t.phone} •{' '}
                          {t.coach ? `كابتن: ${t.coach.nameAr}` : 'أكاديمية مباشر'}
                          {sub ? ` • متبقي ${sub.remainingSessions} حصص` : ''}
                        </p>
                        {t.healthNotes ? (
                          <p className="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded-lg px-2 py-1 inline-flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            <span>ملاحظات صحية: {t.healthNotes}</span>
                          </p>
                        ) : null}
                      </div>
                      {sub?.allocations && sub.allocations.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {sub.allocations.map((alloc) => {
                            const allocBusy =
                              checkInMutation.isPending && activeId === alloc.id;
                            return (
                              <Button
                                key={alloc.id}
                                size="sm"
                                disabled={
                                  checkInMutation.isPending ||
                                  alloc.remainingSessions <= 0
                                }
                                onClick={() =>
                                  checkInMutation.mutate({
                                    identifier: t.id,
                                    allocationId: alloc.id,
                                  })
                                }
                              >
                                {allocBusy ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>جاري...</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5" />
                                    <span>
                                      خصم: {alloc.coach.nameAr} (
                                      {alloc.remainingSessions})
                                    </span>
                                  </>
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          disabled={checkInMutation.isPending}
                          onClick={() =>
                            checkInMutation.mutate({ identifier: t.id })
                          }
                        >
                          {isBusy ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>جاري...</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              <span>تسجيل حضور</span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        <Card className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
            <div>
              <h2 className="font-bold text-white flex items-center gap-2">
                <Users className="h-5 w-5 text-orange-500" />
                <span>كشف الحضور اليومي</span>
              </h2>
              {todayData?.date ? (
                <p className="text-xs text-zinc-400 mt-0.5">
                  {formatCairoFullDate(todayData.date)} • ينتهي الساعة 12:00 منتصف الليل
                </p>
              ) : null}
            </div>
            <Badge tone="info" className="text-xs px-2.5 py-1">
              حضر اليوم: {todayCount}
            </Badge>
          </div>

          {todayLoading ? (
            <ListSkeleton count={5} />
          ) : todayItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 py-10 text-center text-sm text-zinc-500">
              لم يتم تسجيل أي حضور اليوم حتى الآن.
            </div>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto">
              {todayItems.map((r) => {
                const coachLabel = r.allocation?.coach
                  ? `كابتن: ${r.allocation.coach.nameAr}`
                  : r.trainee.coach
                    ? `كابتن: ${r.trainee.coach.nameAr}`
                    : 'أكاديمية مباشر';
                return (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">
                          {r.trainee.fullName}
                        </span>
                        <Badge tone="info">{r.trainee.code}</Badge>
                        {r.trainee.discipline ? (
                          <Badge>{disciplineLabel(r.trainee.discipline)}</Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-zinc-400 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-zinc-300">
                          <Clock className="h-3 w-3 text-orange-400" />
                          {formatCairoTime(r.checkedInAt)}
                        </span>
                        <span>•</span>
                        <span>{coachLabel}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge tone="success">
                        متبقي {r.subscription.remainingSessions} حصص
                      </Badge>
                      {canUndo ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-rose-900/70 text-rose-300 hover:bg-rose-950/60"
                          onClick={() => setUndoTarget(r)}
                          title="إلغاء الحضور وإرجاع الحصة"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          <span>Undo</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <ConfirmModal
        open={Boolean(undoTarget)}
        title="تأكيد إلغاء الحضور (Undo)"
        message={
          undoTarget
            ? `هل تريد إلغاء حضور "${undoTarget.trainee.fullName}" المسجل الساعة ${formatCairoTime(undoTarget.checkedInAt)} وإرجاع الحصة لرصيد الاشتراك؟`
            : ''
        }
        confirmLabel="نعم، إلغاء الحضور"
        loading={undoMutation.isPending}
        onClose={() => setUndoTarget(null)}
        onConfirm={() => {
          if (undoTarget) undoMutation.mutate(undoTarget.id);
        }}
      />
    </DashboardShell>
  );
}
