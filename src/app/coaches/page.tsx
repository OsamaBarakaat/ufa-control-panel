'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Plus,
  Power,
  Printer,
  Trash2,
  User,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  ImageUploadField,
  MultiImageUploadField,
  VideoUploadField,
} from '@/components/image-upload';
import {
  Badge,
  Button,
  Card,
  CardGridSkeleton,
  ConfirmModal,
  Field,
  Input,
  Modal,
  Select,
  StatCard,
  TableSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { DISCIPLINE_LABELS, formatDateAr, formatEgp } from '@/lib/formatters';
import type { Coach, CoachCompensationType, Discipline } from '@/types/domain';

interface SettlementData {
  coach: {
    id: string;
    nameAr: string;
    nameEn: string;
    compensationType: CoachCompensationType;
    commissionPercent: number;
    monthlySalary: number;
    sessionRate?: number;
  };
  summary: {
    paymentsCount: number;
    unsettledCount: number;
    totalCollected: number;
    coachShareTotal: number;
    unsettledShareTotal: number;
    academyShareTotal: number;
    attendedSessionsCount?: number;
    sessionRate?: number;
    sessionsEarnings?: number;
  };
  payments: Array<{
    id: string;
    receiptNumber: string;
    paidAt: string;
    settledAt?: string | null;
    amountPaid: number;
    coachCommissionAmount: number;
    academyShareAmount: number;
    trainee: { fullName: string };
  }>;
}

const COMP_LABELS: Record<CoachCompensationType, string> = {
  COMMISSION: 'نسبة عمولة',
  SALARY: 'مرتب شهري ثابت',
  BOTH: 'مرتب + عمولة',
  PER_SESSION: 'بالسيشن (سعر الجلسة × الحضور)',
};

export default function CoachesPage() {
  const qc = useQueryClient();
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null);
  const [modalCoach, setModalCoach] = useState<Partial<Coach> | null>(null);
  const [coachEmail, setCoachEmail] = useState('');
  const [coachPassword, setCoachPassword] = useState('');
  const [showCoachPassword, setShowCoachPassword] = useState(false);
  const [coachError, setCoachError] = useState('');
  const [toggleTarget, setToggleTarget] = useState<Coach | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Coach | null>(null);
  const [deleteMode, setDeleteMode] = useState<'transfer_coach' | 'transfer_agamy' | 'unassigned'>('transfer_agamy');
  const [transferCoachId, setTransferCoachId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data: coaches = [], isLoading } = useQuery({
    queryKey: ['coaches'],
    queryFn: async () => {
      const { data } = await apiClient.get<Coach[]>('/coaches');
      return data;
    },
  });

  const { data: settlement, isLoading: settlementLoading } = useQuery({
    queryKey: ['coach-settlement', selectedCoachId, fromDate, toDate],
    queryFn: async () => {
      const { data } = await apiClient.get<SettlementData>(
        `/coaches/${selectedCoachId}/settlement`,
        {
          params: {
            ...(fromDate ? { from: fromDate } : {}),
            ...(toDate ? { to: toDate } : {}),
          },
        },
      );
      return data;
    },
    enabled: Boolean(selectedCoachId),
  });

  const saveCoach = useMutation({
    mutationFn: async () => {
      if (!modalCoach) return;
      const compType = modalCoach.compensationType ?? 'COMMISSION';
      const payload = {
        nameAr: modalCoach.nameAr,
        nameEn: modalCoach.nameEn,
        discipline: modalCoach.discipline ?? 'MMA',
        compensationType: compType,
        commissionPercent:
          compType === 'SALARY' || compType === 'PER_SESSION'
            ? 0
            : Number(modalCoach.commissionPercent ?? 50),
        monthlySalary:
          compType === 'COMMISSION' || compType === 'PER_SESSION'
            ? 0
            : Number(modalCoach.monthlySalary ?? 0),
        sessionRate:
          compType === 'PER_SESSION' ? Number(modalCoach.sessionRate ?? 0) : 0,
        websiteTitleAr:
          modalCoach.websiteTitleAr ||
          `مدرب ${DISCIPLINE_LABELS[modalCoach.discipline ?? 'MMA']}`,
        websiteTitleEn:
          modalCoach.websiteTitleEn ||
          `${DISCIPLINE_LABELS[modalCoach.discipline ?? 'MMA']} Coach`,
        imageUrl: modalCoach.imageUrl,
        videoUrl: modalCoach.videoUrl,
        galleryJson: modalCoach.galleryJson,
        phone: modalCoach.phone,
      };
      if (modalCoach.id) {
        await apiClient.patch(`/coaches/${modalCoach.id}`, {
          ...payload,
          ...(coachEmail.trim() ? { email: coachEmail.trim() } : {}),
          ...(coachPassword.trim() ? { password: coachPassword.trim() } : {}),
        });
      } else {
        await apiClient.post('/coaches', {
          ...payload,
          email: coachEmail.trim(),
          password: coachPassword.trim(),
          slug:
            modalCoach.slug ||
            (modalCoach.nameEn ?? 'coach').toLowerCase().replace(/\s+/g, '-'),
        });
      }
    },
    onSuccess: () => {
      setModalCoach(null);
      setCoachEmail('');
      setCoachPassword('');
      setCoachError('');
      qc.invalidateQueries({ queryKey: ['coaches'] });
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string | string[] } } })
          ?.response?.data?.message;
      setCoachError(
        Array.isArray(msg) ? msg.join(' • ') : msg || 'تعذر حفظ بيانات المدرب',
      );
    },
  });

  const settleMutation = useMutation({
    mutationFn: async () => {
      if (!selectedCoachId) return;
      await apiClient.post(`/coaches/${selectedCoachId}/settle`, {
        ...(fromDate ? { from: fromDate } : {}),
        ...(toDate ? { to: toDate } : {}),
        includeSalary: settlement?.coach.compensationType !== 'COMMISSION',
        notes: 'تمت التسوية من لوحة التحكم',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['coach-settlement', selectedCoachId] });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (coach: Coach) => {
      await apiClient.patch(`/coaches/${coach.id}/toggle-active`, {
        isActive: !coach.isActive,
      });
    },
    onSuccess: () => {
      setToggleTarget(null);
      qc.invalidateQueries({ queryKey: ['coaches'] });
    },
  });

  const deleteCoachMutation = useMutation({
    mutationFn: async () => {
      if (!deleteTarget) return;
      await apiClient.delete(`/coaches/${deleteTarget.id}`, {
        params: {
          mode: deleteMode,
          ...(deleteMode === 'transfer_coach' && transferCoachId
            ? { targetCoachId: transferCoachId }
            : {}),
        },
      });
    },
    onSuccess: () => {
      setDeleteTarget(null);
      setTransferCoachId('');
      qc.invalidateQueries({ queryKey: ['coaches'] });
      qc.invalidateQueries({ queryKey: ['trainees'] });
    },
  });

  return (
    <DashboardShell
      title="المدربين والتسويات الشهرية"
      subtitle="إدارة المدربين، نظام المحاسبة (عمولة أو مرتب)، وتسوية المستحقات"
      actions={
        <Button
          onClick={() => {
            setCoachEmail('');
            setCoachPassword('');
            setShowCoachPassword(false);
            setCoachError('');
            setModalCoach({
              discipline: 'MMA',
              compensationType: 'COMMISSION',
              commissionPercent: 50,
              monthlySalary: 0,
            });
          }}
        >
          <Plus className="h-4 w-4" />
          <span>إضافة مدرب</span>
        </Button>
      }
    >
      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : (
        <div className="no-print grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coaches.map((c) => (
            <Card
              key={c.id}
              className="group overflow-hidden p-0 flex flex-col justify-between"
            >
              <div>
                <div className="relative h-48 w-full bg-zinc-950 overflow-hidden">
                  {c.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.imageUrl}
                      alt={c.nameAr}
                      className="h-full w-full object-cover object-top group-hover:scale-105 transition duration-500"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-700">
                      <User className="h-14 w-14" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent" />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    {!c.isActive ? <Badge tone="danger">حساب موقوف</Badge> : null}
                    {c.compensationType === 'SALARY' ? (
                      <Badge tone="warning">
                        مرتب {formatEgp(c.monthlySalary)}
                      </Badge>
                    ) : c.compensationType === 'BOTH' ? (
                      <Badge tone="info">
                        مرتب + {c.commissionPercent}%
                      </Badge>
                    ) : c.compensationType === 'PER_SESSION' ? (
                      <Badge tone="success">
                        {formatEgp(c.sessionRate ?? 0)} / سيشن
                      </Badge>
                    ) : (
                      <Badge tone="info">{c.commissionPercent}% عمولة</Badge>
                    )}
                  </div>
                  <div className="absolute bottom-3 right-3 left-3">
                    <h3 className="text-base font-bold text-white">{c.nameAr}</h3>
                    <p className="text-xs text-zinc-300">{c.nameEn}</p>
                  </div>
                </div>

                <div className="p-4 space-y-2">
                  <p className="text-xs text-zinc-300 line-clamp-2">
                    {c.websiteTitleAr}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-zinc-800/80 bg-zinc-950/40">
                <span className="text-xs text-zinc-400">
                  المتدربين: {c._count?.trainees ?? 0} • الاشتراكات: {c._count?.subscriptions ?? 0}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setCoachEmail(c.user?.email ?? '');
                      setCoachPassword('');
                      setShowCoachPassword(false);
                      setCoachError('');
                      setModalCoach(c);
                    }}
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                    <span>تعديل</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSelectedCoachId(c.id)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>التسوية</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={c.isActive ? 'outline' : 'primary'}
                    onClick={() => setToggleTarget(c)}
                    title={c.isActive ? 'إيقاف الحساب' : 'تفعيل الحساب'}
                  >
                    {c.isActive ? <Lock className="h-3.5 w-3.5" /> : <Power className="h-3.5 w-3.5" />}
                  </Button>
                  {!c.isFounder ? (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setDeleteTarget(c);
                        setDeleteMode('transfer_agamy');
                        setTransferCoachId('');
                      }}
                      title="حذف المدرب"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Settlement Statement Modal */}
      <Modal
        open={Boolean(selectedCoachId)}
        onClose={() => setSelectedCoachId(null)}
        title={
          settlement
            ? `كشف تسوية — ${settlement.coach.nameAr} (${COMP_LABELS[settlement.coach.compensationType]})`
            : 'كشف التسوية الشهري'
        }
        maxWidth="max-w-4xl"
      >
        {settlement ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="إجمالي المحصل"
              value={formatEgp(settlement.summary.totalCollected)}
            />
            <StatCard
              label={
                settlement.coach.compensationType === 'PER_SESSION'
                  ? `مستحق الجلسات (${settlement.summary.attendedSessionsCount ?? 0} × ${formatEgp(settlement.summary.sessionRate ?? 0)})`
                  : 'حصة الكابتن الإجمالية'
              }
              value={formatEgp(settlement.summary.coachShareTotal)}
            />
            <StatCard
              label="مستحق غير مسوى"
              value={formatEgp(settlement.summary.unsettledShareTotal)}
            />
            <StatCard
              label="حصة الأكاديمية"
              value={formatEgp(settlement.summary.academyShareTotal)}
            />
          </div>
        ) : null}

        <div className="no-print flex flex-wrap items-end justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="من تاريخ">
              <DatePicker className="w-40" value={fromDate} onChange={setFromDate} />
            </Field>
            <Field label="إلى تاريخ">
              <DatePicker className="w-40" value={toDate} onChange={setToDate} />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>طباعة PDF</span>
            </Button>
            {settlement &&
            (settlement.summary.unsettledCount > 0 ||
              settlement.coach.compensationType !== 'COMMISSION') ? (
              <Button
                className="bg-emerald-600 hover:bg-emerald-500 text-white"
                onClick={() => settleMutation.mutate()}
                disabled={settleMutation.isPending}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {settleMutation.isPending
                    ? 'جاري التسوية...'
                    : 'تم الحساب / تسوية المستحقات'}
                </span>
              </Button>
            ) : null}
          </div>
        </div>

        {settlementLoading || !settlement ? (
          <TableSkeleton rows={4} cols={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                <tr>
                  <th className="py-2">رقم الإيصال</th>
                  <th className="py-2">المتدرب</th>
                  <th className="py-2">المبلغ</th>
                  <th className="py-2">نصيب الكابتن</th>
                  <th className="py-2">الحالة</th>
                  <th className="py-2">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {settlement.payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-zinc-500">
                      لا توجد دفعات مسجلة لهذا الكابتن خلال هذه الفترة.
                    </td>
                  </tr>
                ) : (
                  settlement.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5">{p.receiptNumber}</td>
                      <td className="py-2.5 font-medium text-white">
                        {p.trainee.fullName}
                      </td>
                      <td className="py-2.5">{formatEgp(p.amountPaid)}</td>
                      <td className="py-2.5 text-emerald-400 font-semibold">
                        {formatEgp(p.coachCommissionAmount)}
                      </td>
                      <td className="py-2.5">
                        {p.settledAt ? (
                          <Badge tone="success">تمت التسوية</Badge>
                        ) : (
                          <Badge tone="warning">معلق</Badge>
                        )}
                      </td>
                      <td className="py-2.5 text-zinc-400">
                        {formatDateAr(p.paidAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Add / Edit Coach Modal */}
      <Modal
        open={Boolean(modalCoach)}
        onClose={() => setModalCoach(null)}
        title={modalCoach?.id ? 'تعديل بيانات المدرب' : 'إضافة مدرب جديد'}
        subtitle="ارفع صورة المدرب وحدد نظام المحاسبة (عمولة أو مرتب)"
      >
        {modalCoach ? (
          <div className="space-y-4">
            <ImageUploadField
              label="صورة المدرب"
              value={modalCoach.imageUrl}
              onChange={(url) => setModalCoach({ ...modalCoach, imageUrl: url })}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="الاسم بالعربية">
                <Input
                  placeholder="مثال: كابتن أحمد"
                  value={modalCoach.nameAr ?? ''}
                  onChange={(e) =>
                    setModalCoach({ ...modalCoach, nameAr: e.target.value })
                  }
                />
              </Field>
              <Field label="الاسم بالإنجليزية">
                <Input
                  placeholder="Coach Ahmed"
                  value={modalCoach.nameEn ?? ''}
                  onChange={(e) =>
                    setModalCoach({ ...modalCoach, nameEn: e.target.value })
                  }
                />
              </Field>
              <Field label="التخصص">
                <Select
                  value={modalCoach.discipline ?? 'MMA'}
                  onChange={(e) =>
                    setModalCoach({
                      ...modalCoach,
                      discipline: e.target.value as Discipline,
                    })
                  }
                >
                  {Object.entries(DISCIPLINE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="نظام المحاسبة">
                <Select
                  value={modalCoach.compensationType ?? 'COMMISSION'}
                  onChange={(e) =>
                    setModalCoach({
                      ...modalCoach,
                      compensationType: e.target.value as CoachCompensationType,
                    })
                  }
                >
                  <option value="COMMISSION">نسبة عمولة فقط</option>
                  <option value="SALARY">مرتب شهري ثابت فقط</option>
                  <option value="BOTH">مرتب ثابت + نسبة عمولة</option>
                  <option value="PER_SESSION">بالسيشن (سعر الجلسة × الحضور)</option>
                </Select>
              </Field>

              {modalCoach.compensationType === 'COMMISSION' ||
              modalCoach.compensationType === 'BOTH' ||
              !modalCoach.compensationType ? (
                <Field label="نسبة العمولة (%)">
                  <Input
                    type="number"
                    value={modalCoach.commissionPercent ?? 50}
                    onChange={(e) =>
                      setModalCoach({
                        ...modalCoach,
                        commissionPercent: Number(e.target.value),
                      })
                    }
                  />
                </Field>
              ) : null}

              {modalCoach.compensationType === 'SALARY' ||
              modalCoach.compensationType === 'BOTH' ? (
                <Field label="المرتب الشهري الثابت (ج.م)">
                  <Input
                    type="number"
                    value={modalCoach.monthlySalary ?? 0}
                    onChange={(e) =>
                      setModalCoach({
                        ...modalCoach,
                        monthlySalary: Number(e.target.value),
                      })
                    }
                  />
                </Field>
              ) : null}

              {modalCoach.compensationType === 'PER_SESSION' ? (
                <Field label="سعر السيشن / الجلسة (ج.م)">
                  <Input
                    type="number"
                    value={modalCoach.sessionRate ?? 0}
                    onChange={(e) =>
                      setModalCoach({
                        ...modalCoach,
                        sessionRate: Number(e.target.value),
                      })
                    }
                  />
                </Field>
              ) : null}

              <Field label="المسمى على الموقع (عربي)">
                <Input
                  placeholder="مدرب MMA وفتنس"
                  value={modalCoach.websiteTitleAr ?? ''}
                  onChange={(e) =>
                    setModalCoach({
                      ...modalCoach,
                      websiteTitleAr: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="المسمى على الموقع (إنجليزي)">
                <Input
                  placeholder="MMA & Conditioning Coach"
                  value={modalCoach.websiteTitleEn ?? ''}
                  onChange={(e) =>
                    setModalCoach({
                      ...modalCoach,
                      websiteTitleEn: e.target.value,
                    })
                  }
                />
              </Field>
              <div className="md:col-span-2 rounded-xl border border-orange-500/25 bg-orange-500/5 p-3.5 space-y-3">
                <div>
                  <p className="text-xs font-bold text-orange-400">
                    بيانات دخول المدرب للنظام
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {modalCoach.id
                      ? 'يمكنك تعديل البريد الإلكتروني أو كتابة كلمة مرور جديدة لتغييرها'
                      : 'مطلوبة ليتمكن المدرب من تسجيل الدخول ومتابعة متدربيه ومستحقاته'}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field
                    label={
                      modalCoach.id
                        ? 'البريد الإلكتروني للدخول'
                        : 'البريد الإلكتروني للدخول *'
                    }
                  >
                    <Input
                      type="email"
                      dir="ltr"
                      placeholder="coach@ufa-egypt.com"
                      value={coachEmail}
                      onChange={(e) => setCoachEmail(e.target.value)}
                    />
                  </Field>
                  <Field
                    label={
                      modalCoach.id
                        ? 'كلمة المرور الجديدة (اتركها فارغة للإبقاء)'
                        : 'كلمة المرور * (6 أحرف على الأقل)'
                    }
                  >
                    <div className="relative">
                      <Input
                        type={showCoachPassword ? 'text' : 'password'}
                        dir="ltr"
                        placeholder="••••••••"
                        value={coachPassword}
                        onChange={(e) => setCoachPassword(e.target.value)}
                        className="pl-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCoachPassword((v) => !v)}
                        aria-label={
                          showCoachPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        {showCoachPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </Field>
                </div>
              </div>

              <div className="md:col-span-2">
                <VideoUploadField
                  label="فيديو التدريب (لصفحة الكابتن على الموقع)"
                  value={modalCoach.videoUrl}
                  onChange={(url) => setModalCoach({ ...modalCoach, videoUrl: url })}
                />
              </div>
              <div className="md:col-span-2">
                <MultiImageUploadField
                  label="صور الكابتن الإضافية"
                  values={modalCoach.galleryJson ?? []}
                  onChange={(urls) => setModalCoach({ ...modalCoach, galleryJson: urls })}
                />
              </div>
            </div>
            {coachError ? (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {coachError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <Button variant="ghost" onClick={() => setModalCoach(null)}>
                إلغاء
              </Button>
              <Button
                onClick={() => {
                  setCoachError('');
                  saveCoach.mutate();
                }}
                disabled={
                  saveCoach.isPending ||
                  !modalCoach.nameAr ||
                  !modalCoach.nameEn ||
                  (!modalCoach.id &&
                    (!coachEmail.trim() || coachPassword.trim().length < 6))
                }
              >
                {saveCoach.isPending ? 'جاري الحفظ...' : 'حفظ المدرب'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Disable / Enable Coach Confirmation Modal */}
      <ConfirmModal
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => toggleTarget && toggleActiveMutation.mutate(toggleTarget)}
        loading={toggleActiveMutation.isPending}
        title={toggleTarget?.isActive ? 'تأكيد إيقاف حساب المدرب' : 'تأكيد تفعيل حساب المدرب'}
        confirmLabel={toggleTarget?.isActive ? 'إيقاف الحساب' : 'تفعيل الحساب'}
        message={
          toggleTarget?.isActive
            ? `هل أنت متأكد من إيقاف حساب ${toggleTarget.nameAr}؟ سيتم منع دخوله للوحة التحكم وإخفاؤه من الموقع مؤقتاً مع بقاء بياناته واشتراكاته.`
            : `هل تريد إعادة تفعيل حساب ${toggleTarget?.nameAr}؟`
        }
      />

      {/* Simple Final Delete Warning when Coach has 0 trainees & 0 subscriptions */}
      <ConfirmModal
        open={
          Boolean(deleteTarget) &&
          (deleteTarget?._count?.trainees ?? 0) === 0 &&
          (deleteTarget?._count?.subscriptions ?? 0) === 0
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteCoachMutation.mutate()}
        loading={deleteCoachMutation.isPending}
        title={`تأكيد حذف المدرب: ${deleteTarget?.nameAr ?? ''}`}
        confirmLabel="نعم، تأكيد الحذف النهائي"
        message={`هل أنت متأكد من حذف "${deleteTarget?.nameAr}" نهائياً؟ لا يمكن التراجع عن هذا الإجراء.`}
      />

      {/* Delete Coach & Trainee Reassignment Modal when Coach has Trainees */}
      <Modal
        open={
          Boolean(deleteTarget) &&
          ((deleteTarget?._count?.trainees ?? 0) > 0 ||
            (deleteTarget?._count?.subscriptions ?? 0) > 0)
        }
        onClose={() => setDeleteTarget(null)}
        title={`حذف المدرب: ${deleteTarget?.nameAr ?? ''}`}
        subtitle="تنبيه السوبر أدمن — إدارة المتدربين والحصص المتبقية قبل الحذف النهائي"
        maxWidth="max-w-xl"
      >
        {deleteTarget ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-700/70 bg-amber-950/40 p-3.5 text-amber-200">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm">
                <p className="font-bold">
                  تنبيه: هذا المدرب مرتبط بـ ({deleteTarget._count?.trainees ?? 0}) متدرب و ({deleteTarget._count?.subscriptions ?? 0}) اشتراك.
                </p>
                <p className="text-xs text-amber-200/80">
                  الحذف نهائي ولا يمكن التراجع عنه. اختر كيف سيتم توجيه المتدربين وحصصهم المتبقية:
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 cursor-pointer hover:border-orange-500/60">
                <input
                  type="radio"
                  name="deleteMode"
                  checked={deleteMode === 'transfer_agamy'}
                  onChange={() => setDeleteMode('transfer_agamy')}
                  className="mt-1 accent-orange-500"
                />
                <div>
                  <p className="text-sm font-semibold text-white">تحويل المتدربين والحصص لكابتن عجمي</p>
                  <p className="text-xs text-zinc-400">
                    يتم نقل كل المتدربين والاشتراكات النشطة تحت إشراف كابتن عجمي مباشرة بنفس رصيد الحصص المتبقي.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 cursor-pointer hover:border-orange-500/60">
                <input
                  type="radio"
                  name="deleteMode"
                  checked={deleteMode === 'transfer_coach'}
                  onChange={() => setDeleteMode('transfer_coach')}
                  className="mt-1 accent-orange-500"
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <p className="text-sm font-semibold text-white">تحويل المتدربين لمدرب جديد</p>
                    <p className="text-xs text-zinc-400">
                      نقل المتدربين واشتراكاتهم لمدرب آخر في الأكاديمية لاستكمال حصصهم.
                    </p>
                  </div>
                  {deleteMode === 'transfer_coach' ? (
                    <Select
                      value={transferCoachId}
                      onChange={(e) => setTransferCoachId(e.target.value)}
                    >
                      <option value="">اختر المدرب البديل...</option>
                      {coaches
                        .filter((c) => c.id !== deleteTarget.id && c.isActive)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nameAr} ({DISCIPLINE_LABELS[c.discipline]})
                          </option>
                        ))}
                    </Select>
                  ) : null}
                </div>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3 cursor-pointer hover:border-orange-500/60">
                <input
                  type="radio"
                  name="deleteMode"
                  checked={deleteMode === 'unassigned'}
                  onChange={() => setDeleteMode('unassigned')}
                  className="mt-1 accent-orange-500"
                />
                <div>
                  <p className="text-sm font-semibold text-white">تركهم بدون مدرب (تحت إشراف الأكاديمية العام)</p>
                  <p className="text-xs text-zinc-400">
                    تظل حصصهم سارية بالكامل على باقات الأكاديمية ويمكن تسجيل حضورهم في أي حصة وتعيين مدرب لهم لاحقاً.
                  </p>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                إلغاء
              </Button>
              <Button
                variant="danger"
                disabled={
                  deleteCoachMutation.isPending ||
                  (deleteMode === 'transfer_coach' && !transferCoachId)
                }
                onClick={() => deleteCoachMutation.mutate()}
              >
                {deleteCoachMutation.isPending ? 'جاري الحذف والتحويل...' : 'تأكيد الحذف النهائي'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </DashboardShell>
  );
}
