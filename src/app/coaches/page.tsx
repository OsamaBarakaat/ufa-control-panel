'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Edit2, FileText, Plus, Printer, User } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { ImageUploadField } from '@/components/image-upload';
import {
  Badge,
  Button,
  Card,
  CardGridSkeleton,
  Field,
  Input,
  Modal,
  Select,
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
  };
  summary: {
    paymentsCount: number;
    unsettledCount: number;
    totalCollected: number;
    coachShareTotal: number;
    unsettledShareTotal: number;
    academyShareTotal: number;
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
};

export default function CoachesPage() {
  const qc = useQueryClient();
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null);
  const [modalCoach, setModalCoach] = useState<Partial<Coach> | null>(null);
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
          compType === 'SALARY' ? 0 : Number(modalCoach.commissionPercent ?? 50),
        monthlySalary:
          compType === 'COMMISSION' ? 0 : Number(modalCoach.monthlySalary ?? 0),
        websiteTitleAr:
          modalCoach.websiteTitleAr ||
          `مدرب ${DISCIPLINE_LABELS[modalCoach.discipline ?? 'MMA']}`,
        websiteTitleEn:
          modalCoach.websiteTitleEn ||
          `${DISCIPLINE_LABELS[modalCoach.discipline ?? 'MMA']} Coach`,
        imageUrl: modalCoach.imageUrl,
        phone: modalCoach.phone,
      };
      if (modalCoach.id) {
        await apiClient.patch(`/coaches/${modalCoach.id}`, payload);
      } else {
        await apiClient.post('/coaches', {
          ...payload,
          slug:
            modalCoach.slug ||
            (modalCoach.nameEn ?? 'coach').toLowerCase().replace(/\s+/g, '-'),
        });
      }
    },
    onSuccess: () => {
      setModalCoach(null);
      qc.invalidateQueries({ queryKey: ['coaches'] });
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

  return (
    <DashboardShell
      title="المدربين والتسويات الشهرية"
      subtitle="إدارة المدربين، نظام المحاسبة (عمولة أو مرتب)، وتسوية المستحقات"
      actions={
        <Button
          onClick={() =>
            setModalCoach({
              discipline: 'MMA',
              compensationType: 'COMMISSION',
              commissionPercent: 50,
              monthlySalary: 0,
            })
          }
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
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    {c.compensationType === 'SALARY' ? (
                      <Badge tone="warning">
                        مرتب {formatEgp(c.monthlySalary)}
                      </Badge>
                    ) : c.compensationType === 'BOTH' ? (
                      <Badge tone="info">
                        مرتب + {c.commissionPercent}%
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

              <div className="flex items-center justify-between gap-2 px-4 py-3 border-t border-zinc-800/80 bg-zinc-950/40">
                <span className="text-xs text-zinc-400">
                  الاشتراكات: {c._count?.subscriptions ?? 0}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setModalCoach(c)}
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
        subtitle={
          settlement
            ? `إجمالي المحصل: ${formatEgp(settlement.summary.totalCollected)} • مستحق غير مسوى: ${formatEgp(settlement.summary.unsettledShareTotal)}`
            : undefined
        }
        maxWidth="max-w-4xl"
      >
        <div className="no-print flex flex-wrap items-end justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="من تاريخ">
              <Input
                type="date"
                className="w-40"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </Field>
            <Field label="إلى تاريخ">
              <Input
                type="date"
                className="w-40"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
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
                </Select>
              </Field>

              {(modalCoach.compensationType ?? 'COMMISSION') !== 'SALARY' ? (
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

              {(modalCoach.compensationType ?? 'COMMISSION') !== 'COMMISSION' ? (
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
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <Button variant="ghost" onClick={() => setModalCoach(null)}>
                إلغاء
              </Button>
              <Button
                onClick={() => saveCoach.mutate()}
                disabled={
                  saveCoach.isPending || !modalCoach.nameAr || !modalCoach.nameEn
                }
              >
                {saveCoach.isPending ? 'جاري الحفظ...' : 'حفظ المدرب'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </DashboardShell>
  );
}
