'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Edit2, Plus, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  Badge,
  Button,
  Card,
  ConfirmModal,
  Field,
  Input,
  ListSkeleton,
  Modal,
  Select,
  StatCard,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatDateAr, formatEgp } from '@/lib/formatters';

interface AdjustmentRow {
  id: string;
  type: 'ADVANCE' | 'BONUS' | 'DEDUCTION';
  amount: string | number;
  reason?: string | null;
  recordedAt: string;
  month: number;
  year: number;
}

interface StaffDetail {
  id: string;
  fullName: string;
  phone: string;
  jobTitle: string;
  baseSalary: string | number;
  isActive: boolean;
  adjustments: AdjustmentRow[];
}

const ADJ_LABELS: Record<AdjustmentRow['type'], { label: string; tone: 'warning' | 'success' | 'danger' }> = {
  ADVANCE: { label: 'سلفة', tone: 'warning' },
  BONUS: { label: 'مكافأة', tone: 'success' },
  DEDUCTION: { label: 'خصم', tone: 'danger' },
};

function StaffDetailContent() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const [editStaffOpen, setEditStaffOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [baseSalary, setBaseSalary] = useState(0);
  const [deleteStaffOpen, setDeleteStaffOpen] = useState(false);

  const [adjModalOpen, setAdjModalOpen] = useState(false);
  const [editingAdj, setEditingAdj] = useState<AdjustmentRow | null>(null);
  const [adjType, setAdjType] = useState<AdjustmentRow['type']>('DEDUCTION');
  const [adjAmount, setAdjAmount] = useState(0);
  const [adjReason, setAdjReason] = useState('');
  const [adjDate, setAdjDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deleteAdjTarget, setDeleteAdjTarget] = useState<AdjustmentRow | null>(null);

  const { data: staff, isLoading } = useQuery({
    queryKey: ['hr-staff-detail', id],
    queryFn: async () => {
      const { data } = await apiClient.get<StaffDetail>(`/hr/staff/${id}`);
      return data;
    },
    enabled: Boolean(id),
  });

  const openEditStaff = () => {
    if (!staff) return;
    setFullName(staff.fullName);
    setPhone(staff.phone);
    setJobTitle(staff.jobTitle);
    setBaseSalary(Number(staff.baseSalary));
    setEditStaffOpen(true);
  };

  const openAddAdj = () => {
    setEditingAdj(null);
    setAdjType('DEDUCTION');
    setAdjAmount(0);
    setAdjReason('');
    setAdjDate(new Date().toISOString().slice(0, 10));
    setAdjModalOpen(true);
  };

  const openEditAdj = (adj: AdjustmentRow) => {
    setEditingAdj(adj);
    setAdjType(adj.type);
    setAdjAmount(Number(adj.amount));
    setAdjReason(adj.reason ?? '');
    setAdjDate(adj.recordedAt.slice(0, 10));
    setAdjModalOpen(true);
  };

  const updateStaff = useMutation({
    mutationFn: async () => {
      await apiClient.patch(`/hr/staff/${id}`, {
        fullName,
        phone,
        jobTitle,
        baseSalary: Number(baseSalary),
      });
    },
    onSuccess: () => {
      setEditStaffOpen(false);
      qc.invalidateQueries({ queryKey: ['hr-staff-detail', id] });
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
    },
  });

  const deleteStaff = useMutation({
    mutationFn: async () => {
      await apiClient.delete(`/hr/staff/${id}`);
    },
    onSuccess: () => {
      router.replace('/hr');
    },
  });

  const saveAdj = useMutation({
    mutationFn: async () => {
      const dt = adjDate ? new Date(`${adjDate}T12:00:00`) : new Date();
      if (editingAdj) {
        await apiClient.patch(`/hr/adjustments/${editingAdj.id}`, {
          type: adjType,
          amount: Number(adjAmount),
          reason: adjReason,
          recordedAt: dt.toISOString(),
        });
      } else {
        await apiClient.post('/hr/adjustments', {
          staffId: id,
          type: adjType,
          amount: Number(adjAmount),
          reason: adjReason,
          month: dt.getMonth() + 1,
          year: dt.getFullYear(),
          recordedAt: dt.toISOString(),
        });
      }
    },
    onSuccess: () => {
      setAdjModalOpen(false);
      qc.invalidateQueries({ queryKey: ['hr-staff-detail', id] });
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
    },
  });

  const deleteAdj = useMutation({
    mutationFn: async (adjId: string) => {
      await apiClient.delete(`/hr/adjustments/${adjId}`);
    },
    onSuccess: () => {
      setDeleteAdjTarget(null);
      qc.invalidateQueries({ queryKey: ['hr-staff-detail', id] });
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
    },
  });

  const adjustments = staff?.adjustments ?? [];
  const totalBonuses = adjustments
    .filter((a) => a.type === 'BONUS')
    .reduce((s, a) => s + Number(a.amount), 0);
  const totalAdvances = adjustments
    .filter((a) => a.type === 'ADVANCE')
    .reduce((s, a) => s + Number(a.amount), 0);
  const totalDeductions = adjustments
    .filter((a) => a.type === 'DEDUCTION')
    .reduce((s, a) => s + Number(a.amount), 0);

  return (
    <DashboardShell
      title={staff ? `ملف الموظف: ${staff.fullName}` : 'تفاصيل الموظف'}
      subtitle={staff ? `${staff.jobTitle} • ${staff.phone}` : 'جاري التحميل...'}
      actions={
        <div className="flex flex-wrap gap-2">
          <Link href="/hr">
            <Button variant="outline" size="sm">
              <ArrowRight className="h-4 w-4" />
              <span>العودة للموظفين</span>
            </Button>
          </Link>
          {staff ? (
            <>
              <Button size="sm" variant="secondary" onClick={openEditStaff}>
                <Edit2 className="h-3.5 w-3.5" />
                <span>تعديل الموظف</span>
              </Button>
              <Button size="sm" onClick={openAddAdj}>
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة خصم / سلفة / مكافأة</span>
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => setDeleteStaffOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>حذف الموظف</span>
              </Button>
            </>
          ) : null}
        </div>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="الراتب الأساسي"
          value={formatEgp(staff?.baseSalary ?? 0)}
          loading={isLoading}
        />
        <StatCard
          label="إجمالي المكافآت"
          value={formatEgp(totalBonuses)}
          loading={isLoading}
        />
        <StatCard
          label="إجمالي السلف"
          value={formatEgp(totalAdvances)}
          loading={isLoading}
        />
        <StatCard
          label="إجمالي الخصومات"
          value={formatEgp(totalDeductions)}
          loading={isLoading}
        />
      </div>

      <Card className="space-y-4">
        <h2 className="font-bold text-white">سجل الخصومات والسلف والمكافآت</h2>
        {isLoading ? (
          <ListSkeleton count={4} />
        ) : adjustments.length === 0 ? (
          <p className="text-sm text-zinc-500">لا توجد خصومات أو سلف أو مكافآت مسجلة لهذا الموظف.</p>
        ) : (
          <div className="space-y-2">
            {adjustments.map((adj) => {
              const meta = ADJ_LABELS[adj.type];
              return (
                <div
                  key={adj.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="font-bold text-white">
                        {formatEgp(adj.amount)}
                      </span>
                      <span className="text-xs text-zinc-400">
                        • {formatDateAr(adj.recordedAt)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-300">
                      السبب: {adj.reason || 'بدون سبب مسجل'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditAdj(adj)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setDeleteAdjTarget(adj)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Edit Staff Modal */}
      <Modal
        open={editStaffOpen}
        onClose={() => setEditStaffOpen(false)}
        title="تعديل بيانات الموظف"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="الاسم الكامل">
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="الهاتف">
            <Input
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^0-9+\s-]/g, ''))}
            />
          </Field>
          <Field label="المسمى الوظيفي">
            <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          </Field>
          <Field label="الراتب الأساسي (ج.م)">
            <Input
              type="number"
              value={baseSalary}
              onChange={(e) => setBaseSalary(Number(e.target.value))}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setEditStaffOpen(false)}>
            إلغاء
          </Button>
          <Button onClick={() => updateStaff.mutate()} disabled={updateStaff.isPending}>
            {updateStaff.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
          </Button>
        </div>
      </Modal>

      {/* Add/Edit Adjustment Modal */}
      <Modal
        open={adjModalOpen}
        onClose={() => setAdjModalOpen(false)}
        title={editingAdj ? 'تعديل الخصم / السلفة / المكافأة' : 'إضافة خصم / سلفة / مكافأة'}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="النوع">
            <Select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value as AdjustmentRow['type'])}
            >
              <option value="ADVANCE">سلفة</option>
              <option value="BONUS">مكافأة</option>
              <option value="DEDUCTION">خصم</option>
            </Select>
          </Field>
          <Field label="المبلغ (ج.م)">
            <Input
              type="number"
              value={adjAmount}
              onChange={(e) => setAdjAmount(Number(e.target.value))}
            />
          </Field>
          <Field label="التاريخ">
            <DatePicker className="w-full" value={adjDate} onChange={setAdjDate} />
          </Field>
          <Field label="السبب">
            <Input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setAdjModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => saveAdj.mutate()}
            disabled={adjAmount <= 0 || saveAdj.isPending}
          >
            {saveAdj.isPending ? 'جاري الحفظ...' : 'حفظ'}
          </Button>
        </div>
      </Modal>

      <ConfirmModal
        open={deleteStaffOpen}
        onClose={() => setDeleteStaffOpen(false)}
        onConfirm={() => deleteStaff.mutate()}
        loading={deleteStaff.isPending}
        title="تأكيد حذف الموظف"
        message={`هل أنت متأكد من حذف الموظف "${staff?.fullName}" نهائياً؟`}
      />

      <ConfirmModal
        open={Boolean(deleteAdjTarget)}
        onClose={() => setDeleteAdjTarget(null)}
        onConfirm={() => deleteAdjTarget && deleteAdj.mutate(deleteAdjTarget.id)}
        loading={deleteAdj.isPending}
        title="تأكيد حذف الحركة"
        message={`هل أنت متأكد من حذف ${deleteAdjTarget ? ADJ_LABELS[deleteAdjTarget.type].label : ''} بقيمة ${formatEgp(deleteAdjTarget?.amount ?? 0)}؟`}
      />
    </DashboardShell>
  );
}

export default function StaffDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-zinc-400 text-sm">
          جاري التحميل...
        </div>
      }
    >
      <StaffDetailContent />
    </Suspense>
  );
}
