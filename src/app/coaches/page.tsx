'use client';

import React, { useMemo, useState } from 'react';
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
  Search,
  Trash2,
  Undo2,
  User,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  ImageUploadField,
  MultiImageUploadField,
  resolveMediaPreviewUrl,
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
  PAGE_SIZE,
  paginate,
  Pagination,
  Select,
  StatCard,
  TableSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr, formatEgp } from '@/lib/formatters';
import { useDisciplines } from '@/lib/use-disciplines';
import type {
  Coach,
  CoachCompensationType,
  CoachTrack,
  Discipline,
  PaginatedResponse,
} from '@/types/domain';

interface SettlementData {
  coach: {
    id: string;
    nameAr: string;
    nameEn: string;
    discipline: Discipline;
    compensationType: CoachCompensationType;
    commissionPercent: number;
    monthlySalary: number;
    sessionRate?: number;
  };
  activeTrack?: {
    id: string;
    nameAr: string;
    nameEn?: string | null;
    compensationType: CoachCompensationType;
  } | null;
  tracks?: CoachTrack[];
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
  settlements?: Array<{
    id: string;
    settledAt: string;
    totalPaidToCoach: number | string;
    commissionTotal: number | string;
    salaryTotal: number | string;
    paymentsCount: number;
    sessionsCount?: number;
    notes?: string | null;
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
  const { disciplines, labelOf: disciplineLabel } = useDisciplines(true);
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [modalCoach, setModalCoach] = useState<Partial<Coach> | null>(null);
  const [trackModalCoach, setTrackModalCoach] = useState<Coach | null>(null);
  const [editingTrack, setEditingTrack] = useState<CoachTrack | null>(null);
  const [trackNameAr, setTrackNameAr] = useState('');
  const [trackNameEn, setTrackNameEn] = useState('');
  const [trackDiscipline, setTrackDiscipline] = useState<Discipline>('JIU_JITSU');
  const [trackCompType, setTrackCompType] =
    useState<CoachCompensationType>('COMMISSION');
  const [trackCommission, setTrackCommission] = useState(50);
  const [trackSalary, setTrackSalary] = useState(0);
  const [trackSessionRate, setTrackSessionRate] = useState(0);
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
  const [coachSearch, setCoachSearch] = useState('');
  const [coachPage, setCoachPage] = useState(1);
  const [settlementPage, setSettlementPage] = useState(1);
  const [undoSettlementTarget, setUndoSettlementTarget] = useState<{
    id: string;
    settledAt: string;
    totalPaidToCoach: number | string;
  } | null>(null);

  const { data: coachesData, isLoading } = useQuery({
    queryKey: ['coaches', coachPage, coachSearch],
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Coach>>(
        '/coaches',
        {
          params: {
            page: coachPage,
            pageSize: PAGE_SIZE,
            ...(coachSearch.trim() ? { q: coachSearch.trim() } : {}),
          },
        },
      );
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const coaches = coachesData?.items ?? [];
  const totalCoaches = coachesData?.total ?? 0;

  const {
    data: settlement,
    isLoading: settlementLoading,
    isFetching: settlementFetching,
  } = useQuery({
    queryKey: ['coach-settlement', selectedCoachId, selectedTrackId, fromDate, toDate],
    queryFn: async () => {
      const { data } = await apiClient.get<SettlementData>(
        `/coaches/${selectedCoachId}/settlement`,
        {
          params: {
            ...(fromDate ? { from: fromDate } : {}),
            ...(toDate ? { to: toDate } : {}),
            ...(selectedTrackId ? { trackId: selectedTrackId } : {}),
          },
        },
      );
      return data;
    },
    enabled: Boolean(selectedCoachId),
  });

  const paginatedSettlementPayments = useMemo(
    () => paginate(settlement?.payments ?? [], settlementPage),
    [settlement?.payments, settlementPage],
  );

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
          `مدرب ${disciplineLabel(modalCoach.discipline ?? 'MMA')}`,
        websiteTitleEn:
          modalCoach.websiteTitleEn ||
          `${disciplineLabel(modalCoach.discipline ?? 'MMA')} Coach`,
        imageUrl: modalCoach.imageUrl,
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
      qc.invalidateQueries({ queryKey: ['coach-settlement'] });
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
        ...(selectedTrackId ? { trackId: selectedTrackId } : {}),
        includeSalary: settlement?.coach.compensationType !== 'COMMISSION',
        notes: 'تمت التسوية من لوحة التحكم',
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['coaches'] });
      qc.invalidateQueries({ queryKey: ['coach-settlement', selectedCoachId] });
    },
  });

  const undoSettlementMutation = useMutation({
    mutationFn: async (settlementId: string) => {
      if (!selectedCoachId) return;
      await apiClient.delete(
        `/coaches/${selectedCoachId}/settlements/${settlementId}`,
      );
    },
    onSuccess: () => {
      setUndoSettlementTarget(null);
      qc.invalidateQueries({ queryKey: ['coaches'] });
      qc.invalidateQueries({ queryKey: ['coach-settlement', selectedCoachId] });
    },
  });

  const adjustSessionsMutation = useMutation({
    mutationFn: async ({
      coachId,
      trackId,
      delta,
    }: {
      coachId: string;
      trackId?: string | null;
      delta: number;
    }) => {
      if (trackId) {
        await apiClient.patch(`/coaches/${coachId}/tracks/${trackId}/sessions`, {
          delta,
        });
      } else {
        await apiClient.patch(`/coaches/${coachId}/sessions`, { delta });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['coaches'] });
      if (selectedCoachId) {
        qc.invalidateQueries({ queryKey: ['coach-settlement', selectedCoachId] });
      }
    },
  });

  const saveTrackMutation = useMutation({
    mutationFn: async () => {
      if (!trackModalCoach) return;
      const payload = {
        nameAr: trackNameAr.trim(),
        nameEn: trackNameEn.trim() || undefined,
        discipline: trackDiscipline,
        compensationType: trackCompType,
        commissionPercent: Number(trackCommission),
        monthlySalary: Number(trackSalary),
        sessionRate: Number(trackSessionRate),
      };
      if (editingTrack) {
        await apiClient.patch(
          `/coaches/${trackModalCoach.id}/tracks/${editingTrack.id}`,
          payload,
        );
      } else {
        await apiClient.post(`/coaches/${trackModalCoach.id}/tracks`, payload);
      }
    },
    onSuccess: () => {
      setTrackModalCoach(null);
      setEditingTrack(null);
      qc.invalidateQueries({ queryKey: ['coaches'] });
      if (selectedCoachId) {
        qc.invalidateQueries({ queryKey: ['coach-settlement', selectedCoachId] });
      }
    },
  });

  const deleteTrackMutation = useMutation({
    mutationFn: async ({
      coachId,
      trackId,
    }: {
      coachId: string;
      trackId: string;
    }) => {
      await apiClient.delete(`/coaches/${coachId}/tracks/${trackId}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['coaches'] });
      if (selectedCoachId) {
        qc.invalidateQueries({ queryKey: ['coach-settlement', selectedCoachId] });
      }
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
      <Card className="no-print flex flex-wrap items-center gap-2 p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            className="pr-10"
            placeholder="بحث باسم المدرب أو رقم الهاتف..."
            value={coachSearch}
            onChange={(e) => {
              setCoachSearch(e.target.value);
              setCoachPage(1);
            }}
          />
        </div>
        {coachSearch ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setCoachSearch('');
              setCoachPage(1);
            }}
          >
            إعادة ضبط
          </Button>
        ) : null}
      </Card>

      {isLoading ? (
        <CardGridSkeleton count={6} />
      ) : coaches.length === 0 ? (
        <Card className="py-10 text-center text-sm text-zinc-400">
          لا توجد نتائج مطابقة.
        </Card>
      ) : (
        <>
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
                      src={resolveMediaPreviewUrl(c.imageUrl)}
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

                <div className="p-4 space-y-2.5">
                  <p className="text-xs text-zinc-300 line-clamp-2">
                    {c.websiteTitleAr}
                  </p>

                  {/* Base Program (always from Coach's main setup) */}
                  {c.tracks && c.tracks.length > 0 ? (
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 px-2.5 py-2 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            الأساسي: {disciplineLabel(c.discipline)}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {c.compensationType === 'PER_SESSION'
                              ? `${formatEgp(c.sessionRate ?? 0)} / سيشن • ${c.unsettledSessionsCount ?? 0} سيشن (${formatEgp((c.unsettledSessionsCount ?? 0) * Number(c.sessionRate ?? 0))})`
                              : c.compensationType === 'SALARY'
                                ? `مرتب ${formatEgp(c.monthlySalary)}`
                                : c.compensationType === 'BOTH'
                                  ? `مرتب ${formatEgp(c.monthlySalary)} + ${c.commissionPercent}%`
                                  : `${c.commissionPercent}% عمولة`}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSettlementPage(1);
                            setSelectedTrackId('base');
                            setSelectedCoachId(c.id);
                          }}
                          title="تسوية البرنامج الأساسي"
                        >
                          تسوية
                        </Button>
                      </div>
                      {c.compensationType === 'PER_SESSION' ? (
                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              adjustSessionsMutation.isPending ||
                              (c.unsettledSessionsCount ?? 0) <= 0
                            }
                            onClick={() =>
                              adjustSessionsMutation.mutate({
                                coachId: c.id,
                                delta: -1,
                              })
                            }
                          >
                            - سيشن
                          </Button>
                          <Button
                            size="sm"
                            disabled={adjustSessionsMutation.isPending}
                            onClick={() =>
                              adjustSessionsMutation.mutate({
                                coachId: c.id,
                                delta: 1,
                              })
                            }
                          >
                            + سيشن
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  ) : c.compensationType === 'PER_SESSION' ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/80 px-3 py-2">
                      <div className="text-xs">
                        <span className="text-zinc-400">السيشنات: </span>
                        <strong className="text-white text-sm">
                          {c.unsettledSessionsCount ?? 0}
                        </strong>
                        <span className="text-emerald-400 mr-2">
                          ({formatEgp((c.unsettledSessionsCount ?? 0) * Number(c.sessionRate ?? 0))})
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={
                            adjustSessionsMutation.isPending ||
                            (c.unsettledSessionsCount ?? 0) <= 0
                          }
                          onClick={() =>
                            adjustSessionsMutation.mutate({
                              coachId: c.id,
                              delta: -1,
                            })
                          }
                          title="إنقاص سيشن (تصحيح خطأ)"
                        >
                          - سيشن
                        </Button>
                        <Button
                          size="sm"
                          disabled={adjustSessionsMutation.isPending}
                          onClick={() =>
                            adjustSessionsMutation.mutate({
                              coachId: c.id,
                              delta: 1,
                            })
                          }
                          title="إضافة سيشن"
                        >
                          + سيشن
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {/* Additional Coach Tracks / Programs */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-zinc-400">
                        برامج إضافية ({c.tracks?.length ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setTrackModalCoach(c);
                          setEditingTrack(null);
                          setTrackNameAr('');
                          setTrackNameEn('');
                          setTrackDiscipline(c.discipline);
                          setTrackCompType('COMMISSION');
                          setTrackCommission(50);
                          setTrackSalary(0);
                          setTrackSessionRate(0);
                        }}
                        className="text-[11px] text-orange-400 hover:text-orange-300 font-medium cursor-pointer"
                      >
                        + إضافة برنامج إضافي
                      </button>
                    </div>

                    {c.tracks && c.tracks.length > 0 ? (
                      <div className="space-y-1.5">
                        {c.tracks.map((tr) => (
                          <div
                            key={tr.id}
                            className="rounded-xl border border-zinc-800 bg-zinc-950/80 px-2.5 py-2 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-white truncate">
                                  {tr.nameAr}
                                </p>
                                <p className="text-[11px] text-zinc-400">
                                  {tr.compensationType === 'PER_SESSION'
                                    ? `${formatEgp(tr.sessionRate)} / سيشن • ${tr.unsettledSessionsCount} سيشن (${formatEgp(tr.unsettledSessionsCount * Number(tr.sessionRate))})`
                                    : tr.compensationType === 'SALARY'
                                      ? `مرتب ${formatEgp(tr.monthlySalary)}`
                                      : tr.compensationType === 'BOTH'
                                        ? `مرتب ${formatEgp(tr.monthlySalary)} + ${tr.commissionPercent}%`
                                        : `${tr.commissionPercent}% عمولة`}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setTrackModalCoach(c);
                                    setEditingTrack(tr);
                                    setTrackNameAr(tr.nameAr);
                                    setTrackNameEn(tr.nameEn ?? '');
                                    setTrackDiscipline(tr.discipline ?? c.discipline);
                                    setTrackCompType(tr.compensationType);
                                    setTrackCommission(Number(tr.commissionPercent));
                                    setTrackSalary(Number(tr.monthlySalary));
                                    setTrackSessionRate(Number(tr.sessionRate));
                                  }}
                                  title="تعديل البرنامج"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setSettlementPage(1);
                                    setSelectedTrackId(tr.id);
                                    setSelectedCoachId(c.id);
                                  }}
                                  title="تسوية هذا البرنامج"
                                >
                                  تسوية
                                </Button>
                              </div>
                            </div>

                            {tr.compensationType === 'PER_SESSION' ? (
                              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={
                                    adjustSessionsMutation.isPending ||
                                    tr.unsettledSessionsCount <= 0
                                  }
                                  onClick={() =>
                                    adjustSessionsMutation.mutate({
                                      coachId: c.id,
                                      trackId: tr.id,
                                      delta: -1,
                                    })
                                  }
                                >
                                  - سيشن
                                </Button>
                                <Button
                                  size="sm"
                                  disabled={adjustSessionsMutation.isPending}
                                  onClick={() =>
                                    adjustSessionsMutation.mutate({
                                      coachId: c.id,
                                      trackId: tr.id,
                                      delta: 1,
                                    })
                                  }
                                >
                                  + سيشن
                                </Button>
                              </div>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>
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
                    onClick={() => {
                      setSettlementPage(1);
                      setSelectedTrackId(null);
                      setSelectedCoachId(c.id);
                    }}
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
          <Pagination
            page={coachPage}
            totalItems={totalCoaches}
            onPageChange={setCoachPage}
          />
        </>
      )}

      {/* Settlement Statement Modal */}
      <Modal
        open={Boolean(selectedCoachId)}
        onClose={() => {
          setSelectedCoachId(null);
          setSelectedTrackId(null);
        }}
        title={
          settlement
            ? `كشف تسوية — ${settlement.coach.nameAr} (${
                selectedTrackId === 'base'
                  ? `الأساسي: ${disciplineLabel(settlement.coach.discipline)}`
                  : settlement.activeTrack
                    ? settlement.activeTrack.nameAr
                    : 'كل البرامج'
              }) • ${COMP_LABELS[settlement.coach.compensationType]}`
            : 'كشف التسوية الشهري'
        }
        maxWidth="max-w-4xl"
      >
        {settlement?.tracks && settlement.tracks.length > 0 ? (
          <div className="no-print flex flex-wrap items-center gap-2 pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedTrackId('base');
                setSettlementPage(1);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer border ${
                selectedTrackId === 'base'
                  ? 'bg-orange-500 text-zinc-950 border-orange-500 font-semibold'
                  : 'bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              البرنامج الأساسي ({disciplineLabel(settlement.coach.discipline)})
            </button>
            {settlement.tracks.map((tr) => (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  setSelectedTrackId(tr.id);
                  setSettlementPage(1);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer border ${
                  selectedTrackId === tr.id
                    ? 'bg-orange-500 text-zinc-950 border-orange-500 font-semibold'
                    : 'bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
                }`}
              >
                {tr.nameAr}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setSelectedTrackId(null);
                setSettlementPage(1);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer border ${
                selectedTrackId === null
                  ? 'bg-orange-500 text-zinc-950 border-orange-500 font-semibold'
                  : 'bg-zinc-950/70 text-zinc-300 border-zinc-800 hover:bg-zinc-800'
              }`}
            >
              كل البرامج (مجمع)
            </button>
          </div>
        ) : null}
        {settlement ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="إجمالي المحصل"
              value={formatEgp(settlement.summary.totalCollected)}
              loading={
                settlementLoading ||
                settlementFetching ||
                adjustSessionsMutation.isPending ||
                settleMutation.isPending
              }
            />
            <StatCard
              label={
                settlement.coach.compensationType === 'PER_SESSION'
                  ? `مستحق الجلسات (${settlement.summary.attendedSessionsCount ?? 0} × ${formatEgp(settlement.summary.sessionRate ?? 0)})`
                  : settlement.coach.compensationType === 'SALARY'
                    ? 'المرتب الشهري الثابت'
                    : settlement.coach.compensationType === 'BOTH'
                      ? 'المرتب + العمولة'
                      : 'حصة الكابتن الإجمالية'
              }
              value={formatEgp(settlement.summary.coachShareTotal)}
              loading={
                settlementLoading ||
                settlementFetching ||
                adjustSessionsMutation.isPending ||
                settleMutation.isPending
              }
            />
            <StatCard
              label="مستحق غير مسوى"
              value={formatEgp(settlement.summary.unsettledShareTotal)}
              loading={
                settlementLoading ||
                settlementFetching ||
                adjustSessionsMutation.isPending ||
                settleMutation.isPending
              }
            />
            <StatCard
              label="حصة الأكاديمية"
              value={formatEgp(settlement.summary.academyShareTotal)}
              loading={
                settlementLoading ||
                settlementFetching ||
                adjustSessionsMutation.isPending ||
                settleMutation.isPending
              }
            />
          </div>
        ) : null}

        <div className="no-print flex flex-wrap items-end justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="من تاريخ">
              <DatePicker
                className="w-40"
                value={fromDate}
                onChange={(val) => {
                  setFromDate(val);
                  setSettlementPage(1);
                }}
              />
            </Field>
            <Field label="إلى تاريخ">
              <DatePicker
                className="w-40"
                value={toDate}
                onChange={(val) => {
                  setToDate(val);
                  setSettlementPage(1);
                }}
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-2">
            {settlement &&
            settlement.coach.compensationType === 'PER_SESSION' &&
            (!settlement.tracks || settlement.tracks.length === 0 || selectedTrackId) ? (
              <>
                <Button
                  variant="outline"
                  disabled={
                    adjustSessionsMutation.isPending ||
                    (settlement.summary.attendedSessionsCount ?? 0) <= 0
                  }
                  onClick={() =>
                    adjustSessionsMutation.mutate({
                      coachId: settlement.coach.id,
                      trackId: selectedTrackId === 'base' ? null : selectedTrackId,
                      delta: -1,
                    })
                  }
                >
                  - سيشن
                </Button>
                <Button
                  variant="secondary"
                  disabled={adjustSessionsMutation.isPending}
                  onClick={() =>
                    adjustSessionsMutation.mutate({
                      coachId: settlement.coach.id,
                      trackId: selectedTrackId === 'base' ? null : selectedTrackId,
                      delta: 1,
                    })
                  }
                >
                  + سيشن
                </Button>
              </>
            ) : null}
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>طباعة PDF</span>
            </Button>
            {settlement &&
            (settlement.summary.unsettledCount > 0 ||
              (settlement.coach.compensationType === 'PER_SESSION' &&
                (settlement.summary.attendedSessionsCount ?? 0) > 0) ||
              (settlement.coach.compensationType !== 'COMMISSION' &&
                settlement.coach.compensationType !== 'PER_SESSION')) ? (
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
                  paginatedSettlementPayments.items.map((p) => (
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
            <Pagination
              page={paginatedSettlementPayments.currentPage}
              totalItems={settlement.payments.length}
              onPageChange={setSettlementPage}
            />

            {settlement.settlements && settlement.settlements.length > 0 ? (
              <div className="mt-5 pt-4 border-t border-zinc-800 space-y-2.5">
                <h3 className="text-xs font-bold text-zinc-300">
                  سجل التسويات السابقة (يمكن التراجع عن التسوية لإرجاع المستحقات كمعلقة)
                </h3>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {settlement.settlements.map((st) => (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-white">
                            {formatEgp(st.totalPaidToCoach)}
                          </span>
                          <Badge tone="info">
                            {st.paymentsCount} دفعة
                          </Badge>
                          {(st.sessionsCount ?? 0) > 0 ? (
                            <Badge tone="success">
                              {st.sessionsCount} سيشن
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-zinc-400">
                          {formatDateAr(st.settledAt)}
                          {st.notes ? ` • ${st.notes}` : ''}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-rose-900/70 text-rose-300 hover:bg-rose-950/60"
                        onClick={() =>
                          setUndoSettlementTarget({
                            id: st.id,
                            settledAt: st.settledAt,
                            totalPaidToCoach: st.totalPaidToCoach,
                          })
                        }
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        <span>تراجع (Undo)</span>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(undoSettlementTarget)}
        title="تأكيد التراجع عن التسوية"
        message={
          undoSettlementTarget
            ? `هل تريد إلغاء التسوية بتاريخ ${formatDateAr(undoSettlementTarget.settledAt)} بمبلغ ${formatEgp(undoSettlementTarget.totalPaidToCoach)}؟ سيتم إرجاع كل الدفعات/السيشنات المرتبطة بها إلى حالة "معلق" (غير مسوّاة).`
            : ''
        }
        confirmLabel="نعم، تراجع عن التسوية"
        loading={undoSettlementMutation.isPending}
        onClose={() => setUndoSettlementTarget(null)}
        onConfirm={() => {
          if (undoSettlementTarget) {
            undoSettlementMutation.mutate(undoSettlementTarget.id);
          }
        }}
      />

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
                  {disciplines
                    .filter(
                      (d) =>
                        d.isActive || d.key === (modalCoach.discipline ?? 'MMA'),
                    )
                    .map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.nameAr}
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
                            {c.nameAr} ({disciplineLabel(c.discipline)})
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

      {/* Add / Edit Coach Track Modal */}
      <Modal
        open={Boolean(trackModalCoach)}
        onClose={() => {
          setTrackModalCoach(null);
          setEditingTrack(null);
        }}
        title={
          editingTrack
            ? `تعديل برنامج: ${editingTrack.nameAr}`
            : `إضافة برنامج / حساب — ${trackModalCoach?.nameAr ?? ''}`
        }
        subtitle="كل برنامج له طريقة حساب وتسوية مستقلة تماماً عن البرامج الأخرى لنفس الكابتن"
        maxWidth="max-w-lg"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="اسم البرنامج (عربي) *">
              <Input
                placeholder="مثال: جوجيتسو أطفال"
                value={trackNameAr}
                onChange={(e) => setTrackNameAr(e.target.value)}
              />
            </Field>
            <Field label="اسم البرنامج (إنجليزي)">
              <Input
                placeholder="e.g. Jiu-Jitsu Kids"
                value={trackNameEn}
                onChange={(e) => setTrackNameEn(e.target.value)}
                dir="ltr"
              />
            </Field>
            <Field label="اللعبة">
              <Select
                value={trackDiscipline}
                onChange={(e) =>
                  setTrackDiscipline(e.target.value as Discipline)
                }
              >
                {disciplines
                  .filter((d) => d.isActive || d.key === trackDiscipline)
                  .map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.nameAr}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="طريقة المحاسبة">
              <Select
                value={trackCompType}
                onChange={(e) =>
                  setTrackCompType(e.target.value as CoachCompensationType)
                }
              >
                {Object.entries(COMP_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>

            {trackCompType === 'COMMISSION' || trackCompType === 'BOTH' ? (
              <Field label="نسبة العمولة (%)">
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={trackCommission}
                  onChange={(e) => setTrackCommission(Number(e.target.value))}
                />
              </Field>
            ) : null}

            {trackCompType === 'SALARY' || trackCompType === 'BOTH' ? (
              <Field label="المرتب الشهري (ج.م)">
                <Input
                  type="number"
                  min={0}
                  value={trackSalary}
                  onChange={(e) => setTrackSalary(Number(e.target.value))}
                />
              </Field>
            ) : null}

            {trackCompType === 'PER_SESSION' ? (
              <Field label="سعر السيشن (ج.م)">
                <Input
                  type="number"
                  min={0}
                  value={trackSessionRate}
                  onChange={(e) => setTrackSessionRate(Number(e.target.value))}
                />
              </Field>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800">
            {editingTrack && trackModalCoach ? (
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  deleteTrackMutation.mutate({
                    coachId: trackModalCoach.id,
                    trackId: editingTrack.id,
                  });
                  setTrackModalCoach(null);
                  setEditingTrack(null);
                }}
              >
                حذف البرنامج
              </Button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setTrackModalCoach(null);
                  setEditingTrack(null);
                }}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                disabled={saveTrackMutation.isPending || !trackNameAr.trim()}
                onClick={() => saveTrackMutation.mutate()}
              >
                {saveTrackMutation.isPending ? 'جاري الحفظ...' : 'حفظ البرنامج'}
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </DashboardShell>
  );
}
