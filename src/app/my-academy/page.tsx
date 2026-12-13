'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Printer, UserCheck } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  ListSkeleton,
  StatCard,
  TableSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr, formatEgp } from '@/lib/formatters';

interface CoachPortalData {
  coach: {
    id: string;
    nameAr: string;
    nameEn: string;
    commissionPercent: number;
  };
  summary: {
    paymentsCount: number;
    totalCollected: number;
    coachShareTotal: number;
    academyShareTotal: number;
  };
  activeTraineesCount: number;
  payments: Array<{
    id: string;
    receiptNumber: string;
    paidAt: string;
    amountPaid: number;
    coachCommissionAmount: number;
    trainee: { fullName: string; code: string };
    packageNameAr: string;
  }>;
  trainees: Array<{
    id: string;
    code: string;
    fullName: string;
    phone: string;
    subscriptions: Array<{
      remainingSessions: number;
      expiresAt: string;
      status: string;
    }>;
  }>;
}

export default function MyAcademyPage() {
  const qc = useQueryClient();
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['coach-my-portal'],
    queryFn: async () => {
      const { data } = await apiClient.get<CoachPortalData>(
        '/coaches/me/portal',
      );
      return data;
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async (traineeId: string) => {
      setCheckingId(traineeId);
      const { data: res } = await apiClient.post('/check-ins', {
        identifier: traineeId,
      });
      return res;
    },
    onSuccess: (res) => {
      setToast(
        `تم تسجيل حضور ${res.trainee.fullName} — المتبقي ${res.subscription.remainingSessions} حصص`,
      );
      setTimeout(() => setToast(null), 3500);
      qc.invalidateQueries({ queryKey: ['coach-my-portal'] });
    },
    onSettled: () => setCheckingId(null),
  });

  return (
    <DashboardShell
      title="بوابة الكابتن الخاصة"
      subtitle="عرض متدربينك، التحصيلات، ونصيبك الشهري + تسجيل حضور متدربينك"
      actions={
        <Button variant="outline" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          <span>طباعة كشف الحساب (PDF)</span>
        </Button>
      }
    >
      {toast ? (
        <div className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-700 bg-emerald-950/95 px-4 py-3 text-sm font-semibold text-emerald-200 shadow-2xl">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      ) : null}

      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="متدربينك النشطين"
            value={data?.activeTraineesCount ?? 0}
            loading={isLoading}
          />
          <StatCard
            label="إجمالي المحصل هذا الشهر"
            value={formatEgp(data?.summary.totalCollected ?? 0)}
            loading={isLoading}
          />
          <StatCard
            label={`نصيبك (${data?.coach.commissionPercent ?? 0}%)`}
            value={formatEgp(data?.summary.coachShareTotal ?? 0)}
            loading={isLoading}
          />
          <StatCard
            label="نصيب الأكاديمية"
            value={formatEgp(data?.summary.academyShareTotal ?? 0)}
            loading={isLoading}
          />
        </div>

        <Card className="space-y-3">
          <h2 className="font-bold text-white">متدربونك المسجلون معك</h2>
          {isLoading ? (
            <ListSkeleton count={4} />
          ) : !data?.trainees.length ? (
            <p className="text-sm text-zinc-500">لا يوجد متدربون مسجلون حالياً.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.trainees.map((t) => {
                const sub = t.subscriptions?.[0];
                const busy = checkInMutation.isPending && checkingId === t.id;
                return (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{t.fullName}</span>
                        <Badge tone="info">{t.code}</Badge>
                      </div>
                      <p className="text-xs text-zinc-400">
                        {t.phone}
                        {sub
                          ? ` • متبقي ${sub.remainingSessions} حصص • ينتهي ${formatDateAr(sub.expiresAt)}`
                          : ' • بدون اشتراك نشط'}
                      </p>
                    </div>
                    {sub && sub.status === 'ACTIVE' && sub.remainingSessions > 0 ? (
                      <Button
                        size="sm"
                        disabled={checkInMutation.isPending}
                        onClick={() => checkInMutation.mutate(t.id)}
                      >
                        {busy ? (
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
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="font-bold text-white">تفاصيل دفعات هذا الشهر</h2>
          {isLoading ? (
            <TableSkeleton rows={4} cols={5} />
          ) : !data?.payments.length ? (
            <p className="text-sm text-zinc-500">لا توجد دفعات هذا الشهر.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                  <tr>
                    <th className="py-2">الإيصال</th>
                    <th className="py-2">المتدرب</th>
                    <th className="py-2">المدفوع</th>
                    <th className="py-2">عمولتك</th>
                    <th className="py-2">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 font-mono text-xs text-zinc-400">
                        {p.receiptNumber}
                      </td>
                      <td className="py-2 font-medium text-white">
                        {p.trainee.fullName}
                      </td>
                      <td className="py-2">{formatEgp(p.amountPaid)}</td>
                      <td className="py-2 text-emerald-400 font-semibold">
                        {formatEgp(p.coachCommissionAmount)}
                      </td>
                      <td className="py-2 text-xs text-zinc-400">
                        {formatDateAr(p.paidAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
