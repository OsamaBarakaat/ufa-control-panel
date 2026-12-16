'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, HeartPulse, PauseCircle, PlayCircle, Plus, Search, Wallet } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  ListSkeleton,
  Modal,
  paginate,
  Pagination,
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

type TraineeFilter = 'ALL' | 'ACTIVE' | 'EXPIRING' | 'ENDED' | 'BALANCE_DUE';

function todayIsoDate(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDaysIsoDate(baseIso: string, days: number): string {
  const d = baseIso ? new Date(`${baseIso}T12:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return todayIsoDate();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function isExpiringSub(sub: { status: string; expiresAt: string; remainingSessions: number }) {
  if (sub.status !== 'ACTIVE') return false;
  const threeDaysFromNow = new Date();
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
  return new Date(sub.expiresAt) <= threeDaysFromNow || sub.remainingSessions <= 2;
}

export default function TraineesPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TraineeFilter>('ALL');
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [discipline, setDiscipline] = useState<Discipline>('MMA');
  const [ownershipType, setOwnershipType] =
    useState<OwnershipType>('ACADEMY_DIRECT');
  const [coachId, setCoachId] = useState('');
  const [coachTrackId, setCoachTrackId] = useState('');
  const [traineeNotes, setTraineeNotes] = useState('');
  const [traineeHealthNotes, setTraineeHealthNotes] = useState('');

  // Edit Trainee / Health Notes Modal
  const [editTarget, setEditTarget] = useState<Trainee | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editDiscipline, setEditDiscipline] = useState<Discipline>('MMA');
  const [editHealthNotes, setEditHealthNotes] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');
  const [includeSub, setIncludeSub] = useState(true);
  const [addSubSessions, setAddSubSessions] = useState(8);
  const [addSubStartDate, setAddSubStartDate] = useState('');
  const [addSubExpiresAt, setAddSubExpiresAt] = useState('');
  const [addSubPrice, setAddSubPrice] = useState(1000);
  const [addSubPaid, setAddSubPaid] = useState(1000);
  const [addSubMethod, setAddSubMethod] = useState<PaymentMethod>('CASH');
  const [addSubNotes, setAddSubNotes] = useState('');
  const [addError, setAddError] = useState('');

  // Subscription Modal (supports choosing coach per subscription!)
  const [subTarget, setSubTarget] = useState<Trainee | null>(null);
  const [subOwnership, setSubOwnership] =
    useState<OwnershipType>('ACADEMY_DIRECT');
  const [subCoachId, setSubCoachId] = useState('');
  const [subCoachTrackId, setSubCoachTrackId] = useState('');
  const [totalSessions, setTotalSessions] = useState(12);
  const [subStartDate, setSubStartDate] = useState('');
  const [subExpiresAt, setSubExpiresAt] = useState('');

  useEffect(() => {
    const today = todayIsoDate();
    const plus30 = addDaysIsoDate(today, 30);
    setAddSubStartDate((prev) => prev || today);
    setAddSubExpiresAt((prev) => prev || plus30);
    setSubStartDate((prev) => prev || today);
    setSubExpiresAt((prev) => prev || plus30);
  }, []);
  const [packagePrice, setPackagePrice] = useState(1000);
  const [initialPaidAmount, setInitialPaidAmount] = useState(1000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [subNotes, setSubNotes] = useState('');
  const [subError, setSubError] = useState('');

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

  const filterCounts = useMemo(() => {
    let active = 0;
    let expiring = 0;
    let ended = 0;
    let balanceDue = 0;

    for (const t of trainees) {
      const subs = t.subscriptions ?? [];
      const hasActive = subs.some((s) => s.status === 'ACTIVE');
      const hasExpiring = subs.some((s) => isExpiringSub(s));
      const hasEndedOnly =
        !hasActive &&
        subs.some((s) => s.status === 'COMPLETED' || s.status === 'EXPIRED');
      const hasBalance = subs.some((s) => Number(s.remainingBalance) > 0);

      if (hasActive) active++;
      if (hasExpiring) expiring++;
      if (hasEndedOnly) ended++;
      if (hasBalance) balanceDue++;
    }

    return {
      ALL: trainees.length,
      ACTIVE: active,
      EXPIRING: expiring,
      ENDED: ended,
      BALANCE_DUE: balanceDue,
    };
  }, [trainees]);

  const filteredTrainees = useMemo(() => {
    if (statusFilter === 'ALL') return trainees;
    return trainees.filter((t) => {
      const subs = t.subscriptions ?? [];
      if (statusFilter === 'ACTIVE') {
        return subs.some((s) => s.status === 'ACTIVE');
      }
      if (statusFilter === 'EXPIRING') {
        return subs.some((s) => isExpiringSub(s));
      }
      if (statusFilter === 'ENDED') {
        return (
          !subs.some((s) => s.status === 'ACTIVE') &&
          subs.some((s) => s.status === 'COMPLETED' || s.status === 'EXPIRED')
        );
      }
      if (statusFilter === 'BALANCE_DUE') {
        return subs.some((s) => Number(s.remainingBalance) > 0);
      }
      return true;
    });
  }, [trainees, statusFilter]);

  const paginatedTrainees = useMemo(
    () => paginate(filteredTrainees, page),
    [filteredTrainees, page],
  );

  const invalidateAllRelated = () => {
    qc.invalidateQueries({ queryKey: ['trainees'] });
    qc.invalidateQueries({ queryKey: ['expiring-soon'] });
    qc.invalidateQueries({ queryKey: ['ended-subscriptions'] });
    qc.invalidateQueries({ queryKey: ['owner-dashboard'] });
    qc.invalidateQueries({ queryKey: ['payments'] });
    qc.invalidateQueries({ queryKey: ['coaches-list'] });
  };

  const createTrainee = useMutation({
    mutationFn: async () => {
      await apiClient.post('/trainees', {
        fullName,
        phone,
        whatsappPhone: whatsappPhone.trim() || undefined,
        discipline,
        ownershipType,
        coachId: ownershipType === 'COACH_AFFILIATED' ? coachId : undefined,
        notes: traineeNotes.trim() || undefined,
        healthNotes: traineeHealthNotes.trim() || undefined,
        subscription: includeSub
          ? {
              ownershipType,
              coachId:
                ownershipType === 'COACH_AFFILIATED' ? coachId : undefined,
              coachTrackId:
                ownershipType === 'COACH_AFFILIATED' && coachTrackId
                  ? coachTrackId
                  : undefined,
              totalSessions: Number(addSubSessions),
              startDate: addSubStartDate
                ? new Date(`${addSubStartDate}T00:00:00`).toISOString()
                : undefined,
              expiresAt: addSubExpiresAt
                ? new Date(`${addSubExpiresAt}T23:59:59`).toISOString()
                : undefined,
              packagePrice: Number(addSubPrice),
              initialPaidAmount: Number(addSubPaid),
              paymentMethod: addSubMethod,
              notes: addSubNotes.trim() || undefined,
            }
          : undefined,
      });
    },
    onSuccess: () => {
      setShowAddModal(false);
      setFullName('');
      setPhone('');
      setWhatsappPhone('');
      setTraineeNotes('');
      setTraineeHealthNotes('');
      setCoachTrackId('');
      setAddSubNotes('');
      setAddError('');
      invalidateAllRelated();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'حدث خطأ أثناء حفظ المتدرب';
      setAddError(Array.isArray(msg) ? msg.join('، ') : msg);
    },
  });

  const updateTrainee = useMutation({
    mutationFn: async () => {
      if (!editTarget) return;
      await apiClient.patch(`/trainees/${editTarget.id}`, {
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        whatsappPhone: editWhatsapp.trim() || null,
        discipline: editDiscipline,
        healthNotes: editHealthNotes.trim() || null,
        notes: editNotes.trim() || null,
      });
    },
    onSuccess: () => {
      setEditTarget(null);
      setEditError('');
      invalidateAllRelated();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'حدث خطأ أثناء تعديل بيانات المتدرب';
      setEditError(Array.isArray(msg) ? msg.join('، ') : msg);
    },
  });

  const createSub = useMutation({
    mutationFn: async () => {
      if (!subTarget) return;
      await apiClient.post('/subscriptions', {
        traineeId: subTarget.id,
        ownershipType: subOwnership,
        coachId: subOwnership === 'COACH_AFFILIATED' ? subCoachId : undefined,
        coachTrackId:
          subOwnership === 'COACH_AFFILIATED' && subCoachTrackId
            ? subCoachTrackId
            : undefined,
        totalSessions: Number(totalSessions),
        startDate: subStartDate
          ? new Date(`${subStartDate}T00:00:00`).toISOString()
          : undefined,
        expiresAt: subExpiresAt
          ? new Date(`${subExpiresAt}T23:59:59`).toISOString()
          : undefined,
        packagePrice: Number(packagePrice),
        initialPaidAmount: Number(initialPaidAmount),
        paymentMethod,
        notes: subNotes.trim() || undefined,
      });
    },
    onSuccess: () => {
      setSubTarget(null);
      setSubCoachTrackId('');
      setSubNotes('');
      setSubError('');
      invalidateAllRelated();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'حدث خطأ أثناء إضافة الاشتراك';
      setSubError(Array.isArray(msg) ? msg.join('، ') : msg);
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
      invalidateAllRelated();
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
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute right-3.5 top-3 h-4 w-4 text-zinc-500" />
            <Input
              className="pr-10"
              placeholder="ابحث بالاسم أو الهاتف أو الكود الرقمي..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          {(search || statusFilter !== 'ALL') ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearch('');
                setStatusFilter('ALL');
                setPage(1);
              }}
            >
              إعادة ضبط
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: `الكل (${filterCounts.ALL})` },
              { key: 'ACTIVE', label: `نشط (${filterCounts.ACTIVE})` },
              {
                key: 'EXPIRING',
                label: `قارب على الانتهاء (${filterCounts.EXPIRING})`,
              },
              {
                key: 'ENDED',
                label: `اشتراكهم انتهى (${filterCounts.ENDED})`,
              },
              {
                key: 'BALANCE_DUE',
                label: `عليهم متبقي مالي (${filterCounts.BALANCE_DUE})`,
              },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition cursor-pointer border ${
                  active
                    ? 'bg-orange-500 text-zinc-950 border-orange-500 font-semibold'
                    : 'bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <ListSkeleton count={5} />
        ) : filteredTrainees.length === 0 ? (
          <p className="text-sm text-zinc-400 py-8 text-center">
            لا توجد نتائج مطابقة.
          </p>
        ) : (
          <>
            <div className="space-y-3">
              {paginatedTrainees.items.map((t) => {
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
                      {t.healthNotes ? (
                        <p className="text-xs text-rose-300 bg-rose-950/50 border border-rose-800/60 rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 mt-1">
                          <HeartPulse className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                          <span>ملاحظات صحية: {t.healthNotes}</span>
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditTarget(t);
                          setEditFullName(t.fullName);
                          setEditPhone(t.phone);
                          setEditWhatsapp(t.whatsappPhone ?? '');
                          setEditDiscipline(t.discipline);
                          setEditHealthNotes(t.healthNotes ?? '');
                          setEditNotes(t.notes ?? '');
                          setEditError('');
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>تعديل / ملاحظات صحية</span>
                      </Button>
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
                              بداية: {formatDateAr(sub.startDate)}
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
                                disabled={resumeMutation.isPending}
                                onClick={() => resumeMutation.mutate(sub.id)}
                              >
                                <PlayCircle className="h-3.5 w-3.5" />
                                <span>
                                  {resumeMutation.isPending
                                    ? 'جاري الفك...'
                                    : 'فك التجميد'}
                                </span>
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
            <Pagination
              page={paginatedTrainees.currentPage}
              totalItems={filteredTrainees.length}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Add Trainee Modal (with optional Initial Subscription + Payment) */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="تسجيل متدرب جديد واشتراكه"
        subtitle="يتم إنشاء كود رقمي تلقائياً وتسجيل الاشتراك والدفعة المبدئية في خطوة واحدة"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          {addError ? (
            <div className="rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              {addError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="اسم المشترك *">
              <Input
                placeholder="الاسم الثلاثي"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </Field>
            <Field label="رقم الهاتف *">
              <Input
                placeholder="010..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label="رقم الواتساب (إن اختلف)">
              <Input
                placeholder="اختياري"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label="اسم الكلاس / اللعبة *">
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
            <Field label="التبعية / الكابتن">
              <Select
                value={ownershipType}
                onChange={(e) =>
                  setOwnershipType(e.target.value as OwnershipType)
                }
              >
                <option value="ACADEMY_DIRECT">تابع للأكاديمية (100%)</option>
                <option value="COACH_AFFILIATED">تابع لكابتن</option>
              </Select>
            </Field>
            {ownershipType === 'COACH_AFFILIATED' ? (
              <>
                <Field label="اختر الكابتن *">
                  <Select
                    value={coachId}
                    onChange={(e) => {
                      setCoachId(e.target.value);
                      setCoachTrackId('');
                    }}
                  >
                    <option value="">اختر الكابتن...</option>
                    {coaches.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </Select>
                </Field>
                {(coaches.find((c) => c.id === coachId)?.tracks?.length ?? 0) > 0 ? (
                  <Field label="برنامج / حساب الكابتن (اختياري)">
                    <Select
                      value={coachTrackId}
                      onChange={(e) => setCoachTrackId(e.target.value)}
                    >
                      <option value="">
                        البرنامج الأساسي (
                        {DISCIPLINE_LABELS[
                          coaches.find((c) => c.id === coachId)!.discipline
                        ]}
                        )
                      </option>
                      {coaches
                        .find((c) => c.id === coachId)
                        ?.tracks?.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.nameAr}
                          </option>
                        ))}
                    </Select>
                  </Field>
                ) : null}
              </>
            ) : (
              <Field label="ملاحظات المتدرب (اختياري)">
                <Input
                  placeholder="مثال: سن الطفل، مستوى..."
                  value={traineeNotes}
                  onChange={(e) => setTraineeNotes(e.target.value)}
                />
              </Field>
            )}
            <Field label="ملاحظات صحية (إصابات / حساسية / أمراض مزمنة)" className="md:col-span-2">
              <Input
                placeholder="مثال: إصابة ركبة، حساسية صدر، ضغط..."
                value={traineeHealthNotes}
                onChange={(e) => setTraineeHealthNotes(e.target.value)}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSub}
              onChange={(e) => setIncludeSub(e.target.checked)}
              className="h-4 w-4 accent-orange-500 rounded"
            />
            <span className="text-sm font-medium text-zinc-100">
              تسجيل الاشتراك والمدفوعات الآن (مطابق لسجل الاشتراكات)
            </span>
          </label>

          {includeSub ? (
            <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-400">
                  بيانات الاشتراك والدفع
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const today = todayIsoDate();
                      setAddSubSessions(1);
                      setAddSubStartDate(today);
                      setAddSubExpiresAt(today);
                      setAddSubPrice(200);
                      setAddSubPaid(200);
                    }}
                  >
                    حصة واحدة (Drop-in)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const today = todayIsoDate();
                      setAddSubSessions(8);
                      setAddSubStartDate(today);
                      setAddSubExpiresAt(addDaysIsoDate(today, 30));
                      setAddSubPrice(1000);
                      setAddSubPaid(1000);
                    }}
                  >
                    8 حصص / شهر
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const today = todayIsoDate();
                      setAddSubSessions(12);
                      setAddSubStartDate(today);
                      setAddSubExpiresAt(addDaysIsoDate(today, 30));
                    }}
                  >
                    12 حصة / شهر
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="بداية الاشتراك">
                  <DatePicker
                    value={addSubStartDate}
                    onChange={setAddSubStartDate}
                    placeholder="تاريخ البداية"
                  />
                </Field>
                <Field label="نهاية الاشتراك">
                  <DatePicker
                    value={addSubExpiresAt}
                    onChange={setAddSubExpiresAt}
                    placeholder="تاريخ النهاية"
                  />
                </Field>
                <Field label="عدد الحصص">
                  <Input
                    type="number"
                    min={1}
                    value={addSubSessions}
                    onChange={(e) => setAddSubSessions(Number(e.target.value))}
                  />
                </Field>
                <Field label="سعر الاشتراك (ج.م)">
                  <Input
                    type="number"
                    min={0}
                    value={addSubPrice}
                    onChange={(e) => setAddSubPrice(Number(e.target.value))}
                  />
                </Field>
                <Field label="المدفوع الآن (ج.م)">
                  <Input
                    type="number"
                    min={0}
                    value={addSubPaid}
                    onChange={(e) => setAddSubPaid(Number(e.target.value))}
                  />
                </Field>
                <Field label="طريقة الدفع">
                  <Select
                    value={addSubMethod}
                    onChange={(e) =>
                      setAddSubMethod(e.target.value as PaymentMethod)
                    }
                  >
                    <option value="CASH">كاش</option>
                    <option value="INSTAPAY">إنستا باي / تحويل</option>
                    <option value="VODAFONE_CASH">فودافون كاش</option>
                  </Select>
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Field label="ملاحظات الدفع / الاشتراك" className="flex-1 min-w-[200px]">
                  <Input
                    placeholder="مثال: كاش / تحويل / خصم خاص..."
                    value={addSubNotes}
                    onChange={(e) => setAddSubNotes(e.target.value)}
                  />
                </Field>
                <div className="pt-5">
                  <Badge
                    tone={
                      Math.max(0, addSubPrice - addSubPaid) > 0
                        ? 'warning'
                        : 'success'
                    }
                  >
                    المتبقي:{' '}
                    {formatEgp(Math.max(0, addSubPrice - addSubPaid))}
                  </Badge>
                </div>
              </div>
            </div>
          ) : null}
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setShowAddModal(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => createTrainee.mutate()}
            disabled={
              createTrainee.isPending ||
              !fullName.trim() ||
              !phone.trim() ||
              (ownershipType === 'COACH_AFFILIATED' && !coachId)
            }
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
        subtitle="يمكنك اختيار مدرب مختلف وتاريخ بداية ونهاية محددين للاشتراك"
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          {subError ? (
            <div className="rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              {subError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
              <>
                <Field label="الكابتن المسؤول عن هذا الاشتراك">
                  <Select
                    value={subCoachId}
                    onChange={(e) => {
                      setSubCoachId(e.target.value);
                      setSubCoachTrackId('');
                    }}
                  >
                    <option value="">اختر الكابتن...</option>
                    {coaches.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </Select>
                </Field>
                {(coaches.find((c) => c.id === subCoachId)?.tracks?.length ?? 0) > 0 ? (
                  <Field label="برنامج / حساب الكابتن">
                    <Select
                      value={subCoachTrackId}
                      onChange={(e) => setSubCoachTrackId(e.target.value)}
                    >
                      <option value="">
                        البرنامج الأساسي (
                        {DISCIPLINE_LABELS[
                          coaches.find((c) => c.id === subCoachId)!.discipline
                        ]}
                        )
                      </option>
                      {coaches
                        .find((c) => c.id === subCoachId)
                        ?.tracks?.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.nameAr}
                          </option>
                        ))}
                    </Select>
                  </Field>
                ) : null}
              </>
            ) : null}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="بداية الاشتراك">
              <DatePicker
                value={subStartDate}
                onChange={setSubStartDate}
                placeholder="تاريخ البداية"
              />
            </Field>
            <Field label="نهاية الاشتراك">
              <DatePicker
                value={subExpiresAt}
                onChange={setSubExpiresAt}
                placeholder="تاريخ النهاية"
              />
            </Field>
            <Field label="عدد الحصص">
              <Input
                type="number"
                min={1}
                value={totalSessions}
                onChange={(e) => setTotalSessions(Number(e.target.value))}
              />
            </Field>
            <Field label="سعر الباقة (ج.م)">
              <Input
                type="number"
                min={0}
                value={packagePrice}
                onChange={(e) => setPackagePrice(Number(e.target.value))}
              />
            </Field>
            <Field label="المدفوع الآن (ج.م)">
              <Input
                type="number"
                min={0}
                value={initialPaidAmount}
                onChange={(e) => setInitialPaidAmount(Number(e.target.value))}
              />
            </Field>
            <Field label="طريقة الدفع">
              <Select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
              >
                <option value="CASH">كاش</option>
                <option value="INSTAPAY">إنستا باي / تحويل</option>
                <option value="VODAFONE_CASH">فودافون كاش</option>
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <Field label="ملاحظات (اختياري)" className="flex-1 min-w-[200px]">
              <Input
                placeholder="مثال: كاش / تحويل..."
                value={subNotes}
                onChange={(e) => setSubNotes(e.target.value)}
              />
            </Field>
            <div className="pt-5">
              <Badge
                tone={
                  Math.max(0, packagePrice - initialPaidAmount) > 0
                    ? 'warning'
                    : 'success'
                }
              >
                المتبقي:{' '}
                {formatEgp(Math.max(0, packagePrice - initialPaidAmount))}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setSubTarget(null)}>
            إلغاء
          </Button>
          <Button
            onClick={() => createSub.mutate()}
            disabled={createSub.isPending}
          >
            {createSub.isPending ? 'جاري الحفظ...' : 'تأكيد الاشتراك'}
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
            {recordPayment.isPending ? 'جاري السداد...' : 'تأكيد الدفع'}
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

      {/* Edit Trainee & Health Notes Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={editTarget ? `تعديل بيانات: ${editTarget.fullName}` : 'تعديل المتدرب'}
        subtitle="تحديث البيانات الأساسية والملاحظات الصحية للمتدرب"
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          {editError ? (
            <div className="rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              {editError}
            </div>
          ) : null}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="الاسم الكامل *">
              <Input
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
              />
            </Field>
            <Field label="رقم الهاتف *">
              <Input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label="رقم الواتساب">
              <Input
                value={editWhatsapp}
                onChange={(e) => setEditWhatsapp(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label="اللعبة الأساسية">
              <Select
                value={editDiscipline}
                onChange={(e) =>
                  setEditDiscipline(e.target.value as Discipline)
                }
              >
                {Object.entries(DISCIPLINE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="ملاحظات صحية (إصابات / حساسية / أمراض مزمنة)">
            <Input
              placeholder="مثال: إصابة ركبة، حساسية صدر..."
              value={editHealthNotes}
              onChange={(e) => setEditHealthNotes(e.target.value)}
            />
          </Field>
          <Field label="ملاحظات عامة">
            <Input
              placeholder="أي ملاحظات أخرى..."
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setEditTarget(null)}>
            إلغاء
          </Button>
          <Button
            onClick={() => updateTrainee.mutate()}
            disabled={
              updateTrainee.isPending ||
              !editFullName.trim() ||
              !editPhone.trim()
            }
          >
            {updateTrainee.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
