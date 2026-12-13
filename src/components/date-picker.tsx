'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '@/lib/formatters';

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const WEEKDAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const POPOVER_WIDTH = 264;
const POPOVER_EST_HEIGHT = 296;

function toYmd(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'اختر التاريخ',
  className,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < POPOVER_EST_HEIGHT && rect.top > POPOVER_EST_HEIGHT;

    const top = openAbove
      ? Math.max(8, rect.top - POPOVER_EST_HEIGHT - 6)
      : Math.min(window.innerHeight - POPOVER_EST_HEIGHT - 8, rect.bottom + 6);

    // Align right edge of popover with right edge of trigger (great for RTL) and clamp to viewport
    const rawLeft = rect.right - POPOVER_WIDTH;
    const left = Math.max(
      8,
      Math.min(window.innerWidth - POPOVER_WIDTH - 8, rawLeft),
    );

    setCoords({ top, left });
  }, []);

  const handleToggle = () => {
    if (!open) {
      const parsed = value ? new Date(`${value}T00:00:00`) : null;
      const base =
        parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    const onScrollOrResize = () => updatePosition();

    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePosition]);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  // Saturday-first index (0=Sat, 1=Sun, ..., 6=Fri)
  const startOffset = (firstDayOfMonth.getDay() + 1) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<number | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={rootRef} className={cn('relative inline-block w-full sm:w-44', className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-xs text-zinc-100 hover:border-orange-500/60 focus:border-orange-500 focus:outline-none transition cursor-pointer"
      >
        <span className="flex items-center gap-2 truncate">
          <CalendarIcon className="h-3.5 w-3.5 text-orange-400 shrink-0" />
          <span dir="ltr" className={value ? 'text-white' : 'text-zinc-500'}>
            {value || placeholder}
          </span>
        </span>
        {value ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                onChange('');
              }
            }}
            className="text-zinc-500 hover:text-white"
          >
            <X className="h-3 w-3" />
          </span>
        ) : null}
      </button>

      {open && coords && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={popoverRef}
              dir="rtl"
              style={{
                position: 'fixed',
                top: coords.top,
                left: coords.left,
                width: POPOVER_WIDTH,
                zIndex: 9999,
              }}
              className="rounded-xl border border-zinc-700/80 bg-zinc-950 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  onClick={nextMonth}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="text-xs font-bold text-white">
                  {ARABIC_MONTHS[viewMonth]} {viewYear}
                </span>
                <button
                  type="button"
                  onClick={prevMonth}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-zinc-500 mb-1">
                {WEEKDAYS.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {cells.map((day, idx) => {
                  if (!day) return <span key={`empty-${idx}`} />;
                  const ymd = toYmd(new Date(viewYear, viewMonth, day));
                  const selected = value === ymd;
                  return (
                    <button
                      key={ymd}
                      type="button"
                      onClick={() => {
                        onChange(ymd);
                        setOpen(false);
                      }}
                      className={cn(
                        'h-7 rounded-lg text-xs font-medium transition cursor-pointer',
                        selected
                          ? 'bg-orange-500 text-zinc-950 font-bold'
                          : 'text-zinc-300 hover:bg-zinc-800',
                      )}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2 pt-2 border-t border-zinc-800 flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    onChange(toYmd(new Date()));
                    setOpen(false);
                  }}
                  className="text-orange-400 hover:text-orange-300 cursor-pointer"
                >
                  اليوم
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  مسح
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
