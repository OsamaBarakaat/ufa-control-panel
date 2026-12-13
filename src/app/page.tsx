'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  BellRing,
  CalendarCheck,
  DollarSign,
  Globe,
  QrCode,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { useAuth } from '@/components/providers';
import { Button, Card, StatCard } from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import {
  formatEgp,
  hasPermission,
  PAYMENT_METHOD_LABELS,
} from '@/lib/formatters';
import type { OwnerDashboardData } from '@/types/domain';

function MiniBarChart({
  title,
  items,
  colorClass = 'bg-orange-500',
  loading,
}: {
  title: string;
  items: Array<{ label: string; count: number }>;
  colorClass?: string;
  loading?: boolean;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-white">{title}</h2>
        <span className="text-xs text-zinc-400">
          الإجمالي: {items.reduce((s, i) => s + i.count, 0)}
        </span>
      </div>
      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-zinc-800/50" />
      ) : (
        <div className="flex items-end justify-between gap-2 h-40 pt-4">
          {items.map((item, idx) => {
            const pct = Math.max(8, Math.round((item.count / max) * 100));
            return (
              <div
                key={`${item.label}-${idx}`}
                className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
              >
                <span className="text-[11px] font-bold text-zinc-300">
                  {item.count}
                </span>
                <div className="w-full max-w-[34px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all duration-500 ${colorClass}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-zinc-400 truncate max-w-full">
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const router = useRouter();
  const isOwner = hasPermission(user, 'dashboard:owner');
  const isCoach = user?.role.systemKey === 'COACH' || Boolean(user?.coachId);

  useEffect(() => {
    if (isCoach) {
      router.replace('/my-academy');
    }
  }, [isCoach, router]);

  const { data: ownerData, isLoading } = useQuery({
    queryKey: ['owner-dashboard'],
    queryFn: async () => {
      const { data } = await apiClient.get<OwnerDashboardData>(
        '/closings/owner-dashboard',
      );
      return data;
    },
    enabled: isOwner,
  });

  return (
    <DashboardShell
      title={`مرحباً، ${user?.fullNameAr || user?.fullName || ''}`}
      subtitle={`الدور الحالي: ${user?.role.nameAr ?? ''}`}
    >
      {isOwner ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <StatCard
              label="إيراد اليوم"
              value={formatEgp(ownerData?.todayRevenue)}
              loading={isLoading}
              icon={<DollarSign className="h-5 w-5" />}
            />
            <StatCard
              label="إيراد الشهر"
              value={formatEgp(ownerData?.monthlyRevenue)}
              loading={isLoading}
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              label="المصروفات الشهرية"
              value={formatEgp(ownerData?.monthlyExpenses ?? 0)}
              loading={isLoading}
              icon={<Receipt className="h-5 w-5" />}
            />
            <StatCard
              label="صافي الربح الشهري"
              value={formatEgp(ownerData?.monthlyNetProfit)}
              sub="بعد العمولات والمصروفات والرواتب"
              loading={isLoading}
              icon={<Award className="h-5 w-5" />}
            />
            <StatCard
              label="المتدربين النشطين"
              value={ownerData?.activeTrainees ?? 0}
              sub={`قرب الانتهاء: ${ownerData?.expiringSoonCount ?? 0} | حجوزات جديدة: ${ownerData?.newBookingsCount ?? 0}`}
              loading={isLoading}
              icon={<Users className="h-5 w-5" />}
            />
          </div>

          {/* Charts: Check-Ins (7 days) & New Trainees (6 months) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <MiniBarChart
              title="معدل الحضور اليومي (آخر 7 أيام)"
              items={ownerData?.dailyCheckInsChart ?? []}
              colorClass="bg-orange-500"
              loading={isLoading}
            />
            <MiniBarChart
              title="نمو المتدربين الجدد (آخر 6 شهور)"
              items={ownerData?.monthlyTraineesChart ?? []}
              colorClass="bg-emerald-500"
              loading={isLoading}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="space-y-3">
              <h2 className="text-base font-bold text-white">
                توزيع تحصيل اليوم حسب وسيلة الدفع
              </h2>
              <div className="space-y-2">
                {(['CASH', 'INSTAPAY', 'VODAFONE_CASH'] as const).map((m) => (
                  <div
                    key={m}
                    className="flex items-center justify-between rounded-lg bg-zinc-950 px-3 py-2.5 border border-zinc-800"
                  >
                    <span className="text-sm text-zinc-300">
                      {PAYMENT_METHOD_LABELS[m]}
                    </span>
                    <span className="font-bold text-white">
                      {formatEgp(ownerData?.todayByMethod?.[m] ?? 0)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="space-y-3">
              <h2 className="text-base font-bold text-white">
                أداء المدربين اليوم
              </h2>
              {ownerData?.topCoachesToday?.length ? (
                <div className="space-y-2">
                  {ownerData.topCoachesToday.map((c) => (
                    <div
                      key={c.coachId}
                      className="flex items-center justify-between rounded-lg bg-zinc-950 px-3 py-2.5 border border-zinc-800"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {c.coachNameAr}
                        </p>
                        <p className="text-xs text-zinc-400">
                          حصة الكابتن: {formatEgp(c.coachShare)} | حصة الأكاديمية:{' '}
                          {formatEgp(c.academyShare)}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-400">
                        {formatEgp(c.totalCollected)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-500">لا توجد تحصيلات مسجلة اليوم بعد.</p>
              )}
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {hasPermission(user, 'checkin:create') ? (
            <Link href="/check-in">
              <Card className="hover:border-orange-500/60 transition cursor-pointer space-y-2">
                <QrCode className="h-6 w-6 text-orange-500" />
                <p className="font-bold text-white">تسجيل الحضور السريع</p>
                <p className="text-xs text-zinc-400">مسح QR أو البحث بالكود والاسم</p>
              </Card>
            </Link>
          ) : null}
          {hasPermission(user, 'trainees:read') ? (
            <Link href="/trainees">
              <Card className="hover:border-orange-500/60 transition cursor-pointer space-y-2">
                <Users className="h-6 w-6 text-orange-500" />
                <p className="font-bold text-white">المتدربين والاشتراكات</p>
                <p className="text-xs text-zinc-400">تسجيل متدربين جدد وتحصيل الدفعات</p>
              </Card>
            </Link>
          ) : null}
          {hasPermission(user, 'trainees:read') ? (
            <Link href="/expiring">
              <Card className="hover:border-orange-500/60 transition cursor-pointer space-y-2">
                <BellRing className="h-6 w-6 text-amber-400" />
                <p className="font-bold text-white">تذكيرات قرب الانتهاء</p>
                <p className="text-xs text-zinc-400">إرسال رسائل واتساب بضغطة زر</p>
              </Card>
            </Link>
          ) : null}
          {hasPermission(user, 'bookings:read') ? (
            <Link href="/bookings">
              <Card className="hover:border-orange-500/60 transition cursor-pointer space-y-2">
                <CalendarCheck className="h-6 w-6 text-emerald-400" />
                <p className="font-bold text-white">حجوزات الموقع</p>
                <p className="text-xs text-zinc-400">متابعة طلبات الحصص التجريبية</p>
              </Card>
            </Link>
          ) : null}
          {hasPermission(user, 'cms:read') ? (
            <Link href="/website-cms">
              <Card className="hover:border-orange-500/60 transition cursor-pointer space-y-2">
                <Globe className="h-6 w-6 text-sky-400" />
                <p className="font-bold text-white">إدارة محتوى الموقع</p>
                <p className="text-xs text-zinc-400">تحديث البرامج والصور والأسئلة الشائعة</p>
              </Card>
            </Link>
          ) : null}
        </div>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-3 bg-zinc-900/40">
        <div>
          <p className="text-sm font-semibold text-white">روابط سريعة للعمل اليومي</p>
          <p className="text-xs text-zinc-400">انتقل مباشرة لتسجيل الحضور أو إدارة المتدربين</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission(user, 'checkin:create') ? (
            <Link href="/check-in">
              <Button size="sm">تسجيل حضور (Check-in)</Button>
            </Link>
          ) : null}
          {hasPermission(user, 'trainees:read') ? (
            <Link href="/trainees">
              <Button size="sm" variant="secondary">المتدربين</Button>
            </Link>
          ) : null}
        </div>
      </Card>
    </DashboardShell>
  );
}
