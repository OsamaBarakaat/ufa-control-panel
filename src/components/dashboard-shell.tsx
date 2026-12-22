'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import {
  Activity,
  Award,
  BellRing,
  Briefcase,
  CalendarCheck,
  ClipboardList,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  QrCode,
  ShieldCheck,
  Tags,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers';
import { ConfirmModal } from '@/components/ui';
import { cn, hasPermission } from '@/lib/formatters';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  permission?: string;
  coachOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'الرئيسية',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: '/check-in',
    label: 'تسجيل الحضور (Check-in)',
    icon: <QrCode className="h-4 w-4" />,
    permission: 'checkin:create',
  },
  {
    href: '/attendance',
    label: 'سجل الحضور',
    icon: <ClipboardList className="h-4 w-4" />,
    permission: 'checkin:create',
  },
  {
    href: '/trainees',
    label: 'المتدربين والاشتراكات',
    icon: <Users className="h-4 w-4" />,
    permission: 'trainees:read',
  },
  {
    href: '/expiring',
    label: 'قرب الانتهاء + واتساب',
    icon: <BellRing className="h-4 w-4" />,
    permission: 'trainees:read',
  },
  {
    href: '/my-academy',
    label: 'بوابة الكابتن (حسابي)',
    icon: <Award className="h-4 w-4" />,
    coachOnly: true,
  },
  {
    href: '/coaches',
    label: 'المدربين والتسويات',
    icon: <Award className="h-4 w-4" />,
    permission: 'coaches:write',
  },
  {
    href: '/disciplines',
    label: 'الرياضات والتصنيفات',
    icon: <Tags className="h-4 w-4" />,
    permission: 'coaches:write',
  },
  {
    href: '/finance',
    label: 'التقفيل والمصروفات',
    icon: <Wallet className="h-4 w-4" />,
    permission: 'closings:view_all',
  },
  {
    href: '/hr',
    label: 'الموظفين والرواتب',
    icon: <Briefcase className="h-4 w-4" />,
    permission: 'hr:manage',
  },
  {
    href: '/bookings',
    label: 'حجوزات الموقع',
    icon: <CalendarCheck className="h-4 w-4" />,
    permission: 'bookings:read',
  },
  {
    href: '/leads',
    label: 'العملاء الجدد (Leads)',
    icon: <UserPlus className="h-4 w-4" />,
    permission: 'leads:read',
  },
  {
    href: '/website-cms',
    label: 'إدارة محتوى الموقع',
    icon: <Globe className="h-4 w-4" />,
    permission: 'cms:read',
  },
  {
    href: '/roles',
    label: 'الأدوار والصلاحيات',
    icon: <ShieldCheck className="h-4 w-4" />,
    permission: 'roles:manage',
  },
  {
    href: '/audit-logs',
    label: 'سجل العمليات',
    icon: <Activity className="h-4 w-4" />,
    permission: 'audit:view',
  },
];

export function DashboardShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const isBusy = isFetching > 0 || isMutating > 0;

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-zinc-950 flex">
        <div className="fixed top-0 left-0 right-0 z-50 h-0.5 bg-zinc-900 overflow-hidden">
          <div className="h-full w-1/3 bg-orange-500 animate-pulse" />
        </div>

        {/* Sidebar Skeleton */}
        <aside className="hidden lg:flex w-64 shrink-0 border-l border-zinc-800 bg-zinc-950/95 flex-col justify-between p-4">
          <div className="space-y-6">
            <div className="flex items-center gap-3 px-2 py-2">
              <div className="h-9 w-9 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center">
                <Loader2 className="h-4 w-4 text-orange-400 animate-spin" />
              </div>
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-24 rounded bg-zinc-800 animate-pulse" />
                <div className="h-2.5 w-16 rounded bg-zinc-800/60 animate-pulse" />
              </div>
            </div>
            <div className="space-y-2">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-9 rounded-xl bg-zinc-900/80 border border-zinc-800/50 animate-pulse"
                />
              ))}
            </div>
          </div>
          <div className="h-16 rounded-xl bg-zinc-900 border border-zinc-800 animate-pulse" />
        </aside>

        {/* Main Content Skeleton */}
        <main className="flex-1 min-w-0">
          <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/85 backdrop-blur px-4 py-3 md:px-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h1 className="text-lg md:text-xl font-bold text-white">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="text-xs text-zinc-400">{subtitle}</p>
                ) : null}
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1.5 text-xs font-medium text-orange-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>جاري تجهيز لوحة التحكم...</span>
              </span>
            </div>
          </header>

          <div className="p-4 md:p-6 space-y-6 animate-pulse">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-24 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4 space-y-3"
                >
                  <div className="h-3 w-20 rounded bg-zinc-800" />
                  <div className="h-6 w-28 rounded bg-zinc-800/80" />
                </div>
              ))}
            </div>
            <div className="rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-5 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-14 rounded-xl border border-zinc-800/70 bg-zinc-950/70"
                />
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isCoach = user.role.systemKey === 'COACH' || Boolean(user.coachId);
  const visibleItems = NAV_ITEMS.filter((item) => {
    if (item.href === '/' && isCoach) return false;
    if (item.coachOnly) {
      return isCoach;
    }
    if (!item.permission) return true;
    return hasPermission(user, item.permission);
  });

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/ufa-logo.png"
              alt="UFA Academy"
              className="h-10 w-10 object-contain shrink-0"
            />
            <div>
              <p className="text-base font-extrabold tracking-tight text-white">
                UFA <span className="text-orange-500">ACADEMY</span>
              </p>
              <p className="text-[11px] text-zinc-400">لوحة التحكم والإدارة</p>
            </div>
          </div>
          <button
            className="lg:hidden text-zinc-400 hover:text-white"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {visibleItems.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-orange-500 text-zinc-950 font-bold shadow-sm'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100',
                )}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-zinc-800 pt-4 space-y-3">
        <div className="rounded-lg bg-zinc-900 p-3 border border-zinc-800">
          <p className="text-sm font-semibold text-white">
            {user.fullNameAr || user.fullName}
          </p>
          <p className="text-xs text-orange-400">{user.role.nameAr}</p>
        </div>
        <button
          onClick={() => setLogoutConfirmOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-950 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 border-l border-zinc-800 bg-zinc-950/95">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {SidebarContent}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 bg-zinc-950 border-l border-zinc-800 h-full overflow-y-auto">
            {SidebarContent}
          </div>
          <div
            className="flex-1 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      ) : null}

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        {isBusy ? (
          <div className="no-print fixed top-0 left-0 right-0 z-50 h-0.5 bg-zinc-900 overflow-hidden">
            <div className="h-full w-1/3 bg-orange-500 animate-pulse" />
          </div>
        ) : null}
        <header className="no-print sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/85 backdrop-blur px-4 py-3 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-lg border border-zinc-800 p-2 text-zinc-300 hover:bg-zinc-900"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-lg md:text-xl font-bold text-white">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="text-xs text-zinc-400">{subtitle}</p>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isBusy ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-1 text-[11px] font-medium text-orange-300">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>{isMutating > 0 ? 'جاري الحفظ...' : 'جاري التحميل...'}</span>
                </span>
              ) : null}
              {actions}
            </div>
          </div>
        </header>

        <div className="p-4 md:p-6 space-y-6">{children}</div>
      </main>

      <ConfirmModal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          setLogoutConfirmOpen(false);
          logout();
        }}
        title="تأكيد تسجيل الخروج"
        message="هل أنت متأكد من رغبتك في تسجيل الخروج من لوحة التحكم؟"
        confirmLabel="نعم، تسجيل الخروج"
      />
    </div>
  );
}
