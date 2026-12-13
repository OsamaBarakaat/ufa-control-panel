'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PauseCircle, PlayCircle, Plus, Search, Wallet } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  ListSkeleton,
  Modal,
  Select,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import {
  DISCIPLINE_LABELS,
  formatDateAr,
  formatEgp,
} from '@/lib/formatters';
import type {
  Coach,
  Discipline,
  OwnershipType,
  PaymentMethod,
  Trainee,
} from '@/types/domain';

export default function TraineesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [discipline, setDiscipline] = useState<Discipline>('MMA');
  const [ownershipType, setOwnershipType] =
    useState<OwnershipType>('ACADEMY_DIRECT');
  const [coachId, setCoachId] = useState('');

  // Subscription Modal (supports choosing coach per subscription!)
  const [subTarget, setSubTarget] = useState<Trainee | null>(null);
  const [subOwnership, setSubOwnership] =
    useState<OwnershipType>('ACADEMY_DIRECT');
  const [subCoachId, setSubCoachId] = useState('');
  const [totalSessions, setTotalSessions] = useState(12);
  const [durationDays, setDurationDays] = useState(30);
  const [packagePrice, setPackagePrice] = useState(1000);
  const [initialPaidAmount, setInitialPaidAmount] = useState(1000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');

  const [paySubId, setPaySubId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CASH');

  const [freezeSubId, setFreezeSubId] = useState<string | null>(null);
  const [freezeDays, setFreezeDays] = useState(7);
  const [freezeReason, setFreezeReason] = useState('طلب المتدرب');

  const { data: trainees = [], isLoading } = useQuery({
    queryKey: ['trainees', search],
    queryFn: async () => {
      const { data } = await apiClient.get<Trainee[]>('/trainees', {
        params: search ? { q: search } : undefined,
      });
      return data;
    },
  });

  const { data: coaches = [] } = useQuery({
    queryKey: ['coaches-list'],
    queryFn: async () => {
      const { data } = await apiClient.get<Coach[]>('/coaches');
      return data;
    },
  });

  const createTrainee = useMutation({
    mutationFn: async () => {
      await apiClient.post('/trainees', {
        fullName,
        phone,
        discipline,
        ownershipType,
        coachId: ownershipType === 'COACH_AFFILIATED' ? coachId : undefined,
      });
    },
    onSuccess: () => {
      setShowAddModal(false);
      setFullName('');
      setPhone('');
      qc.invalidateQueries({ queryKey: ['trainees'] });
    },
  });

  const createSub = useMutation({
    mutationFn: async () => {
      if (!subTarget) return;
      await apiClient.post('/subscriptions', {
        traineeId: subTarget.id,
        ownershipType: subOwnership,
        coachId: subOwnership === 'COACH_AFFILIATED' ? subCoachId : undefined,
        totalSessions: Number(totalSessions),
        durationDays: Number(durationDays),
        packagePrice: Number(packagePrice),
        initialPaidAmount: Number(initialPaidAmount),
        paymentMethod,
      });
    },
    onSuccess: () => {
      setSubTarget(null);
      qc.invalidateQueries({ queryKey: ['trainees'] });
    },
  });

  const recordPayment = useMutation({
    mutationFn: async () => {
      if (!paySubId) return;
      await apiClient.post('/payments', {
        subscriptionId: paySubId,
        amountPaid: Number(payAmount),
        paymentMethod: payMethod,
      });
    },
    onSuccess: () => {
      setPaySubId(null);
      qc.invalidateQueries({ queryKey: ['trainees'] });
    },
  });

  const freezeMutation = useMutation({
    mutationFn: async () => {
      if (!freezeSubId || freezeDays <= 0) return;
      await apiClient.post(`/subscriptions/${freezeSubId}/freeze`, {
        days: Number(freezeDays),
        reason: freezeReason || 'طلب المتدرب',
      });
    },
    onSuccess: () => {
      setFreezeSubId(null);
      qc.invalidateQueries({ queryKey: ['trainees'] });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async (subId: string) => {
      await apiClient.post(`/subscriptions/${subId}/resume`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['trainees'] }),
  });

  return (
    <DashboardShell
      title="المتدربين والاشتراكات"
      subtitle="إمكانية اشتراك المتدرب مع أكثر من مدرب أو برنامج في نفس الوقت بأكواد رقمية"
      actions={
        <Button onClick={() => setShowAddModal(true)}>
          <Plus className="h-4 w-4" />
          <span>متدرب جديد</span>
        </Button>
      }
    >
      <Card className="space-y-4">
        <div className="relative">
          <Search className="absolute right-3.5 top-3 h-4 w-4 text-zinc-500" />
          <Input
            className="pr-10"
            placeholder="ابحث بالاسم أو الهاتف أو الكود الرقمي..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {isLoading ? (
          <ListSkeleton count={5} />
        ) : trainees.length === 0 ? (
          <p className="text-sm text-zinc-400 py-8 text-center">
            لا توجد نتائج مطابقة.
          </p>
        ) : (
          <div className="space-y-3">
            {trainees.map((t) => {
              const subs = t.subscriptions ?? [];
              return (
                <div
                  key={t.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 space-y-3 hover:border-zinc-700 transition"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-white">
                          {t.fullName}
                        </span>
                        <Badge>{t.code}</Badge>
                        <Badge tone="info">
                          {DISCIPLINE_LABELS[t.discipline]}
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-400">{t.phone}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSubTarget(t);
                        setSubOwnership(t.ownershipType);
                        setSubCoachId(t.coachId ?? '');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة اشتراك</span>
                    </Button>
                  </div>

                  {subs.length > 0 ? (
                    <div className="space-y-2 border-t border-zinc-800/80 pt-2.5">
                      {subs.map((sub) => (
                        <div
                          key={sub.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-900/60 px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              tone={
                                sub.status === 'ACTIVE'
                                  ? 'success'
                                  : sub.status === 'FROZEN'
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {sub.status}
                            </Badge>
                            {sub.coach ? (
                              <Badge tone="info">
                                كابتن: {sub.coach.nameAr}
                              </Badge>
                            ) : (
                              <Badge tone="success">أكاديمية مباشر</Badge>
                            )}
                            <span className="text-zinc-300">
                              المتبقي: {sub.remainingSessions}/{sub.totalSessions} حصة
                            </span>
                            <span className="text-zinc-400">
                              ينتهي: {formatDateAr(sub.expiresAt)}
                            </span>
                            {Number(sub.remainingBalance) > 0 ? (
                              <Badge tone="warning">
                                متبقي: {formatEgp(sub.remainingBalance)}
                              </Badge>
                            ) : null}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {Number(sub.remainingBalance) > 0 ? (
                              <Button
                                size="sm"
                                onClick={() => {
                                  setPaySubId(sub.id);
                                  setPayAmount(Number(sub.remainingBalance));
                                }}
                              >
                                <Wallet className="h-3.5 w-3.5" />
                                <span>سداد</span>
                              </Button>
                            ) : null}
                            {sub.status === 'ACTIVE' ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setFreezeDays(7);
                                  setFreezeReason('طلب المتدرب');
                                  setFreezeSubId(sub.id);
                                }}
                              >
                                <PauseCircle className="h-3.5 w-3.5" />
                                <span>تجميد</span>
                              </Button>
                            ) : null}
                            {sub.status === 'FROZEN' ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => resumeMutation.mutate(sub.id)}
                              >
                                <PlayCircle className="h-3.5 w-3.5" />
                                <span>فك التجميد</span>
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      لا يوجد اشتراك حالياً
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Add Trainee Modal */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="تسجيل متدرب جديد"
        subtitle="يتم إنشاء كود رقمي تلقائياً للمتدرب فور الحفظ"
        maxWidth="max-w-xl"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="الاسم الكامل">
            <Input
              placeholder="الاسم الثلاثي"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          <Field label="رقم الهاتف">
            <Input
              placeholder="010..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          <Field label="اللعبة الأساسية">
            <Select
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as Discipline)}
            >
              {Object.entries(DISCIPLINE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="التبعية الافتراضية">
            <Select
              value={ownershipType}
              onChange={(e) => setOwnershipType(e.target.value as OwnershipType)}
            >
              <option value="ACADEMY_DIRECT">تابع للأكاديمية (100%)</option>
              <option value="COACH_AFFILIATED">تابع لمدرب</option>
            </Select>
          </Field>
          {ownershipType === 'COACH_AFFILIATED' ? (
            <Field label="اختر الكابتن" className="md:col-span-2">
              <Select
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
              >
                <option value="">اختر الكابتن...</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setShowAddModal(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => createTrainee.mutate()}
            disabled={createTrainee.isPending || !fullName || !phone}
          >
            {createTrainee.isPending ? 'جاري الحفظ...' : 'حفظ المتدرب'}
          </Button>
        </div>
      </Modal>

      {/* New Subscription Modal (Per-Subscription Coach!) */}
      <Modal
        open={Boolean(subTarget)}
        onClose={() => setSubTarget(null)}
        title={`إضافة اشتراك — ${subTarget?.fullName ?? ''}`}
        subtitle="يمكنك اختيار مدرب مختلف لكل اشتراك لنفس المتدرب"
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <Field label="تبعية هذا الاشتراك">
            <Select
              value={subOwnership}
              onChange={(e) =>
                setSubOwnership(e.target.value as OwnershipType)
              }
            >
              <option value="ACADEMY_DIRECT">تابع للأكاديمية (100%)</option>
              <option value="COACH_AFFILIATED">تابع لمدرب</option>
            </Select>
          </Field>

          {subOwnership === 'COACH_AFFILIATED' ? (
            <Field label="الكابتن المسؤول عن هذا الاشتراك">
              <Select
                value={subCoachId}
                onChange={(e) => setSubCoachId(e.target.value)}
              >
                <option value="">اختر الكابتن...</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <Field label="عدد الحصص">
              <Input
                type="number"
                value={totalSessions}
                onChange={(e) => setTotalSessions(Number(e.target.value))}
              />
            </Field>
            <Field label="المدة (أيام)">
              <Input
                type="number"
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value))}
              />
            </Field>
            <Field label="سعر الباقة (ج.م)">
              <Input
                type="number"
                value={packagePrice}
                onChange={(e) => setPackagePrice(Number(e.target.value))}
              />
            </Field>
            <Field label="المدفوع الآن (ج.م)">
              <Input
                type="number"
                value={initialPaidAmount}
                onChange={(e) => setInitialPaidAmount(Number(e.target.value))}
              />
            </Field>
          </div>
          <Field label="طريقة الدفع">
            <Select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as PaymentMethod)
              }
            >
              <option value="CASH">كاش</option>
              <option value="INSTAPAY">إنستا باي</option>
              <option value="VODAFONE_CASH">فودافون كاش</option>
            </Select>
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setSubTarget(null)}>
            إلغاء
          </Button>
          <Button
            onClick={() => createSub.mutate()}
            disabled={createSub.isPending}
          >
            تأكيد الاشتراك
          </Button>
        </div>
      </Modal>

      {/* Partial Payment Modal */}
      <Modal
        open={Boolean(paySubId)}
        onClose={() => setPaySubId(null)}
        title="تحصيل دفعة من المتبقي"
        maxWidth="max-w-sm"
      >
        <Field label="المبلغ المدفوع (ج.م)">
          <Input
            type="number"
            value={payAmount}
            onChange={(e) => setPayAmount(Number(e.target.value))}
          />
        </Field>
        <Field label="طريقة الدفع">
          <Select
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
          >
            <option value="CASH">كاش</option>
            <option value="INSTAPAY">إنستا باي</option>
            <option value="VODAFONE_CASH">فودافون كاش</option>
          </Select>
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setPaySubId(null)}>
            إلغاء
          </Button>
          <Button
            onClick={() => recordPayment.mutate()}
            disabled={recordPayment.isPending}
          >
            تأكيد الدفع
          </Button>
        </div>
      </Modal>

      <Modal
        open={Boolean(freezeSubId)}
        onClose={() => setFreezeSubId(null)}
        title="تجميد الاشتراك"
        maxWidth="max-w-sm"
      >
        <Field label="عدد أيام التجميد">
          <Input
            type="number"
            min={1}
            value={freezeDays}
            onChange={(e) => setFreezeDays(Number(e.target.value))}
          />
        </Field>
        <Field label="سبب التجميد">
          <Input
            value={freezeReason}
            onChange={(e) => setFreezeReason(e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setFreezeSubId(null)}>
            إلغاء
          </Button>
          <Button
            onClick={() => freezeMutation.mutate()}
            disabled={freezeMutation.isPending || freezeDays <= 0}
          >
            {freezeMutation.isPending ? 'جاري التجميد...' : 'تأكيد التجميد'}
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
