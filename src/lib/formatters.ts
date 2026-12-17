import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type {
  AuthUser,
  Discipline,
  PaymentMethod,
  SubscriptionStatus,
} from '@/types/domain';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatEgp(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  return `${num.toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج.م`;
}

export function formatDateAr(dateStr: string | Date): string {
  return new Date(dateStr).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function buildWhatsAppReminderUrl(params: {
  phone: string;
  traineeName: string;
  remainingSessions: number;
  expiresAt: string;
}): string {
  let clean = params.phone.replace(/\D/g, '');
  if (clean.startsWith('01')) clean = `2${clean}`;
  const dateText = formatDateAr(params.expiresAt);
  const message = `أهلاً كابتن/ ${params.traineeName} 👋\nتذكير من أكاديمية UFA: اشتراكك أوشك على الانتهاء (متبقي ${params.remainingSessions} حصص، وتاريخ الانتهاء ${dateText}).\nيسعدنا تجديد اشتراكك في أي وقت بالاستقبال 💪🔥`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export function hasPermission(user: AuthUser | null, code: string): boolean {
  if (!user) return false;
  if (user.role.systemKey === 'SUPER_ADMIN' || user.permissions.includes('*')) {
    return true;
  }
  return user.permissions.includes(code);
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'كاش (نقدي)',
  INSTAPAY: 'إنستا باي (InstaPay)',
  VODAFONE_CASH: 'فودافون كاش',
};

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  ACTIVE: 'نشط',
  FROZEN: 'مجمد',
  EXPIRED: 'منتهي الصلاحية',
  COMPLETED: 'مكتمل الحصص',
  CANCELLED: 'ملغي',
};

export const DISCIPLINE_LABELS: Record<string, string> = {
  KIDS: 'أطفال (Kids)',
  MMA: 'فنون القتال المختلطة (MMA)',
  KICKBOXING: 'كيك بوكسينج',
  BOXING: 'ملاكمة',
  JIU_JITSU: 'جوجيتسو',
  LADIES: 'سيدات (Ladies)',
  WRESTLING: 'مصارعة',
  PRIVATE: 'تدريب خاص (1-on-1)',
};

export function getDisciplineLabel(
  key?: string | null,
  categories?: Array<{ key: string; nameAr: string }>,
): string {
  if (!key) return '—';
  const found = categories?.find((item) => item.key === key);
  if (found) return found.nameAr;
  return DISCIPLINE_LABELS[key] ?? key;
}
