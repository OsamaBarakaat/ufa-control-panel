'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckSquare, MessageCircle, Send, Square, Users } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  ListSkeleton,
  PAGE_SIZE,
  Pagination,
  Textarea,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr } from '@/lib/formatters';
import type { PaginatedResponse } from '@/types/domain';

interface ExpiringSub {
  id: string;
  status?: string;
  remainingSessions: number;
  remainingBalance?: number | string;
  expiresAt: string;
  trainee: {
    id: string;
    code: string;
    fullName: string;
    phone?: string | null;
    whatsappPhone?: string | null;
  };
  coach?: { nameAr: string } | null;
}

interface TraineeRow {
  id: string;
  code: string;
  fullName: string;
  phone?: string | null;
  whatsappPhone?: string | null;
  coach?: { nameAr: string } | null;
}

function buildCustomWaUrl(phone: string | null | undefined, message: string) {
  if (!phone) return '';
  let clean = phone.replace(/[^\d]/g, '');
  if (!clean) return '';
  if (clean.startsWith('0')) clean = `2${clean}`;
  if (!clean.startsWith('20') && clean.length === 10) clean = `20${clean}`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
}

export default function ExpiringPage() {
  const [mode, setMode] = useState<'expiring' | 'ended' | 'all'>('expiring');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [template, setTemplate] = useState(
    'أهلاً كابتن {name} 🥊، نذكركم من أكاديمية UFA بتجديد الاشتراك أو سداد المستحقات المتبقية للاستمرار في التمرين بدون توقف.',
  );
  const [queueIndex, setQueueIndex] = useState<number | null>(null);

  const { data: expiringData, isLoading: expiringLoading } = useQuery({
    queryKey: ['expiring-soon', mode === 'expiring' ? page : 1, mode === 'expiring' ? search : ''],
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<ExpiringSub>>(
        '/subscriptions/expiring-soon',
        {
          params: {
            page: mode === 'expiring' ? page : 1,
            pageSize: PAGE_SIZE,
            ...(mode === 'expiring' && search.trim() ? { q: search.trim() } : {}),
          },
        },
      );
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const { data: endedData, isLoading: endedLoading } = useQuery({
    queryKey: ['ended-subscriptions', mode === 'ended' ? page : 1, mode === 'ended' ? search : ''],
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<ExpiringSub>>(
        '/subscriptions/ended',
        {
          params: {
            page: mode === 'ended' ? page : 1,
            pageSize: PAGE_SIZE,
            ...(mode === 'ended' && search.trim() ? { q: search.trim() } : {}),
          },
        },
      );
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const { data: allTraineesData, isLoading: allLoading } = useQuery({
    queryKey: ['trainees-for-whatsapp', page, search],
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<TraineeRow>>(
        '/trainees',
        {
          params: {
            page,
            pageSize: PAGE_SIZE,
            ...(search.trim() ? { q: search.trim() } : {}),
          },
        },
      );
      return data;
    },
    enabled: mode === 'all',
    placeholderData: (prev) => prev,
  });

  const expiringItems = expiringData?.items ?? [];
  const endedItems = endedData?.items ?? [];
  const allTrainees = allTraineesData?.items ?? [];

  const totalItems =
    mode === 'expiring'
      ? (expiringData?.total ?? 0)
      : mode === 'ended'
        ? (endedData?.total ?? 0)
        : (allTraineesData?.total ?? 0);

  const normalizedList = useMemo(() => {
    if (mode === 'expiring') {
      return expiringItems.map((sub) => ({
        id: sub.id,
        name: sub.trainee.fullName,
        phone: sub.trainee.whatsappPhone || sub.trainee.phone,
        coachName: sub.coach?.nameAr,
        badge1: `متبقي ${sub.remainingSessions} حصص`,
        badge2: `ينتهي ${formatDateAr(sub.expiresAt)}`,
      }));
    }
    if (mode === 'ended') {
      return endedItems.map((sub) => ({
        id: sub.id,
        name: sub.trainee.fullName,
        phone: sub.trainee.whatsappPhone || sub.trainee.phone,
        coachName: sub.coach?.nameAr,
        badge1:
          sub.status === 'COMPLETED' ? 'مكتمل الحصص' : 'منتهي الصلاحية',
        badge2:
          Number(sub.remainingBalance ?? 0) > 0
            ? `متبقي ${Number(sub.remainingBalance)} ج.م`
            : `انتهى ${formatDateAr(sub.expiresAt)}`,
      }));
    }
    return allTrainees.map((t) => ({
      id: t.id,
      name: t.fullName,
      phone: t.whatsappPhone || t.phone,
      coachName: t.coach?.nameAr,
      badge1: t.code,
      badge2: '',
    }));
  }, [mode, expiringItems, endedItems, allTrainees]);

  const selectedRecipients = useMemo(
    () => normalizedList.filter((r) => selectedIds.includes(r.id)),
    [normalizedList, selectedIds],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const selectAllVisible = () => {
    setSelectedIds(normalizedList.map((r) => r.id));
  };

  const selectTopTen = () => {
    setSelectedIds(normalizedList.slice(0, 10).map((r) => r.id));
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setQueueIndex(null);
  };

  const startQueue = () => {
    if (selectedRecipients.length === 0) return;
    setQueueIndex(0);
  };

  const sendCurrentAndAdvance = () => {
    if (queueIndex === null) return;
    const recipient = selectedRecipients[queueIndex];
    if (!recipient) {
      setQueueIndex(null);
      return;
    }
    const text = template.replaceAll('{name}', recipient.name);
    const url = buildCustomWaUrl(recipient.phone, text);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    if (queueIndex + 1 < selectedRecipients.length) {
      setQueueIndex(queueIndex + 1);
    } else {
      setQueueIndex(null);
    }
  };

  const isLoading =
    mode === 'expiring'
      ? expiringLoading
      : mode === 'ended'
        ? endedLoading
        : allLoading;

  return (
    <DashboardShell
      title="تذكيرات الواتساب والحملات الجماعية"
      subtitle="إرسال تذكير لمجموعة متأخرين (مثلاً 10 أرقام) أو إرسال رسالة لكل المتدربين عبر طابور واتساب السريع"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant={mode === 'expiring' ? 'primary' : 'outline'}
            onClick={() => {
              setMode('expiring');
              setPage(1);
              clearSelection();
            }}
          >
            قرب الانتهاء ({expiringData?.total ?? 0})
          </Button>
          <Button
            variant={mode === 'ended' ? 'primary' : 'outline'}
            onClick={() => {
              setMode('ended');
              setPage(1);
              clearSelection();
            }}
          >
            اشتراكهم انتهى ({endedData?.total ?? 0})
          </Button>
          <Button
            variant={mode === 'all' ? 'primary' : 'outline'}
            onClick={() => {
              setMode('all');
              setPage(1);
              clearSelection();
            }}
          >
            <Users className="h-4 w-4" />
            <span>جميع المتدربين</span>
          </Button>
        </div>
      }
    >
      {/* Bulk Message Composer & Queue Controls */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-white">نص رسالة الواتساب</h2>
            <p className="text-xs text-zinc-400">
              استخدم <code className="text-orange-400">{'{name}'}</code> لإدراج اسم المتدرب تلقائياً في نص الرسالة.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={selectTopTen}>
              تحديد أول 10
            </Button>
            <Button size="sm" variant="outline" onClick={selectAllVisible}>
              تحديد الكل ({normalizedList.length})
            </Button>
            <Button size="sm" variant="ghost" onClick={clearSelection}>
              إلغاء التحديد
            </Button>
          </div>
        </div>

        <Field label="الرسالة المخصصة">
          <Textarea
            rows={3}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
          />
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="بحث بالاسم أو رقم التليفون..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="max-w-xs"
            />
            {search ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
              >
                إعادة ضبط
              </Button>
            ) : null}
          </div>

          <Button
            onClick={startQueue}
            disabled={selectedRecipients.length === 0}
            className="bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Send className="h-4 w-4" />
            <span>بدء الإرسال للمحددين ({selectedRecipients.length})</span>
          </Button>
        </div>

        {queueIndex !== null && selectedRecipients[queueIndex] ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-700 bg-emerald-950/40 p-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-400">
                طابور الإرسال: {queueIndex + 1} من {selectedRecipients.length}
              </p>
              <p className="text-sm font-bold text-white">
                التالي: {selectedRecipients[queueIndex].name} ({selectedRecipients[queueIndex].phone})
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setQueueIndex(null)}>
                إيقاف
              </Button>
              <Button
                onClick={sendCurrentAndAdvance}
                className="bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <MessageCircle className="h-4 w-4" />
                <span>
                  {queueIndex + 1 < selectedRecipients.length
                    ? 'فتح واتساب والانتقال للتالي'
                    : 'فتح واتساب (الأخير)'}
                </span>
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      {/* Recipients List */}
      <Card className="space-y-3">
        {isLoading ? (
          <ListSkeleton count={4} />
        ) : normalizedList.length === 0 ? (
          <p className="text-sm text-zinc-400 text-center py-6">
            لا توجد بيانات مطابقة حالياً.
          </p>
        ) : (
          <>
            {normalizedList.map((item) => {
              const checked = selectedIds.includes(item.id);
              const waUrl = buildCustomWaUrl(
                item.phone,
                template.replaceAll('{name}', item.name),
              );
              return (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${
                    checked
                      ? 'border-orange-500/70 bg-orange-950/15'
                      : 'border-zinc-800 bg-zinc-950'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    className="flex items-start gap-3 text-start cursor-pointer flex-1"
                  >
                    {checked ? (
                      <CheckSquare className="h-5 w-5 text-orange-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="h-5 w-5 text-zinc-500 shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white">{item.name}</span>
                        {item.badge1 ? <Badge tone="warning">{item.badge1}</Badge> : null}
                        {item.badge2 ? <Badge tone="danger">{item.badge2}</Badge> : null}
                      </div>
                      <p className="text-xs text-zinc-400">
                        {item.phone || 'بدون رقم هاتف'} •{' '}
                        {item.coachName ? `كابتن ${item.coachName}` : 'أكاديمية مباشر'}
                      </p>
                    </div>
                  </button>

                  {waUrl ? (
                    <a href={waUrl} target="_blank" rel="noopener noreferrer">
                      <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                        <MessageCircle className="h-4 w-4" />
                        <span>إرسال فردي</span>
                      </Button>
                    </a>
                  ) : (
                    <Badge tone="warning">لا يوجد رقم</Badge>
                  )}
                </div>
              );
            })}
            <Pagination
              page={page}
              totalItems={totalItems}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
    </DashboardShell>
  );
}
