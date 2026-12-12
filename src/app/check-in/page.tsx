'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, QrCode, Search } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { Badge, Button, Card, Input } from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { DISCIPLINE_LABELS, formatDateAr, formatEgp } from '@/lib/formatters';
import type { Trainee } from '@/types/domain';

export default function CheckInPage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    alerts?: { hasUnpaidBalance: boolean; remainingBalance: number; lowSessions: boolean };
  } | null>(null);

  const { data: results = [] } = useQuery({
    queryKey: ['checkin-search', query],
    queryFn: async () => {
      if (!query.trim()) return [];
      const { data } = await apiClient.get<Trainee[]>('/check-ins/search', {
        params: { q: query },
      });
      return data;
    },
    enabled: query.trim().length >= 2,
  });

  const { data: recent = [] } = useQuery({
    queryKey: ['checkin-recent'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        Array<{
          id: string;
          checkedInAt: string;
          trainee: { fullName: string; code: string; phone: string };
          subscription: { remainingSessions: number; remainingBalance: string };
        }>
      >('/check-ins/recent');
      return data;
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async (identifier: string) => {
      const { data } = await apiClient.post('/check-ins', { identifier });
      return data;
    },
    onSuccess: (data) => {
      setFeedback({
        type: 'success',
        message: `تم تسجيل حضور ${data.trainee.fullName} — المتبقي ${data.subscription.remainingSessions} حصص`,
        alerts: data.alerts,
      });
      setQrCode('');
      queryClient.invalidateQueries({ queryKey: ['checkin-recent'] });
      queryClient.invalidateQueries({ queryKey: ['checkin-search'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'تعذر تسجيل الحضور';
      setFeedback({ type: 'error', message: msg });
    },
  });

  return (
    <DashboardShell
      title="تسجيل الحضور السريع (Reception Check-in)"
      subtitle="امسح كود QR أو ابحث بالاسم / رقم الهاتف لخصم حصة"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="space-y-4">
          <h2 className="font-bold text-white flex items-center gap-2">
            <QrCode className="h-5 w-5 text-red-500" />
            <span>مسح QR أو إدخال الكود مباشرة</span>
          </h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qrCode.trim()) checkInMutation.mutate(qrCode.trim());
            }}
            className="flex gap-2"
          >
            <Input
              placeholder="مثال: UFA-104250 أو رقم الموبايل"
              value={qrCode}
              onChange={(e) => setQrCode(e.target.value)}
            />
            <Button type="submit" disabled={checkInMutation.isPending}>
              خصم حصة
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
        </Card>

        <Card className="space-y-4">
          <h2 className="font-bold text-white flex items-center gap-2">
            <Search className="h-5 w-5 text-red-500" />
            <span>بحث سريع عن متدرب</span>
          </h2>
          <Input
            placeholder="اكتب الاسم أو رقم الهاتف..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {results.map((t) => {
              const sub = t.subscriptions?.[0];
              const hasBalance = Number(sub?.remainingBalance ?? 0) > 0;
              return (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 p-3"
                >
                  <div>
                    <p className="font-semibold text-white">
                      {t.fullName}{' '}
                      <span className="text-xs text-zinc-400">({t.code})</span>
                    </p>
                    <p className="text-xs text-zinc-400">
                      {t.phone} • {DISCIPLINE_LABELS[t.discipline]}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {sub ? (
                        <>
                          <Badge
                            tone={sub.status === 'ACTIVE' ? 'success' : 'danger'}
                          >
                            {sub.status} ({sub.remainingSessions} حصص)
                          </Badge>
                          {hasBalance ? (
                            <Badge tone="warning">
                              متبقي {formatEgp(sub.remainingBalance)}
                            </Badge>
                          ) : null}
                        </>
                      ) : (
                        <Badge tone="danger">بدون اشتراك</Badge>
                      )}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => checkInMutation.mutate(t.id)}
                    disabled={checkInMutation.isPending}
                  >
                    تسجيل حضور
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="font-bold text-white">آخر عمليات الحضور</h2>
        <div className="space-y-2">
          {recent.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm"
            >
              <div>
                <span className="font-semibold text-white">
                  {item.trainee.fullName}
                </span>{' '}
                <span className="text-xs text-zinc-400">
                  ({item.trainee.code})
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-zinc-400">
                <span>المتبقي: {item.subscription.remainingSessions} حصص</span>
                {Number(item.subscription.remainingBalance) > 0 ? (
                  <Badge tone="warning">
                    متبقي {formatEgp(item.subscription.remainingBalance)}
                  </Badge>
                ) : null}
                <span>{formatDateAr(item.checkedInAt)}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </DashboardShell>
  );
}
