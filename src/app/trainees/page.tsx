'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import {
  AlertTriangle,
  Edit3,
  HeartPulse,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  SlidersHorizontal,
  Split,
  Trash2,
  Wallet,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import { useAuth } from '@/components/providers';
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  ListSkeleton,
  Modal,
  PAGE_SIZE,
  Pagination,
  Select,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import {
  formatDateAr,
  formatEgp,
  hasPermission,
  SUBSCRIPTION_STATUS_LABELS,
} from '@/lib/formatters';
import { useDisciplines } from '@/lib/use-disciplines';
import type {
  Coach,
  Discipline,
  OwnershipType,
  PaginatedResponse,
  PaymentMethod,
  Subscription,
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

interface SplitAllocationDraft {
  coachId: string;
  coachTrackId: string;
  sessions: number;
}

const addTraineeValidationSchema = Yup.object({
  fullName: Yup.string().trim().required('يرجى إدخال اسم المشترك'),
  phone: Yup.string().trim().optional(),
  whatsappPhone: Yup.string().trim().optional(),
  discipline: Yup.string().optional(),
  ownershipType: Yup.string().oneOf(['ACADEMY_DIRECT', 'COACH_AFFILIATED']),
  coachId: Yup.string().when(['ownershipType', 'includeSub', 'isSplit'], {
    is: (ownershipType: string, includeSub: boolean, isSplit: boolean) =>
      ownershipType === 'COACH_AFFILIATED' && !(includeSub && isSplit),
    then: (s) => s.required('يرجى اختيار الكابتن عند اختيار التبعية لكابتن'),
    otherwise: (s) => s.optional(),
  }),
  includeSub: Yup.boolean(),
  totalSessions: Yup.number().when('includeSub', {
    is: true,
    then: (s) =>
      s
        .typeError('يرجى إدخال عدد الحصص')
        .min(1, 'عدد الحصص لا يقل عن 1')
        .required('يرجى إدخال عدد الحصص'),
    otherwise: (s) => s.optional(),
  }),
  packagePrice: Yup.number().when('includeSub', {
    is: true,
    then: (s) =>
      s
        .typeError('يرجى إدخال سعر السيشنز')
        .min(0, 'السعر لا يمكن أن يكون سالباً')
        .required('يرجى إدخال سعر السيشنز'),
    otherwise: (s) => s.optional(),
  }),
  startDate: Yup.string().when('includeSub', {
    is: true,
    then: (s) => s.required('يرجى تحديد تاريخ بداية الاشتراك'),
    otherwise: (s) => s.optional(),
  }),
  expiresAt: Yup.string().when('includeSub', {
    is: true,
    then: (s) =>
      s
        .required('يرجى تحديد تاريخ نهاية الاشتراك')
        .test(
          'after-start',
          'تاريخ نهاية الاشتراك يجب أن يكون بعد أو يساوي تاريخ البداية',
          function (val) {
            const { startDate } = this.parent;
            if (!val || !startDate) return true;
            return val >= startDate;
          },
        ),
    otherwise: (s) => s.optional(),
  }),
  isSplit: Yup.boolean(),
  allocations: Yup.array().when(['includeSub', 'isSplit'], {
    is: (includeSub: boolean, isSplit: boolean) => includeSub && isSplit,
    then: (s) =>
      s
        .min(1, 'يرجى إضافة مدرب واحد على الأقل')
        .test(
          'coaches-valid',
          'يرجى اختيار الكابتن وتحديد عدد الحصص لكل صف',
          (arr) =>
            Boolean(
              arr &&
                arr.every((a) => a.coachId && Number(a.sessions) >= 1),
            ),
        )
        .test('sum-matches', function (arr) {
          const total = Number(this.parent.totalSessions || 0);
          const sum = (arr ?? []).reduce(
            (acc, a) => acc + Number(a.sessions || 0),
            0,
          );
          if (sum !== total) {
            return this.createError({
              message: `مجموع حصص المدربين (${sum}) يجب أن يساوي إجمالي عدد الحصص (${total})`,
            });
          }
          return true;
        }),
    otherwise: (s) => s.optional(),
  }),
});

function SplitSessionsBuilder({
  coaches,
  totalSessions,
  allocations,
  onChange,
  errorText,
}: {
  coaches: Coach[];
  totalSessions: number;
  allocations: SplitAllocationDraft[];
  onChange: (next: SplitAllocationDraft[]) => void;
  errorText?: string;
}) {
  const { labelOf: disciplineLabel } = useDisciplines(true);
  const sum = allocations.reduce((acc, a) => acc + Number(a.sessions || 0), 0);
  const matches = sum === Number(totalSessions || 0);

  return (
    <div className="space-y-2.5 rounded-xl border border-orange-500/30 bg-orange-950/10 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-orange-300 flex items-center gap-1.5">
          <Split className="h-3.5 w-3.5" />
          <span>توزيع الحصص على المدربين</span>
        </span>
        <div className="flex items-center gap-2">
          <Badge tone={matches ? 'success' : 'danger'}>
            المجموع: {sum} / {totalSessions} حصة
          </Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              onChange([
                ...allocations,
                { coachId: '', coachTrackId: '', sessions: 1 },
              ])
            }
          >
            <Plus className="h-3 w-3" />
            <span>إضافة مدرب</span>
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {allocations.map((row, idx) => {
          const coachObj = coaches.find((c) => c.id === row.coachId);
          return (
            <div
              key={idx}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-zinc-800 bg-zinc-950 p-2"
            >
              <div className="sm:col-span-5">
                <Select
                  value={row.coachId}
                  onChange={(e) => {
                    const next = [...allocations];
                    next[idx] = {
                      ...row,
                      coachId: e.target.value,
                      coachTrackId: '',
                    };
                    onChange(next);
                  }}
                >
                  <option value="">اختر الكابتن...</option>
                  {coaches.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:col-span-4">
                {coachObj && (coachObj.tracks?.length ?? 0) > 0 ? (
                  <Select
                    value={row.coachTrackId}
                    onChange={(e) => {
                      const next = [...allocations];
                      next[idx] = { ...row, coachTrackId: e.target.value };
                      onChange(next);
                    }}
                  >
                    <option value="">
                      الأساسي ({disciplineLabel(coachObj.discipline)})
                    </option>
                    {coachObj.tracks?.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.nameAr}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <span className="text-[11px] text-zinc-500 px-2">
                    البرنامج الأساسي
                  </span>
                )}
              </div>
              <div className="sm:col-span-2">
                <Input
                  type="number"
                  min={1}
                  placeholder="الحصص"
                  value={row.sessions}
                  onChange={(e) => {
                    const next = [...allocations];
                    next[idx] = { ...row, sessions: Number(e.target.value) };
                    onChange(next);
                  }}
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                {allocations.length > 1 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-rose-400 hover:bg-rose-950/50"
                    onClick={() =>
                      onChange(allocations.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {errorText ? (
        <p className="text-xs text-rose-400 font-medium">{errorText}</p>
      ) : null}
    </div>
  );
}

export default function TraineesPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const canWriteSubscriptions = hasPermission(user, 'subscriptions:write');
  const { disciplines, labelOf: disciplineLabel } = useDisciplines(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TraineeFilter>('ALL');
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);

  // Edit Trainee / Health Notes Modal
  const [editTarget, setEditTarget] = useState<Trainee | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editDiscipline, setEditDiscipline] = useState<Discipline>('MMA');
  const [editHealthNotes, setEditHealthNotes] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');
  const [addError, setAddError] = useState('');

  // Subscription Modal (supports choosing coach per subscription OR splitting sessions!)
  const [subTarget, setSubTarget] = useState<Trainee | null>(null);
  const [subOwnership, setSubOwnership] =
    useState<OwnershipType>('ACADEMY_DIRECT');
  const [subCoachId, setSubCoachId] = useState('');
  const [subCoachTrackId, setSubCoachTrackId] = useState('');
  const [subIsSplit, setSubIsSplit] = useState(false);
  const [subAllocations, setSubAllocations] = useState<SplitAllocationDraft[]>([
    { coachId: '', coachTrackId: '', sessions: 6 },
    { coachId: '', coachTrackId: '', sessions: 6 },
  ]);
  const [totalSessions, setTotalSessions] = useState(12);
  const [subStartDate, setSubStartDate] = useState('');
  const [subExpiresAt, setSubExpiresAt] = useState('');
  const [packagePrice, setPackagePrice] = useState(1000);
  const [initialPaidAmount, setInitialPaidAmount] = useState(1000);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [subNotes, setSubNotes] = useState('');
  const [subError, setSubError] = useState('');

  const addFormik = useFormik({
    initialValues: {
      fullName: '',
      phone: '',
      whatsappPhone: '',
      discipline: 'MMA' as Discipline,
      ownershipType: 'ACADEMY_DIRECT' as OwnershipType,
      coachId: '',
      coachTrackId: '',
      traineeNotes: '',
      healthNotes: '',
      includeSub: true,
      isSplit: false,
      allocations: [
        { coachId: '', coachTrackId: '', sessions: 4 },
        { coachId: '', coachTrackId: '', sessions: 4 },
      ] as SplitAllocationDraft[],
      totalSessions: 8,
      startDate: '',
      expiresAt: '',
      packagePrice: 1000,
      initialPaidAmount: 1000,
      paymentMethod: 'CASH' as PaymentMethod,
      subNotes: '',
    },
    validationSchema: addTraineeValidationSchema,
    onSubmit: async (values) => {
      setAddError('');
      await createTrainee.mutateAsync(values);
    },
  });

  useEffect(() => {
    const today = todayIsoDate();
    const plus30 = addDaysIsoDate(today, 30);
    if (!addFormik.values.startDate) {
      addFormik.setFieldValue('startDate', today, false);
    }
    if (!addFormik.values.expiresAt) {
      addFormik.setFieldValue('expiresAt', plus30, false);
    }
    setSubStartDate((prev) => prev || today);
    setSubExpiresAt((prev) => prev || plus30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [paySubId, setPaySubId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('CASH');

  const [freezeSubId, setFreezeSubId] = useState<string | null>(null);
  const [freezeDays, setFreezeDays] = useState(7);
  const [freezeReason, setFreezeReason] = useState('طلب المتدرب');

  // Adjust Remaining Sessions Modal
  const [adjustTarget, setAdjustTarget] = useState<{
    sub: Subscription;
    traineeName: string;
  } | null>(null);
  const [adjustAllocationId, setAdjustAllocationId] = useState('');
  const [adjustRemaining, setAdjustRemaining] = useState(0);
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustError, setAdjustError] = useState('');

  const { data: traineesData, isLoading } = useQuery({
    queryKey: ['trainees', page, search, statusFilter],
    queryFn: async () => {
      const { data } = await apiClient.get<
        PaginatedResponse<Trainee> & {
          counts?: Record<TraineeFilter, number>;
        }
      >('/trainees', {
        params: {
          page,
          pageSize: PAGE_SIZE,
          ...(search.trim() ? { q: search.trim() } : {}),
          ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        },
      });
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const trainees = traineesData?.items ?? [];
  const totalTrainees = traineesData?.total ?? 0;
  const filterCounts = traineesData?.counts ?? {
    ALL: totalTrainees,
    ACTIVE: 0,
    EXPIRING: 0,
    ENDED: 0,
    BALANCE_DUE: 0,
  };

  const { data: coaches = [] } = useQuery({
    queryKey: ['coaches-list'],
    queryFn: async () => {
      const { data } = await apiClient.get<Coach[]>('/coaches');
      return data;
    },
  });

  const invalidateAllRelated = () => {
    qc.invalidateQueries({ queryKey: ['trainees'] });
    qc.invalidateQueries({ queryKey: ['expiring-soon'] });
    qc.invalidateQueries({ queryKey: ['ended-subscriptions'] });
    qc.invalidateQueries({ queryKey: ['owner-dashboard'] });
    qc.invalidateQueries({ queryKey: ['payments'] });
    qc.invalidateQueries({ queryKey: ['coaches-list'] });
  };

  const createTrainee = useMutation({
    mutationFn: async (values: typeof addFormik.values) => {
      await apiClient.post('/trainees', {
        fullName: values.fullName.trim(),
        phone: values.phone.trim() || undefined,
        whatsappPhone: values.whatsappPhone.trim() || undefined,
        discipline: values.discipline || undefined,
        ownershipType: values.ownershipType,
        coachId:
          values.ownershipType === 'COACH_AFFILIATED' && values.coachId
            ? values.coachId
            : undefined,
        notes: values.traineeNotes.trim() || undefined,
        healthNotes: values.healthNotes.trim() || undefined,
        subscription: values.includeSub
          ? {
              ownershipType: values.ownershipType,
              coachId:
                !values.isSplit && values.ownershipType === 'COACH_AFFILIATED'
                  ? values.coachId
                  : undefined,
              coachTrackId:
                !values.isSplit &&
                values.ownershipType === 'COACH_AFFILIATED' &&
                values.coachTrackId
                  ? values.coachTrackId
                  : undefined,
              allocations: values.isSplit
                ? values.allocations.map((a) => ({
                    coachId: a.coachId,
                    coachTrackId: a.coachTrackId || undefined,
                    sessions: Number(a.sessions),
                  }))
                : undefined,
              totalSessions: Number(values.totalSessions),
              startDate: values.startDate
                ? new Date(`${values.startDate}T00:00:00`).toISOString()
                : undefined,
              expiresAt: values.expiresAt
                ? new Date(`${values.expiresAt}T23:59:59`).toISOString()
                : undefined,
              packagePrice: Number(values.packagePrice),
              initialPaidAmount: Number(values.initialPaidAmount || 0),
              paymentMethod: values.paymentMethod,
              notes: values.subNotes.trim() || undefined,
            }
          : undefined,
      });
    },
    onSuccess: () => {
      const today = todayIsoDate();
      setShowAddModal(false);
      addFormik.resetForm({
        values: {
          ...addFormik.initialValues,
          startDate: today,
          expiresAt: addDaysIsoDate(today, 30),
        },
      });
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
        phone: editPhone.trim() || undefined,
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
      if (subIsSplit) {
        const sum = subAllocations.reduce(
          (acc, a) => acc + Number(a.sessions || 0),
          0,
        );
        if (subAllocations.some((a) => !a.coachId || Number(a.sessions) < 1)) {
          throw new Error('يرجى اختيار الكابتن وتحديد عدد الحصص لكل صف في التقسيم');
        }
        if (sum !== Number(totalSessions)) {
          throw new Error(
            `مجموع حصص المدربين (${sum}) يجب أن يساوي إجمالي الحصص (${totalSessions})`,
          );
        }
      }
      await apiClient.post('/subscriptions', {
        traineeId: subTarget.id,
        ownershipType: subIsSplit ? 'COACH_AFFILIATED' : subOwnership,
        coachId:
          !subIsSplit && subOwnership === 'COACH_AFFILIATED'
            ? subCoachId
            : undefined,
        coachTrackId:
          !subIsSplit &&
          subOwnership === 'COACH_AFFILIATED' &&
          subCoachTrackId
            ? subCoachTrackId
            : undefined,
        allocations: subIsSplit
          ? subAllocations.map((a) => ({
              coachId: a.coachId,
              coachTrackId: a.coachTrackId || undefined,
              sessions: Number(a.sessions),
            }))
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
      setSubIsSplit(false);
      setSubNotes('');
      setSubError('');
      invalidateAllRelated();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message ||
        (err instanceof Error ? err.message : '') ||
        'حدث خطأ أثناء إضافة الاشتراك';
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

  const adjustSessionsMutation = useMutation({
    mutationFn: async () => {
      if (!adjustTarget) return;
      const { sub } = adjustTarget;
      const hasAllocs = Boolean(sub.allocations && sub.allocations.length > 0);
      const selectedAlloc = hasAllocs
        ? sub.allocations?.find((a) => a.id === adjustAllocationId) ??
          sub.allocations?.[0]
        : undefined;
      const currentVal = selectedAlloc
        ? selectedAlloc.remainingSessions
        : sub.remainingSessions;
      const delta = adjustRemaining - currentVal;
      if (delta === 0) return;

      await apiClient.patch(`/subscriptions/${sub.id}/sessions`, {
        delta,
        ...(selectedAlloc ? { allocationId: selectedAlloc.id } : {}),
        ...(adjustReason.trim() ? { reason: adjustReason.trim() } : {}),
      });
    },
    onSuccess: () => {
      setAdjustTarget(null);
      setAdjustReason('');
      setAdjustError('');
      invalidateAllRelated();
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message || 'تعذر تعديل عدد الحصص';
      setAdjustError(Array.isArray(msg) ? msg.join('، ') : msg);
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
        ) : trainees.length === 0 ? (
          <p className="text-sm text-zinc-400 py-8 text-center">
            لا توجد نتائج مطابقة.
          </p>
        ) : (
          <>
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
                          {disciplineLabel(t.discipline)}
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
                          setEditPhone(t.phone ?? '');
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
                              {SUBSCRIPTION_STATUS_LABELS[sub.status] ?? sub.status}
                            </Badge>
                            {sub.allocations && sub.allocations.length > 0 ? (
                              sub.allocations.map((al) => (
                                <Badge key={al.id} tone="info">
                                  {al.coach.nameAr}: {al.remainingSessions}/
                                  {al.allocatedSessions}
                                </Badge>
                              ))
                            ) : sub.coach ? (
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
                            {canWriteSubscriptions ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  const firstAlloc = sub.allocations?.[0];
                                  setAdjustTarget({ sub, traineeName: t.fullName });
                                  setAdjustAllocationId(firstAlloc?.id ?? '');
                                  setAdjustRemaining(
                                    firstAlloc
                                      ? firstAlloc.remainingSessions
                                      : sub.remainingSessions,
                                  );
                                  setAdjustReason('');
                                  setAdjustError('');
                                }}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span>تعديل الحصص</span>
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
              page={page}
              totalItems={totalTrainees}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Add Trainee Modal (Formik + Yup + Split Sessions + Optional Fields) */}
      <Modal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="تسجيل متدرب جديد واشتراكه"
        subtitle="الحقول الإلزامية فقط: الاسم، سعر السيشنز، تاريخ البداية وتاريخ النهاية — باقي الحقول اختيارية"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={addFormik.handleSubmit} className="space-y-4">
          {addError ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{addError}</span>
            </div>
          ) : null}

          {addFormik.submitCount > 0 && Object.keys(addFormik.errors).length > 0 ? (
            <div className="flex items-start gap-2 rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">يرجى تصحيح الحقول التالية قبل الحفظ:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  {Object.values(addFormik.errors)
                    .filter((e): e is string => typeof e === 'string')
                    .map((errMsg, i) => (
                      <li key={i}>{errMsg}</li>
                    ))}
                </ul>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="اسم المشترك *">
              <Input
                name="fullName"
                placeholder="الاسم الثلاثي"
                value={addFormik.values.fullName}
                onChange={addFormik.handleChange}
                onBlur={addFormik.handleBlur}
                className={
                  addFormik.touched.fullName && addFormik.errors.fullName
                    ? 'border-rose-500 focus:border-rose-500'
                    : ''
                }
              />
              {addFormik.touched.fullName && addFormik.errors.fullName ? (
                <p className="text-[11px] text-rose-400 mt-1">
                  {addFormik.errors.fullName}
                </p>
              ) : null}
            </Field>
            <Field label="رقم الهاتف (اختياري)">
              <Input
                name="phone"
                placeholder="010... (اختياري)"
                value={addFormik.values.phone}
                onChange={addFormik.handleChange}
                dir="ltr"
              />
            </Field>
            <Field label="رقم الواتساب (اختياري)">
              <Input
                name="whatsappPhone"
                placeholder="اختياري"
                value={addFormik.values.whatsappPhone}
                onChange={addFormik.handleChange}
                dir="ltr"
              />
            </Field>
            <Field label="اسم الكلاس / اللعبة (اختياري)">
              <Select
                name="discipline"
                value={addFormik.values.discipline}
                onChange={addFormik.handleChange}
              >
                {disciplines
                  .filter(
                    (d) =>
                      d.isActive || d.key === addFormik.values.discipline,
                  )
                  .map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.nameAr}
                    </option>
                  ))}
              </Select>
            </Field>
            {!(addFormik.values.includeSub && addFormik.values.isSplit) ? (
              <>
                <Field label="التبعية / الكابتن (اختياري)">
                  <Select
                    name="ownershipType"
                    value={addFormik.values.ownershipType}
                    onChange={(e) => {
                      addFormik.setFieldValue('ownershipType', e.target.value);
                      if (e.target.value === 'ACADEMY_DIRECT') {
                        addFormik.setFieldValue('coachId', '');
                        addFormik.setFieldValue('coachTrackId', '');
                      }
                    }}
                  >
                    <option value="ACADEMY_DIRECT">تابع للأكاديمية (100%)</option>
                    <option value="COACH_AFFILIATED">تابع لكابتن</option>
                  </Select>
                </Field>
                {addFormik.values.ownershipType === 'COACH_AFFILIATED' ? (
                  <>
                    <Field label="اختر الكابتن">
                      <Select
                        name="coachId"
                        value={addFormik.values.coachId}
                        onChange={(e) => {
                          addFormik.setFieldValue('coachId', e.target.value);
                          addFormik.setFieldValue('coachTrackId', '');
                        }}
                        className={
                          addFormik.touched.coachId && addFormik.errors.coachId
                            ? 'border-rose-500'
                            : ''
                        }
                      >
                        <option value="">اختر الكابتن...</option>
                        {(() => {
                          const disc = addFormik.values.discipline;
                          const matches = coaches.filter(
                            (c) =>
                              c.discipline === disc ||
                              c.tracks?.some(
                                (tr) => (tr.discipline ?? c.discipline) === disc,
                              ),
                          );
                          const others = coaches.filter(
                            (c) => !matches.some((m) => m.id === c.id),
                          );
                          if (matches.length === 0) {
                            return coaches.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nameAr}
                              </option>
                            ));
                          }
                          return (
                            <>
                              <optgroup
                                label={`كباتن ${disciplineLabel(disc)}`}
                              >
                                {matches.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.nameAr}
                                  </option>
                                ))}
                              </optgroup>
                              {others.length > 0 ? (
                                <optgroup label="كباتن تخصصات أخرى">
                                  {others.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.nameAr} ({disciplineLabel(c.discipline)})
                                    </option>
                                  ))}
                                </optgroup>
                              ) : null}
                            </>
                          );
                        })()}
                      </Select>
                      {addFormik.touched.coachId && addFormik.errors.coachId ? (
                        <p className="text-[11px] text-rose-400 mt-1">
                          {addFormik.errors.coachId}
                        </p>
                      ) : null}
                    </Field>
                    {(coaches.find((c) => c.id === addFormik.values.coachId)
                      ?.tracks?.length ?? 0) > 0 ? (
                      <Field label="برنامج / حساب الكابتن (اختياري)">
                        <Select
                          name="coachTrackId"
                          value={addFormik.values.coachTrackId}
                          onChange={addFormik.handleChange}
                        >
                          <option value="">
                            البرنامج الأساسي (
                            {disciplineLabel(
                              coaches.find(
                                (c) => c.id === addFormik.values.coachId,
                              )?.discipline,
                            )}
                            )
                          </option>
                          {coaches
                            .find((c) => c.id === addFormik.values.coachId)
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
                      name="traineeNotes"
                      placeholder="مثال: سن الطفل، مستوى..."
                      value={addFormik.values.traineeNotes}
                      onChange={addFormik.handleChange}
                    />
                  </Field>
                )}
              </>
            ) : null}
            <Field
              label="ملاحظات صحية (إصابات / حساسية / أمراض مزمنة - اختياري)"
              className="md:col-span-2"
            >
              <Input
                name="healthNotes"
                placeholder="مثال: إصابة ركبة، حساسية صدر، ضغط..."
                value={addFormik.values.healthNotes}
                onChange={addFormik.handleChange}
              />
            </Field>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={addFormik.values.includeSub}
              onChange={(e) =>
                addFormik.setFieldValue('includeSub', e.target.checked)
              }
              className="h-4 w-4 accent-orange-500 rounded"
            />
            <span className="text-sm font-medium text-zinc-100">
              تسجيل الاشتراك والمدفوعات الآن
            </span>
          </label>

          {addFormik.values.includeSub ? (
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
                      addFormik.setFieldValue('totalSessions', 1);
                      addFormik.setFieldValue('startDate', today);
                      addFormik.setFieldValue('expiresAt', today);
                      addFormik.setFieldValue('packagePrice', 200);
                      addFormik.setFieldValue('initialPaidAmount', 200);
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
                      addFormik.setFieldValue('totalSessions', 8);
                      addFormik.setFieldValue('startDate', today);
                      addFormik.setFieldValue(
                        'expiresAt',
                        addDaysIsoDate(today, 30),
                      );
                      addFormik.setFieldValue('packagePrice', 1000);
                      addFormik.setFieldValue('initialPaidAmount', 1000);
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
                      addFormik.setFieldValue('totalSessions', 12);
                      addFormik.setFieldValue('startDate', today);
                      addFormik.setFieldValue(
                        'expiresAt',
                        addDaysIsoDate(today, 30),
                      );
                    }}
                  >
                    12 حصة / شهر
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="بداية الاشتراك *">
                  <DatePicker
                    value={addFormik.values.startDate}
                    onChange={(val) => {
                      addFormik.setFieldValue('startDate', val);
                      addFormik.setFieldTouched('startDate', true, false);
                    }}
                    placeholder="تاريخ البداية"
                  />
                  {addFormik.touched.startDate && addFormik.errors.startDate ? (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {addFormik.errors.startDate}
                    </p>
                  ) : null}
                </Field>
                <Field label="نهاية الاشتراك *">
                  <DatePicker
                    value={addFormik.values.expiresAt}
                    onChange={(val) => {
                      addFormik.setFieldValue('expiresAt', val);
                      addFormik.setFieldTouched('expiresAt', true, false);
                    }}
                    placeholder="تاريخ النهاية"
                  />
                  {addFormik.touched.expiresAt && addFormik.errors.expiresAt ? (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {addFormik.errors.expiresAt}
                    </p>
                  ) : null}
                </Field>
                <Field label="عدد الحصص">
                  <Input
                    type="number"
                    min={1}
                    name="totalSessions"
                    value={addFormik.values.totalSessions}
                    onChange={addFormik.handleChange}
                    onBlur={addFormik.handleBlur}
                  />
                  {addFormik.touched.totalSessions &&
                  addFormik.errors.totalSessions ? (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {addFormik.errors.totalSessions}
                    </p>
                  ) : null}
                </Field>
                <Field label="سعر السيشنز (ج.م) *">
                  <Input
                    type="number"
                    min={0}
                    name="packagePrice"
                    value={addFormik.values.packagePrice}
                    onChange={addFormik.handleChange}
                    onBlur={addFormik.handleBlur}
                    className={
                      addFormik.touched.packagePrice &&
                      addFormik.errors.packagePrice
                        ? 'border-rose-500'
                        : ''
                    }
                  />
                  {addFormik.touched.packagePrice &&
                  addFormik.errors.packagePrice ? (
                    <p className="text-[11px] text-rose-400 mt-1">
                      {addFormik.errors.packagePrice}
                    </p>
                  ) : null}
                </Field>
                <Field label="المدفوع الآن (ج.م - اختياري)">
                  <Input
                    type="number"
                    min={0}
                    name="initialPaidAmount"
                    value={addFormik.values.initialPaidAmount}
                    onChange={addFormik.handleChange}
                  />
                </Field>
                <Field label="طريقة الدفع (اختياري)">
                  <Select
                    name="paymentMethod"
                    value={addFormik.values.paymentMethod}
                    onChange={addFormik.handleChange}
                  >
                    <option value="CASH">كاش</option>
                    <option value="INSTAPAY">إنستا باي / تحويل</option>
                    <option value="VODAFONE_CASH">فودافون كاش</option>
                  </Select>
                </Field>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={addFormik.values.isSplit}
                  onChange={(e) =>
                    addFormik.setFieldValue('isSplit', e.target.checked)
                  }
                  className="h-4 w-4 accent-orange-500 rounded"
                />
                <Split className="h-3.5 w-3.5 text-orange-400" />
                <span>تقسيم الحصص بين أكثر من مدرب (Split Sessions)</span>
              </label>

              {addFormik.values.isSplit ? (
                <SplitSessionsBuilder
                  coaches={coaches}
                  totalSessions={Number(addFormik.values.totalSessions)}
                  allocations={addFormik.values.allocations}
                  onChange={(next) =>
                    addFormik.setFieldValue('allocations', next)
                  }
                  errorText={
                    typeof addFormik.errors.allocations === 'string'
                      ? addFormik.errors.allocations
                      : undefined
                  }
                />
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Field
                  label="ملاحظات الدفع / الاشتراك (اختياري)"
                  className="flex-1 min-w-[200px]"
                >
                  <Input
                    name="subNotes"
                    placeholder="مثال: كاش / تحويل / خصم خاص..."
                    value={addFormik.values.subNotes}
                    onChange={addFormik.handleChange}
                  />
                </Field>
                <div className="pt-5">
                  <Badge
                    tone={
                      Math.max(
                        0,
                        Number(addFormik.values.packagePrice || 0) -
                          Number(addFormik.values.initialPaidAmount || 0),
                      ) > 0
                        ? 'warning'
                        : 'success'
                    }
                  >
                    المتبقي:{' '}
                    {formatEgp(
                      Math.max(
                        0,
                        Number(addFormik.values.packagePrice || 0) -
                          Number(addFormik.values.initialPaidAmount || 0),
                      ),
                    )}
                  </Badge>
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowAddModal(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={createTrainee.isPending}>
              {createTrainee.isPending ? 'جاري الحفظ...' : 'حفظ المتدرب'}
            </Button>
          </div>
        </form>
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

          {!subIsSplit ? (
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
                          {disciplineLabel(
                            coaches.find((c) => c.id === subCoachId)
                              ?.discipline,
                          )}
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
          ) : null}

          <label className="flex items-center gap-2 text-xs text-zinc-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={subIsSplit}
              onChange={(e) => setSubIsSplit(e.target.checked)}
              className="h-4 w-4 accent-orange-500 rounded"
            />
            <Split className="h-3.5 w-3.5 text-orange-400" />
            <span>تقسيم الحصص بين أكثر من مدرب (Split Sessions)</span>
          </label>

          {subIsSplit ? (
            <SplitSessionsBuilder
              coaches={coaches}
              totalSessions={totalSessions}
              allocations={subAllocations}
              onChange={setSubAllocations}
            />
          ) : null}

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
            <Field label="رقم الهاتف (اختياري)">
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
                {disciplines
                  .filter(
                    (d) =>
                      d.isActive || d.key === addFormik.values.discipline,
                  )
                  .map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.nameAr}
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
            disabled={updateTrainee.isPending || !editFullName.trim()}
          >
            {updateTrainee.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </Button>
        </div>
      </Modal>

      {/* Adjust Remaining Sessions Modal */}
      {(() => {
        const sub = adjustTarget?.sub;
        const hasAllocs = Boolean(sub?.allocations && sub.allocations.length > 0);
        const activeAlloc = hasAllocs
          ? sub?.allocations?.find((a) => a.id === adjustAllocationId) ??
            sub?.allocations?.[0]
          : undefined;
        const currentRemaining = activeAlloc
          ? activeAlloc.remainingSessions
          : (sub?.remainingSessions ?? 0);
        const delta = adjustRemaining - currentRemaining;

        return (
          <Modal
            open={Boolean(adjustTarget)}
            onClose={() => setAdjustTarget(null)}
            title={
              adjustTarget
                ? `تعديل الحصص المتبقية — ${adjustTarget.traineeName}`
                : 'تعديل الحصص'
            }
            subtitle="زيادة أو إنقاص عدد الحصص المتبقية في الاشتراك"
            maxWidth="max-w-md"
          >
            {sub ? (
              <div className="space-y-4">
                {adjustError ? (
                  <div className="rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
                    {adjustError}
                  </div>
                ) : null}

                {hasAllocs && sub.allocations ? (
                  <Field label="اختر الكابتن (الاشتراك المقسم)">
                    <Select
                      value={activeAlloc?.id ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setAdjustAllocationId(nextId);
                        const found = sub.allocations?.find(
                          (a) => a.id === nextId,
                        );
                        if (found) setAdjustRemaining(found.remainingSessions);
                      }}
                    >
                      {sub.allocations.map((al) => (
                        <option key={al.id} value={al.id}>
                          {al.coach.nameAr} (المتبقي حالياً:{' '}
                          {al.remainingSessions}/{al.allocatedSessions})
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : null}

                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>الحصص المتبقية الحالية</span>
                    <span className="font-bold text-white">
                      {currentRemaining} حصة
                    </span>
                  </div>

                  <Field label="العدد الجديد للحصص المتبقية">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={adjustRemaining <= 0}
                        onClick={() =>
                          setAdjustRemaining((v) => Math.max(0, v - 1))
                        }
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Input
                        type="number"
                        min={0}
                        className="text-center font-bold text-base"
                        value={adjustRemaining}
                        onChange={(e) =>
                          setAdjustRemaining(
                            Math.max(0, Math.floor(Number(e.target.value) || 0)),
                          )
                        }
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setAdjustRemaining((v) => v + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </Field>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-800/80">
                    <span className="text-zinc-400">الفرق:</span>
                    {delta === 0 ? (
                      <span className="text-zinc-500">لا يوجد تغيير</span>
                    ) : delta > 0 ? (
                      <Badge tone="success">+{delta} حصة</Badge>
                    ) : (
                      <Badge tone="danger">{delta} حصة</Badge>
                    )}
                  </div>
                </div>

                <Field label="سبب التعديل (اختياري)">
                  <Input
                    placeholder="مثال: تصحيح حضور مسجل بالخطأ..."
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                  />
                </Field>

                <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                  <Button
                    variant="ghost"
                    onClick={() => setAdjustTarget(null)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    disabled={adjustSessionsMutation.isPending || delta === 0}
                    onClick={() => adjustSessionsMutation.mutate()}
                  >
                    {adjustSessionsMutation.isPending
                      ? 'جاري الحفظ...'
                      : 'حفظ التعديل'}
                  </Button>
                </div>
              </div>
            ) : null}
          </Modal>
        );
      })()}
    </DashboardShell>
  );
}
