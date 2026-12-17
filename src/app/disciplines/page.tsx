'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Edit3,
  Plus,
  Power,
  Tags,
  Trash2,
  X,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  Badge,
  Button,
  Card,
  Input,
  ListSkeleton,
  Modal,
  Select,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { useDisciplines } from '@/lib/use-disciplines';
import type { Coach, SportCategory } from '@/types/domain';

export default function DisciplinesPage() {
  const qc = useQueryClient();
  const { disciplines, isLoading } = useDisciplines(true);
  const { data: coaches = [] } = useQuery({
    queryKey: ['coaches'],
    queryFn: async () => {
      const res = await apiClient.get<Coach[]>('/coaches');
      return res.data;
    },
  });

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<SportCategory | null>(null);

  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [selectedCoachIds, setSelectedCoachIds] = useState<string[]>([]);
  const [coachToAddId, setCoachToAddId] = useState('');
  const [formError, setFormError] = useState('');

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['disciplines'] });
    qc.invalidateQueries({ queryKey: ['coaches'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: {
      nameAr: string;
      nameEn?: string;
      key?: string;
      sortOrder?: number;
      coachIds?: string[];
    }) => apiClient.post<SportCategory>('/disciplines', payload),
    onSuccess: () => {
      invalidateAll();
      setShowAdd(false);
      setNameAr('');
      setNameEn('');
      setKeyInput('');
      setSortOrder('0');
      setFormError('');
      setFeedback({ type: 'success', text: 'تم إضافة الرياضة / التصنيف بنجاح' });
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'فشل إضافة التصنيف');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<{
        nameAr: string;
        nameEn: string;
        isActive: boolean;
        sortOrder: number;
        coachIds: string[];
      }>;
    }) => apiClient.patch<SportCategory>(`/disciplines/${id}`, payload),
    onSuccess: () => {
      invalidateAll();
      setEditing(null);
      setFormError('');
      setFeedback({ type: 'success', text: 'تم تحديث التصنيف بنجاح' });
    },
    onError: (err) => {
      setFormError(err instanceof Error ? err.message : 'فشل تحديث التصنيف');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/disciplines/${id}`),
    onSuccess: () => {
      invalidateAll();
      setFeedback({ type: 'success', text: 'تم حذف التصنيف بنجاح' });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر حذف التصنيف',
      });
    },
  });

  const openAdd = () => {
    setNameAr('');
    setNameEn('');
    setKeyInput('');
    setSortOrder(String(disciplines.length + 1));
    setSelectedCoachIds([]);
    setCoachToAddId('');
    setFormError('');
    setShowAdd(true);
  };

  const openEdit = (item: SportCategory) => {
    setNameAr(item.nameAr);
    setNameEn(item.nameEn);
    setSortOrder(String(item.sortOrder));
    setSelectedCoachIds(item.coaches?.map((c) => c.id) ?? []);
    setCoachToAddId('');
    setFormError('');
    setEditing(item);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim()) {
      setFormError('يرجى كتابة اسم الرياضة بالعربي');
      return;
    }
    createMutation.mutate({
      nameAr: nameAr.trim(),
      nameEn: nameEn.trim() || undefined,
      key: keyInput.trim() || undefined,
      sortOrder: Number(sortOrder) || 0,
      coachIds: selectedCoachIds,
    });
  };

  const handleUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!nameAr.trim()) {
      setFormError('يرجى كتابة اسم الرياضة بالعربي');
      return;
    }
    updateMutation.mutate({
      id: editing.id,
      payload: {
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim() || nameAr.trim(),
        sortOrder: Number(sortOrder) || 0,
        coachIds: selectedCoachIds,
      },
    });
  };

  const renderCoachesPicker = () => {
    const activeCoaches = coaches.filter((c) => c.isActive);
    const availableToAdd = activeCoaches.filter(
      (c) => !selectedCoachIds.includes(c.id),
    );
    return (
      <div className="space-y-2.5 rounded-xl border border-white/10 bg-black/25 p-3">
        <label className="block text-xs font-medium text-white/80">
          الكباتن المرتبطين بهذه الرياضة ({selectedCoachIds.length})
        </label>
        {selectedCoachIds.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {selectedCoachIds.map((cid) => {
              const coach = coaches.find((c) => c.id === cid);
              return (
                <span
                  key={cid}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-xs text-sky-200"
                >
                  <span>{coach?.nameAr ?? cid}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCoachIds((prev) =>
                        prev.filter((id) => id !== cid),
                      )
                    }
                    className="rounded-full p-0.5 text-sky-300 hover:bg-sky-500/30 hover:text-white"
                    title="إزالة الكابتن من هذه الرياضة"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-white/40">
            لم يتم ربط كباتن بهذه الرياضة بعد
          </p>
        )}

        <div className="flex gap-2">
          <Select
            value={coachToAddId}
            onChange={(e) => {
              const val = e.target.value;
              if (val && !selectedCoachIds.includes(val)) {
                setSelectedCoachIds((prev) => [...prev, val]);
              }
              setCoachToAddId('');
            }}
          >
            <option value="">
              {availableToAdd.length > 0
                ? '+ اختر كابتن لإضافته لهذه الرياضة...'
                : 'تم إضافة كل الكباتن النشطين'}
            </option>
            {availableToAdd.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameAr}
              </option>
            ))}
          </Select>
        </div>
      </div>
    );
  };

  return (
    <DashboardShell
      title="الرياضات والتصنيفات"
      subtitle="إدارة الرياضات والأقسام الفعلية داخل الأكاديمية التي يرتبط بها المتدربون والمدربون (منفصلة عن برامج العرض في الموقع)"
      actions={
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          إضافة رياضة / تصنيف جديد
        </Button>
      }
    >

      {feedback && (
        <div
          className={`mb-4 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isLoading ? (
        <ListSkeleton count={6} />
      ) : disciplines.length === 0 ? (
        <Card className="p-8 text-center text-white/50">
          لا توجد تصنيفات مضافة بعد
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {disciplines.map((d) => (
            <Card
              key={d.id}
              className={`flex flex-col justify-between gap-4 ${
                !d.isActive ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                    <Tags className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-white">{d.nameAr}</div>
                    <div className="text-xs text-white/60">{d.nameEn}</div>
                    <div className="mt-1 font-mono text-[11px] text-white/40">
                      {d.key}
                    </div>
                  </div>
                </div>
                <Badge tone={d.isActive ? 'success' : 'danger'}>
                  {d.isActive ? 'مفعل' : 'معطل'}
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/25 p-2.5 text-center">
                <div>
                  <div className="text-sm font-bold text-white">
                    {d.stats?.activeTrainees ?? 0}
                  </div>
                  <div className="text-[11px] text-white/50">متدرب نشط</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-white">
                    {d.stats?.totalTrainees ?? 0}
                  </div>
                  <div className="text-[11px] text-white/50">إجمالي المتدربين</div>
                </div>
                <div>
                  <div className="text-sm font-bold text-orange-400">
                    {d.stats?.coachesCount ?? 0}
                  </div>
                  <div className="text-[11px] text-white/50">كباتن</div>
                </div>
              </div>

              {d.coaches && d.coaches.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {d.coaches.map((c) => (
                    <Badge key={c.id} tone="info">
                      {c.nameAr}
                      {c.trackNames.length > 0 && !c.viaBase
                        ? ` (${c.trackNames.join('، ')})`
                        : ''}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/40">
                  لا يوجد كباتن مرتبطين بهذه الرياضة حالياً
                </p>
              )}

              <div className="flex items-center justify-between border-t border-white/10 pt-3">
                <span className="text-xs text-white/40">
                  الترتيب: {d.sortOrder}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => openEdit(d)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    تعديل
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      updateMutation.mutate({
                        id: d.id,
                        payload: { isActive: !d.isActive },
                      })
                    }
                    disabled={updateMutation.isPending}
                    title={d.isActive ? 'تعطيل' : 'تفعيل'}
                  >
                    {d.isActive ? (
                      <Power className="h-3.5 w-3.5 text-amber-400" />
                    ) : (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (confirm(`هل أنت متأكد من حذف "${d.nameAr}"؟`)) {
                        deleteMutation.mutate(d.id);
                      }
                    }}
                    disabled={deleteMutation.isPending}
                    title="حذف"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-400" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={showAdd}
        onClose={() => setShowAdd(false)}
        title="إضافة رياضة / تصنيف جديد"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs text-white/70">
              اسم الرياضة بالعربي *
            </label>
            <Input
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: مواي تاي (Muay Thai)"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-white/70">
              الاسم بالإنجليزية (اختياري)
            </label>
            <Input
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="مثال: Muay Thai"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs text-white/70">
                الكود البرمجي (اختياري - يولّد تلقائياً)
              </label>
              <Input
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="مثال: MUAY_THAI"
                className="font-mono uppercase"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-white/70">
                الترتيب
              </label>
              <Input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </div>
          </div>

          {renderCoachesPicker()}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowAdd(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'جاري الحفظ...' : 'إضافة التصنيف'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`تعديل التصنيف: ${editing?.nameAr ?? ''}`}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs text-white/70">
              اسم الرياضة بالعربي *
            </label>
            <Input
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-white/70">
              الاسم بالإنجليزية
            </label>
            <Input
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-white/70">
              الترتيب
            </label>
            <Input
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
          </div>

          {renderCoachesPicker()}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(null)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
