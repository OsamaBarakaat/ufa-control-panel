'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Wallet } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  Select,
  TableSkeleton,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { formatEgp } from '@/lib/formatters';

export default function HrPage() {
  const qc = useQueryClient();
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [adjModalOpen, setAdjModalOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [baseSalary, setBaseSalary] = useState(0);

  const [adjStaffId, setAdjStaffId] = useState('');
  const [adjType, setAdjType] = useState<'ADVANCE' | 'BONUS' | 'DEDUCTION'>(
    'ADVANCE',
  );
  const [adjAmount, setAdjAmount] = useState(0);
  const [adjReason, setAdjReason] = useState('');

  const { data: payroll = [], isLoading } = useQuery({
    queryKey: ['hr-payroll'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        Array<{
          id: string;
          fullName: string;
          jobTitle: string;
          baseSalary: number;
          advances: number;
          bonuses: number;
          deductions: number;
          netPayable: number;
        }>
      >('/hr/payroll');
      return data;
    },
  });

  const addStaff = useMutation({
    mutationFn: async () => {
      await apiClient.post('/hr/staff', {
        fullName,
        phone,
        jobTitle,
        baseSalary: Number(baseSalary),
      });
    },
    onSuccess: () => {
      setStaffModalOpen(false);
      setFullName('');
      setPhone('');
      setJobTitle('');
      setBaseSalary(0);
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
    },
  });

  const addAdjustment = useMutation({
    mutationFn: async () => {
      const now = new Date();
      await apiClient.post('/hr/adjustments', {
        staffId: adjStaffId,
        type: adjType,
        amount: Number(adjAmount),
        reason: adjReason,
        month: now.getMonth() + 1,
        year: now.getFullYear(),
      });
    },
    onSuccess: () => {
      setAdjModalOpen(false);
      setAdjAmount(0);
      setAdjReason('');
      qc.invalidateQueries({ queryKey: ['hr-payroll'] });
    },
  });

  return (
    <DashboardShell
      title="الموظفين والرواتب والسلف"
      subtitle="إدارة الموظفين وتسجيل السلف والمكافآت والخصومات الشهرية"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setAdjModalOpen(true)}>
            <Wallet className="h-4 w-4" />
            <span>تسجيل سلفة / مكافأة / خصم</span>
          </Button>
          <Button onClick={() => setStaffModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>إضافة موظف جديد</span>
          </Button>
        </div>
      }
    >
      <Card className="space-y-4">
        <h2 className="font-bold text-white">مسير الرواتب للشهر الحالي</h2>
        {isLoading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : payroll.length === 0 ? (
          <p className="text-sm text-zinc-400 py-6 text-center">
            لا يوجد موظفون مسجلون حالياً.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="border-b border-zinc-800 text-xs text-zinc-400">
                <tr>
                  <th className="py-2.5">الموظف</th>
                  <th className="py-2.5">الوظيفة</th>
                  <th className="py-2.5">الأساسي</th>
                  <th className="py-2.5">السلف</th>
                  <th className="py-2.5">المكافآت</th>
                  <th className="py-2.5">الخصومات</th>
                  <th className="py-2.5">الصافي المستحق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {payroll.map((s) => (
                  <tr key={s.id} className="hover:bg-zinc-950/40">
                    <td className="py-3 font-semibold text-white">
                      {s.fullName}
                    </td>
                    <td className="py-3 text-zinc-400">{s.jobTitle}</td>
                    <td className="py-3">{formatEgp(s.baseSalary)}</td>
                    <td className="py-3 text-amber-400">
                      {formatEgp(s.advances)}
                    </td>
                    <td className="py-3 text-emerald-400">
                      {formatEgp(s.bonuses)}
                    </td>
                    <td className="py-3 text-rose-400">
                      {formatEgp(s.deductions)}
                    </td>
                    <td className="py-3 font-bold text-white">
                      {formatEgp(s.netPayable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add Staff Modal */}
      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title="إضافة موظف جديد"
        subtitle="أدخل بيانات الموظف والراتب الأساسي الشهري"
        maxWidth="max-w-lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="الاسم الكامل">
            <Input
              placeholder="مثال: محمود مصطفى"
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
          <Field label="المسمى الوظيفي">
            <Input
              placeholder="مسؤول استقبال"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
            />
          </Field>
          <Field label="الراتب الأساسي (ج.م)">
            <Input
              type="number"
              value={baseSalary || ''}
              onChange={(e) => setBaseSalary(Number(e.target.value))}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setStaffModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => addStaff.mutate()}
            disabled={!fullName || !phone || addStaff.isPending}
          >
            {addStaff.isPending ? 'جاري الحفظ...' : 'إضافة الموظف'}
          </Button>
        </div>
      </Modal>

      {/* Adjustment Modal */}
      <Modal
        open={adjModalOpen}
        onClose={() => setAdjModalOpen(false)}
        title="تسجيل سلفة / مكافأة / خصم"
        subtitle="تُسجل تلقائياً في مسير الرواتب للشهر الحالي"
        maxWidth="max-w-lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="الموظف">
            <Select
              value={adjStaffId}
              onChange={(e) => setAdjStaffId(e.target.value)}
            >
              <option value="">اختر الموظف...</option>
              {payroll.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="نوع الحركة">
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
              value={adjAmount || ''}
              onChange={(e) => setAdjAmount(Number(e.target.value))}
            />
          </Field>
          <Field label="السبب / ملاحظات">
            <Input
              placeholder="مثال: سلفة منتصف الشهر"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
            />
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
            {addAdjustment.isPending ? 'جاري التسجيل...' : 'تأكيد الحركة'}
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
