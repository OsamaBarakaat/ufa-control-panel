'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/formatters';

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4 md:p-5 shadow-lg shadow-black/20 backdrop-blur-sm',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary:
      'bg-orange-500 hover:bg-orange-400 text-zinc-950 font-semibold shadow-sm shadow-orange-950/40',
    secondary: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100',
    outline: 'border border-zinc-700 hover:bg-zinc-800/80 text-zinc-200',
    danger:
      'bg-rose-950/70 border border-rose-800 hover:bg-rose-900 text-rose-200',
    ghost: 'hover:bg-zinc-800/70 text-zinc-300',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 focus:outline-none transition',
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 focus:outline-none transition',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={3}
      className={cn(
        'w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:ring-1 focus:ring-orange-500/40 focus:outline-none transition',
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label className="block text-xs font-medium text-zinc-300">{label}</label>
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'default',
  className,
}: {
  children: React.ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  className?: string;
}) {
  const tones = {
    default: 'bg-zinc-800/90 text-zinc-300 border-zinc-700',
    success: 'bg-emerald-950/70 text-emerald-300 border-emerald-800',
    warning: 'bg-amber-950/70 text-amber-300 border-amber-800',
    danger: 'bg-rose-950/70 text-rose-300 border-rose-800',
    info: 'bg-sky-950/70 text-sky-300 border-sky-800',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  loading,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <Card className="flex items-start justify-between gap-3 hover:border-zinc-700/80 transition">
      <div className="space-y-1.5 flex-1">
        <p className="text-xs font-medium text-zinc-400">{label}</p>
        {loading ? (
          <div className="h-7 w-28 animate-pulse rounded-lg bg-zinc-800" />
        ) : (
          <p className="text-xl md:text-2xl font-bold text-white">{value}</p>
        )}
        {sub ? <p className="text-xs text-zinc-500">{sub}</p> : null}
      </div>
      {icon ? (
        <div className="rounded-xl bg-orange-500/15 p-2.5 text-orange-400 border border-orange-500/25">
          {icon}
        </div>
      ) : null}
    </Card>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]',
          maxWidth,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4 bg-zinc-950/60">
          <div>
            <h3 className="text-base md:text-lg font-bold text-white">
              {title}
            </h3>
            {subtitle ? (
              <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-5 space-y-4">{children}</div>
      </div>
    </div>
  );
}

export function TableSkeleton({
  rows = 5,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div className="space-y-2.5 animate-pulse">
      <div className="grid gap-3 border-b border-zinc-800 pb-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-4 rounded bg-zinc-800/80" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          className="grid gap-3 py-2"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="h-5 rounded-lg bg-zinc-800/50" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({
  count = 6,
  cols = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
}: {
  count?: number;
  cols?: string;
}) {
  return (
    <div className={cn('grid gap-4', cols)}>
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i} className="animate-pulse space-y-3">
          <div className="h-36 w-full rounded-xl bg-zinc-800/70" />
          <div className="h-4 w-2/3 rounded bg-zinc-800" />
          <div className="h-3 w-full rounded bg-zinc-800/60" />
          <div className="h-8 w-1/3 rounded-lg bg-zinc-800/80" />
        </Card>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"
        >
          <div className="space-y-2 flex-1">
            <div className="h-4 w-48 rounded bg-zinc-800" />
            <div className="h-3 w-72 rounded bg-zinc-800/60" />
          </div>
          <div className="h-8 w-24 rounded-lg bg-zinc-800" />
        </div>
      ))}
    </div>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title = 'تأكيد الحذف',
  message,
  confirmLabel = 'نعم، تأكيد الحذف',
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => unknown | Promise<unknown>;
  title?: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-rose-800/70 bg-rose-950/40 p-3.5 text-rose-200">
          <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
          <p className="text-sm leading-relaxed">{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            إلغاء
          </Button>
          <Button type="button" variant="danger" onClick={onConfirm} disabled={loading}>
            {loading ? 'جاري التنفيذ...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export const PAGE_SIZE = 20;

export function paginate<T>(
  items: T[],
  page: number,
  pageSize = PAGE_SIZE,
): { items: T[]; totalPages: number; currentPage: number } {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    totalPages,
    currentPage,
  };
}

export function Pagination({
  page,
  totalItems,
  pageSize = PAGE_SIZE,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0 || totalPages <= 1) return null;

  const currentPage = Math.min(Math.max(1, page), totalPages);
  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  const pages: Array<number | 'ellipsis'> = [];
  for (let i = 1; i <= totalPages; i++) {
    if (
      i === 1 ||
      i === totalPages ||
      (i >= currentPage - 1 && i <= currentPage + 1)
    ) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== 'ellipsis') {
      pages.push('ellipsis');
    }
  }

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-800/80 text-xs">
      <span className="text-zinc-400">
        عرض <strong className="text-zinc-200">{startItem}</strong> -{' '}
        <strong className="text-zinc-200">{endItem}</strong> من أصل{' '}
        <strong className="text-zinc-200">{totalItems}</strong>
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronRight className="h-3.5 w-3.5" />
          <span>السابق</span>
        </Button>

        {pages.map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 text-zinc-500">
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={cn(
                'min-w-[32px] h-8 rounded-lg px-2 text-xs font-medium transition cursor-pointer border',
                p === currentPage
                  ? 'bg-orange-500 text-zinc-950 border-orange-500 font-bold'
                  : 'bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800',
              )}
            >
              {p}
            </button>
          ),
        )}

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <span>التالي</span>
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}
