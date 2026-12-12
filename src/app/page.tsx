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
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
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
                          {c.paymentsCount} دفعات • نصيب الكابتن:{' '}
                          {formatEgp(c.coachShare)}
                        </p>
                      </div>
                      <span className="font-bold text-emerald-400">
                        {formatEgp(c.totalCollected)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-zinc-500">
                  لا توجد تحصيلات مدربين مسجلة اليوم حتى الآن.
                </p>
              )}
            </Card>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {hasPermission(user, 'checkin:create') ? (
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <QrCode className="h-6 w-6 text-red-500" />
              <h3 className="font-bold text-white">تسجيل الحضور السريع</h3>
              <p className="text-xs text-zinc-400">
                بحث سريع بالاسم أو الهاتف أو كود QR لخصم حصة والتنبيه بالمتبقي.
              </p>
            </div>
            <Link href="/check-in">
              <Button className="w-full">فتح شاشة الحضور</Button>
            </Link>
          </Card>
        ) : null}

        {isCoach ? (
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <Award className="h-6 w-6 text-red-500" />
              <h3 className="font-bold text-white">بوابة الكابتن الخاصة</h3>
              <p className="text-xs text-zinc-400">
                متابعة متدربينك، حصصك، وعمولاتك الشهرية بالتفصيل.
              </p>
            </div>
            <Link href="/my-academy">
              <Button className="w-full">عرض تفاصيل حسابي</Button>
            </Link>
          </Card>
        ) : null}

        {hasPermission(user, 'trainees:read') ? (
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <BellRing className="h-6 w-6 text-amber-400" />
              <h3 className="font-bold text-white">اشتراكات قاربت على الانتهاء</h3>
              <p className="text-xs text-zinc-400">
                إرسال تذكير واتساب مجاني بضغطة زر للمتدربين.
              </p>
            </div>
            <Link href="/expiring">
              <Button variant="secondary" className="w-full">
                عرض القائمة
              </Button>
            </Link>
          </Card>
        ) : null}

        {hasPermission(user, 'cms:read') ? (
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <Globe className="h-6 w-6 text-sky-400" />
              <h3 className="font-bold text-white">إدارة محتوى الموقع</h3>
              <p className="text-xs text-zinc-400">
                تعديل البرامج، العناوين، الجداول، المدربين، والأسئلة الشائعة.
              </p>
            </div>
            <Link href="/website-cms">
              <Button variant="secondary" className="w-full">
                فتح إدارة الموقع
              </Button>
            </Link>
          </Card>
        ) : null}

        {hasPermission(user, 'bookings:read') ? (
          <Card className="flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <CalendarCheck className="h-6 w-6 text-emerald-400" />
              <h3 className="font-bold text-white">طلبات الحجز من الموقع</h3>
              <p className="text-xs text-zinc-400">
                متابعة طلبات الحصة التجريبية والتدريب الخاص 1-on-1.
              </p>
            </div>
            <Link href="/bookings">
              <Button variant="secondary" className="w-full">
                عرض الحجوزات
              </Button>
            </Link>
          </Card>
        ) : null}
      </div>
    </DashboardShell>
  );
}
