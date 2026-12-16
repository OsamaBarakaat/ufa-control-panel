'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Eye, Plus, Search, Trash2, Wallet } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import {
  Button,
  Card,
  ConfirmModal,
  Field,
  Input,
  Modal,
  paginate,
  Pagination,
  Select,
  TableSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatEgp } from '@/lib/formatters';

interface PayrollRow {
  id: string;
  fullName: string;
  jobTitle: string;
  baseSalary: number;
  advances: number;
  bonuses: number;
  deductions: number;
  netPayable: number;
}

interface StaffRow {
  id: string;
  fullName: string;
  phone: string;
  jobTitle: string;
  baseSalary: string | number;
  isActive: boolean;
}

export default function HrPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffRow | null>(null);
  const [deleteStaffTarget, setDeleteStaffTarget] = useState<PayrollRow | null>(null);
  const [adjModalOpen, setAdjModalOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [baseSalary, setBaseSalary] = useState(0);

  const [adjStaffId, setAdjStaffId] = useState('');
  const [adjType, setAdjType] = useState<'ADVANCE' | 'BONUS' | 'DEDUCTION'>('ADVANCE');
  const [adjAmount, setAdjAmount] = useState(0);
  const [adjReason, setAdjReason] = useState('');
  const [adjDate, setAdjDate] = useState('');

  const { data: payroll = [], isLoading } = useQuery({
    queryKey: ['hr-payroll'],
    queryFn: async () => {
      const { data } = await apiClient.get<PayrollRow[]>('/hr/payroll');
      return data;
    },
  });

  const filteredPayroll = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return payroll;
    return payroll.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.jobTitle.toLowerCase().includes(q),
    );
  }, [payroll, search]);

  const paginatedPayroll = useMemo(
    () => paginate(filteredPayroll, page),
    [filteredPayroll, page],
  );

  const { data: staffList = [] } = useQuery({
    queryKey: ['hr-staff'],
    queryFn: async () => {
      const { data } = await apiClient.get<StaffRow[]>('/hr/staff');
      return data;
    },
  });

  const openCreateStaff = () => {
    setEditingStaff(null);
    setFullName('');
    setPhone('');
    setJobTitle('');
    setBaseSalary(0);
    setStaffModalOpen(true);
  };

  const openEditStaff = (id: string) => {
    const found = staffList.find((s) => s.id === id);
    if (!found) return;
    setEditingStaff(found);
    setFullName(found.fullName);
    setPhone(found.phone);
    setJobTitle(found.jobTitle);
    setBaseSalary(Number(found.baseSalary));
    setStaffModalOpen(true);
  };

  const saveStaff = useMutation({
    mutationFn: async () => {
      const payload = {
        fullName,
        phone,
        jobTitle,
        baseSalary: Number(baseSalary),
      };
      if (editingStaff) {
        await apiClient.patch(`/hr/staff/${editingStaff.id}`, payload);
      } else {
        await apiClient.post('/hr/staff', payload);
      }
    },
    onSuccess: () => {
      setStaffModalOpen(false);
      setEditingStaff(null);
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
      qc.invalidateQueries({ queryKey: ['hr-staff'] });
    },
  });

  const deleteStaff = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/hr/staff/${id}`);
    },
    onSuccess: () => {
      setDeleteStaffTarget(null);
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
      qc.invalidateQueries({ queryKey: ['hr-staff'] });
    },
  });

  const addAdjustment = useMutation({
    mutationFn: async () => {
      const dt = adjDate ? new Date(`${adjDate}T12:00:00`) : new Date();
      await apiClient.post('/hr/adjustments', {
        staffId: adjStaffId,
        type: adjType,
        amount: Number(adjAmount),
        reason: adjReason,
        month: dt.getMonth() + 1,
        year: dt.getFullYear(),
        recordedAt: dt.toISOString(),
      });
    },
    onSuccess: () => {
      setAdjModalOpen(false);
      setAdjAmount(0);
      setAdjReason('');
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
      qc.invalidateQueries({ queryKey: ['hr-staff'] });
    },
  });

  return (
    <DashboardShell
      title="الموظفين والرواتب والسلف"
      subtitle="إدارة الموظفين، المرتبات، السلف، الخصومات، والمكافآت مع صفحة تفاصيل كاملة لكل موظف"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setAdjModalOpen(true)}>
            <Wallet className="h-4 w-4" />
            <span>تسجيل سلفة / خصم / مكافأة</span>
          </Button>
          <Button onClick={openCreateStaff}>
            <Plus className="h-4 w-4" />
            <span>إضافة موظف</span>
          </Button>
        </div>
      }
    >
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-white">كشف الرواتب الشهري</h2>
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="h-4 w-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                className="pr-9"
                placeholder="بحث باسم الموظف أو الوظيفة..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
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
        </div>
        {isLoading ? (
          <TableSkeleton rows={5} cols={8} />
        ) : filteredPayroll.length === 0 ? (
          <p className="text-sm text-zinc-500">لا توجد نتائج مطابقة.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                  <tr>
                    <th className="py-2.5">الموظف</th>
                    <th className="py-2.5">الوظيفة</th>
                    <th className="py-2.5">الراتب الأساسي</th>
                    <th className="py-2.5">مكافآت</th>
                    <th className="py-2.5">سلف</th>
                    <th className="py-2.5">خصومات</th>
                    <th className="py-2.5">الصافي المستحق</th>
                    <th className="py-2.5">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {paginatedPayroll.items.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-950/60">
                    <td className="py-2.5 font-semibold text-white">
                      <Link
                        href={`/hr/${p.id}`}
                        className="hover:text-orange-400 transition"
                      >
                        {p.fullName}
                      </Link>
                    </td>
                    <td className="py-2.5 text-zinc-400">{p.jobTitle}</td>
                    <td className="py-2.5">{formatEgp(p.baseSalary)}</td>
                    <td className="py-2.5 text-emerald-400">{formatEgp(p.bonuses)}</td>
                    <td className="py-2.5 text-amber-400">{formatEgp(p.advances)}</td>
                    <td className="py-2.5 text-rose-400">{formatEgp(p.deductions)}</td>
                    <td className="py-2.5 font-bold text-white">
                      {formatEgp(p.netPayable)}
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Link href={`/hr/${p.id}`}>
                          <Button size="sm" variant="outline" title="صفحة الموظف والتفاصيل">
                            <Eye className="h-3.5 w-3.5" />
                            <span>التفاصيل</span>
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openEditStaff(p.id)}
                          title="تعديل"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => setDeleteStaffTarget(p)}
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={paginatedPayroll.currentPage}
              totalItems={filteredPayroll.length}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={editingStaff ? `تعديل بيانات: ${editingStaff.fullName}` : 'إضافة موظف جديد'}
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
          <Button variant="ghost" onClick={() => setStaffModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => saveStaff.mutate()}
            disabled={!fullName || !jobTitle || saveStaff.isPending}
          >
            {saveStaff.isPending ? 'جاري الحفظ...' : 'حفظ الموظف'}
          </Button>
        </div>
      </Modal>

      <Modal
        open={adjModalOpen}
        onClose={() => setAdjModalOpen(false)}
        title="تسجيل سلفة / خصم / مكافأة"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="الموظف">
            <Select value={adjStaffId} onChange={(e) => setAdjStaffId(e.target.value)}>
              <option value="">اختر الموظف...</option>
              {payroll.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="النوع">
            <Select
              value={adjType}
              onChange={(e) =>
                setAdjType(e.target.value as 'ADVANCE' | 'BONUS' | 'DEDUCTION')
              }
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
          <Field label="السبب" className="sm:col-span-2">
            <Input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setAdjModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => addAdjustment.mutate()}
            disabled={!adjStaffId || adjAmount <= 0 || addAdjustment.isPending}
          >
            تسجيل
          </Button>
        </div>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteStaffTarget)}
        onClose={() => setDeleteStaffTarget(null)}
        onConfirm={() => deleteStaffTarget && deleteStaff.mutate(deleteStaffTarget.id)}
        loading={deleteStaff.isPending}
        title="تأكيد حذف الموظف"
        message={`هل أنت متأكد من حذف الموظف "${deleteStaffTarget?.fullName}" وكافة سلفه وخصوماته نهائياً؟`}
      />
    </DashboardShell>
  );
}
