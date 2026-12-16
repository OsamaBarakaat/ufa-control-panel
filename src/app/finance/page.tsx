'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  Button,
  Card,
  ConfirmModal,
  Field,
  Input,
  ListSkeleton,
  Modal,
  paginate,
  Pagination,
  Select,
  StatCard,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr, formatEgp, PAYMENT_METHOD_LABELS } from '@/lib/formatters';
import type { PaymentMethod } from '@/types/domain';

type Preset = 'today' | 'week' | 'month' | 'custom';

function toIsoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function FinancePage() {
  const qc = useQueryClient();
  const [preset, setPreset] = useState<Preset>('today');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [expModalOpen, setExpModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<{
    id: string;
    title: string;
    category: string;
    amount: string;
    paymentMethod: PaymentMethod;
  } | null>(null);
  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState<{
    id: string;
    title: string;
    amount: string;
  } | null>(null);
  const [expSearch, setExpSearch] = useState('');
  const [expPage, setExpPage] = useState(1);

  useEffect(() => {
    const today = toIsoDate(new Date());
    setFromDate(today);
    setToDate(today);
  }, []);

  const applyPreset = (p: Preset) => {
    setPreset(p);
    const now = new Date();
    const today = toIsoDate(now);
    if (p === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (p === 'week') {
      const start = new Date(now);
      start.setDate(start.getDate() - 6);
      setFromDate(toIsoDate(start));
      setToDate(today);
    } else if (p === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setFromDate(toIsoDate(start));
      setToDate(today);
    }
  };

  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('SUPPLIES');
  const [expAmount, setExpAmount] = useState(0);
  const [expMethod, setExpMethod] = useState<PaymentMethod>('CASH');

  const { data: daily, isLoading: dailyLoading } = useQuery({
    queryKey: ['closing-daily', fromDate, toDate],
    queryFn: async () => {
      const { data } = await apiClient.get('/closings/daily', {
        params: { from: fromDate, to: toDate },
      });
      return data;
    },
    enabled: Boolean(fromDate && toDate),
  });

  const { data: monthly, isLoading: monthlyLoading } = useQuery({
    queryKey: ['closing-monthly'],
    queryFn: async () => {
      const { data } = await apiClient.get('/closings/monthly');
      return data;
    },
  });

  const { data: expenses = [], isLoading: expLoading } = useQuery({
    queryKey: ['expenses'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        Array<{
          id: string;
          title: string;
          category: string;
          amount: string;
          paymentMethod: PaymentMethod;
          incurredAt: string;
        }>
      >('/expenses');
      return data;
    },
  });

  const filteredExpenses = useMemo(() => {
    const q = expSearch.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q),
    );
  }, [expenses, expSearch]);

  const paginatedExpenses = useMemo(
    () => paginate(filteredExpenses, expPage),
    [filteredExpenses, expPage],
  );

  const invalidateFinance = () => {
    qc.invalidateQueries({ queryKey: ['expenses'] });
    qc.invalidateQueries({ queryKey: ['closing-daily'] });
    qc.invalidateQueries({ queryKey: ['closing-monthly'] });
    qc.invalidateQueries({ queryKey: ['owner-dashboard'] });
  };

  const saveExpense = useMutation({
    mutationFn: async () => {
      const payload = {
        title: expTitle,
        category: expCategory,
        amount: Number(expAmount),
        paymentMethod: expMethod,
      };
      if (editingExpense) {
        await apiClient.patch(`/expenses/${editingExpense.id}`, payload);
      } else {
        await apiClient.post('/expenses', payload);
      }
    },
    onSuccess: () => {
      setExpModalOpen(false);
      setEditingExpense(null);
      setExpTitle('');
      setExpAmount(0);
      invalidateFinance();
    },
  });

  const deleteExpense = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/expenses/${id}`);
    },
    onSuccess: () => {
      setDeleteExpenseTarget(null);
      invalidateFinance();
    },
  });

  return (
    <DashboardShell
      title="التقفيل اليومي والشهري والمصروفات"
      subtitle="مطابقة الخزينة (كاش / إنستا باي / فودافون كاش) وصافي الربح الحقيقي"
      actions={
        <Button
          onClick={() => {
            setEditingExpense(null);
            setExpTitle('');
            setExpCategory('SUPPLIES');
            setExpAmount(0);
            setExpMethod('CASH');
            setExpModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>تسجيل مصروف</span>
        </Button>
      }
    >
      {/* Enhanced Date Range Filter Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 ml-1">
            <Calendar className="h-4 w-4 text-red-500" />
            <span>تصفية الفترة:</span>
          </span>
          {(
            [
              ['today', 'اليوم'],
              ['week', 'آخر 7 أيام'],
              ['month', 'هذا الشهر'],
              ['custom', 'فترة مخصصة'],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={preset === key ? 'primary' : 'secondary'}
              onClick={() => applyPreset(key)}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-400">من:</span>
            <DatePicker
              className="w-36"
              value={fromDate}
              onChange={(val) => {
                setPreset('custom');
                setFromDate(val);
              }}
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-400">إلى:</span>
            <DatePicker
              className="w-36"
              value={toDate}
              onChange={(val) => {
                setPreset('custom');
                setToDate(val);
              }}
            />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="إجمالي تحصيل الفترة"
          value={formatEgp(daily?.totalCollected ?? 0)}
          loading={dailyLoading}
        />
        <StatCard
          label="صافي الكاش بالدرج"
          value={formatEgp(daily?.netDrawerCash ?? 0)}
          loading={dailyLoading}
        />
        <StatCard
          label="تحصيل الشهر الإجمالي"
          value={formatEgp(monthly?.grossRevenue ?? 0)}
          loading={monthlyLoading}
        />
        <StatCard
          label="صافي ربح الشهر"
          value={formatEgp(monthly?.trueNetProfit ?? 0)}
          sub={`عمولات المدربين: ${formatEgp(monthly?.totalCoachCommissions ?? 0)}`}
          loading={monthlyLoading}
        />
      </div>

      <Card className="space-y-3">
        <h2 className="font-bold text-white">تقفيل الفترة حسب وسيلة الدفع</h2>
        {dailyLoading ? (
          <ListSkeleton count={3} />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(['CASH', 'INSTAPAY', 'VODAFONE_CASH'] as const).map((m) => (
              <div
                key={m}
                className="flex justify-between items-center rounded-xl bg-zinc-950 border border-zinc-800 px-4 py-3 text-sm"
              >
                <span className="text-zinc-300">{PAYMENT_METHOD_LABELS[m]}</span>
                <span className="font-bold text-white">
                  {formatEgp(daily?.byMethod?.[m] ?? 0)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-white">سجل المصروفات</h2>
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="h-4 w-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                className="pr-9"
                placeholder="بحث في المصروفات..."
                value={expSearch}
                onChange={(e) => {
                  setExpSearch(e.target.value);
                  setExpPage(1);
                }}
              />
            </div>
            {expSearch ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setExpSearch('');
                  setExpPage(1);
                }}
              >
                إعادة ضبط
              </Button>
            ) : null}
          </div>
        </div>
        {expLoading ? (
          <ListSkeleton count={4} />
        ) : filteredExpenses.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6 text-center">
            لا توجد مصروفات مطابقة.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              {paginatedExpenses.items.map((e) => (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-medium text-white">{e.title}</span>
                    <span className="mr-2 text-xs text-zinc-400">
                      ({e.category} • {PAYMENT_METHOD_LABELS[e.paymentMethod]} • {formatDateAr(e.incurredAt)})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-rose-400">
                      -{formatEgp(e.amount)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingExpense(e);
                        setExpTitle(e.title);
                        setExpCategory(e.category);
                        setExpAmount(Number(e.amount));
                        setExpMethod(e.paymentMethod);
                        setExpModalOpen(true);
                      }}
                      title="تعديل المصروف"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-400 hover:text-rose-300 hover:bg-rose-950/50"
                      onClick={() => setDeleteExpenseTarget(e)}
                      title="حذف المصروف"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              page={paginatedExpenses.currentPage}
              totalItems={filteredExpenses.length}
              onPageChange={setExpPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={expModalOpen}
        onClose={() => {
          setExpModalOpen(false);
          setEditingExpense(null);
        }}
        title={editingExpense ? `تعديل المصروف: ${editingExpense.title}` : 'تسجيل مصروف تشغيلي'}
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <Field label="بيان المصروف">
            <Input
              placeholder="مثال: أدوات نظافة وتعقيم"
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
            />
          </Field>
          <Field label="المبلغ (ج.م)">
            <Input
              type="number"
              value={expAmount || ''}
              onChange={(e) => setExpAmount(Number(e.target.value))}
            />
          </Field>
          <Field label="التصنيف">
            <Select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
            >
              <option value="RENT">إيجار</option>
              <option value="UTILITIES">كهرباء ومياه</option>
              <option value="CLEANING">نظافة</option>
              <option value="SUPPLIES">مستلزمات</option>
              <option value="MAINTENANCE">صيانة</option>
              <option value="MARKETING">تسويق</option>
              <option value="OTHER">أخرى</option>
            </Select>
          </Field>
          <Field label="وسيلة الدفع">
            <Select
              value={expMethod}
              onChange={(e) => setExpMethod(e.target.value as PaymentMethod)}
            >
              <option value="CASH">كاش</option>
              <option value="INSTAPAY">إنستا باي</option>
              <option value="VODAFONE_CASH">فودافون كاش</option>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button
            variant="ghost"
            onClick={() => {
              setExpModalOpen(false);
              setEditingExpense(null);
            }}
          >
            إلغاء
          </Button>
          <Button
            onClick={() => saveExpense.mutate()}
            disabled={!expTitle || expAmount <= 0 || saveExpense.isPending}
          >
            {saveExpense.isPending
              ? 'جاري الحفظ...'
              : editingExpense
                ? 'حفظ التعديلات'
                : 'تسجيل المصروف'}
          </Button>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteExpenseTarget)}
        onClose={() => setDeleteExpenseTarget(null)}
        onConfirm={() => {
          if (deleteExpenseTarget) deleteExpense.mutate(deleteExpenseTarget.id);
        }}
        loading={deleteExpense.isPending}
        message={
          deleteExpenseTarget
            ? `هل أنت متأكد من حذف المصروف "${deleteExpenseTarget.title}" (${formatEgp(deleteExpenseTarget.amount)})؟`
            : ''
        }
      />
    </DashboardShell>
  );
}
