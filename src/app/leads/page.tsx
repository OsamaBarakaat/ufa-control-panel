'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { DatePicker } from '@/components/date-picker';
import { useAuth } from '@/components/providers';
import {
  Badge,
  Button,
  Card,
  ConfirmModal,
  Field,
  Input,
  ListSkeleton,
  Modal,
  PAGE_SIZE,
  Pagination,
  Select,
  StatCard,
  Textarea,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import {
  formatDateAr,
  hasPermission,
} from '@/lib/formatters';
import { useDisciplines } from '@/lib/use-disciplines';
import type {
  Discipline,
  Lead,
  LeadSource,
  LeadStats,
  LeadStatus,
  PaginatedResponse,
} from '@/types/domain';

const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: 'جديد',
  FOLLOW_UP: 'متابعة / تذكير',
  ACCEPTED: 'وافق على الحضور',
  REJECTED: 'رفض / غير مهتم',
  CONVERTED: 'تم التسجيل كمتدرب',
};

const LEAD_STATUS_TONES: Record<
  LeadStatus,
  'danger' | 'warning' | 'success' | 'default' | 'info'
> = {
  NEW: 'info',
  FOLLOW_UP: 'warning',
  ACCEPTED: 'success',
  REJECTED: 'danger',
  CONVERTED: 'success',
};

const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  PHONE_CALL: 'مكالمة هاتفية',
  WHATSAPP: 'واتساب',
  WALK_IN: 'زيارة بالأكاديمية',
  INSTAGRAM: 'إنستجرام',
  FACEBOOK: 'فيسبوك',
  REFERRAL: 'ترشيح من صديق',
  WEBSITE: 'الموقع',
  OTHER: 'أخرى',
};

function toDateTimeLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addDaysPreset(days: number, hour = 14): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return toDateTimeLocalInput(d.toISOString());
}

function formatDateTimeAr(dateStr: string | Date): string {
  return new Date(dateStr).toLocaleString('ar-EG', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildLeadWhatsAppUrl(phone: string, fullName: string): string {
  let clean = phone.replace(/[^\d]/g, '');
  if (clean.startsWith('0')) clean = `2${clean}`;
  if (!clean.startsWith('20') && clean.length === 10) clean = `20${clean}`;
  const msg = `أهلاً ${fullName} 👋\nنتواصل معك من أكاديمية UFA بخصوص استفسارك عن التدريب، يسعدنا مساعدتك في أي وقت 🥊🔥`;
  return `https://wa.me/${clean}?text=${encodeURIComponent(msg)}`;
}

function getReminderBadge(lead: Lead) {
  if (!lead.followUpAt) return null;
  if (lead.status === 'REJECTED' || lead.status === 'CONVERTED') return null;

  const now = new Date();
  const followUp = new Date(lead.followUpAt);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  if (followUp < now) {
    return {
      tone: 'danger' as const,
      label: `تذكير متأخر: ${formatDateTimeAr(followUp)}`,
    };
  }
  if (followUp <= endOfToday) {
    return {
      tone: 'warning' as const,
      label: `تذكير اليوم: ${formatDateTimeAr(followUp)}`,
    };
  }
  return {
    tone: 'info' as const,
    label: `تذكير: ${formatDateTimeAr(followUp)}`,
  };
}

interface LeadFormState {
  fullName: string;
  phone: string;
  whatsappPhone: string;
  discipline: Discipline | '';
  source: LeadSource;
  status: LeadStatus;
  followUpAt: string;
  notes: string;
}

const EMPTY_FORM: LeadFormState = {
  fullName: '',
  phone: '',
  whatsappPhone: '',
  discipline: '',
  source: 'PHONE_CALL',
  status: 'NEW',
  followUpAt: '',
  notes: '',
};

export default function LeadsPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const canWrite = hasPermission(user, 'leads:write');
  const { disciplines, labelOf: disciplineLabel } = useDisciplines(true);

  const [filterTab, setFilterTab] = useState<'ALL' | 'DUE' | LeadStatus>('ALL');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [form, setForm] = useState<LeadFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');

  // Notes & Follow-up Modal
  const [notesLead, setNotesLead] = useState<Lead | null>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [noteStatus, setNoteStatus] = useState<LeadStatus>('FOLLOW_UP');
  const [noteFollowUpAt, setNoteFollowUpAt] = useState('');

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);

  const queryParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (filterTab === 'DUE') {
      params.dueOnly = 'true';
    } else if (filterTab !== 'ALL') {
      params.status = filterTab;
    }
    if (sourceFilter !== 'ALL') {
      params.source = sourceFilter;
    }
    if (search.trim()) {
      params.search = search.trim();
    }
    return params;
  }, [filterTab, sourceFilter, search]);

  const { data: leadsData, isLoading } = useQuery({
    queryKey: ['leads', queryParams, page],
    queryFn: async () => {
      const { data } = await apiClient.get<PaginatedResponse<Lead>>('/leads', {
        params: {
          ...queryParams,
          page,
          pageSize: PAGE_SIZE,
        },
      });
      return data;
    },
    placeholderData: (prev) => prev,
  });

  const leads = leadsData?.items ?? [];
  const totalLeads = leadsData?.total ?? 0;

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ['leads-stats'],
    queryFn: async () => {
      const { data } = await apiClient.get<LeadStats>('/leads/stats');
      return data;
    },
  });

  const invalidateLeads = () => {
    qc.invalidateQueries({ queryKey: ['leads'] });
    qc.invalidateQueries({ queryKey: ['leads-stats'] });
  };

  const saveLead = useMutation({
    mutationFn: async () => {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        whatsappPhone: form.whatsappPhone.trim() || undefined,
        discipline: form.discipline || undefined,
        source: form.source,
        status: form.status,
        followUpAt: form.followUpAt
          ? new Date(form.followUpAt).toISOString()
          : null,
        notes: form.notes.trim() || undefined,
      };
      if (editingLead) {
        const { data } = await apiClient.patch<Lead>(
          `/leads/${editingLead.id}`,
          {
            ...payload,
            whatsappPhone: form.whatsappPhone.trim() || null,
            discipline: form.discipline || null,
            notes: form.notes.trim() || null,
          },
        );
        return data;
      }
      const { data } = await apiClient.post<Lead>('/leads', payload);
      return data;
    },
    onSuccess: () => {
      invalidateLeads();
      setFormOpen(false);
      setEditingLead(null);
      setForm(EMPTY_FORM);
      setFormError('');
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'حدث خطأ أثناء حفظ البيانات';
      setFormError(Array.isArray(msg) ? msg.join('، ') : msg);
    },
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: LeadStatus }) => {
      await apiClient.patch(`/leads/${id}`, { status });
    },
    onSuccess: invalidateLeads,
  });

  const addNoteMutation = useMutation({
    mutationFn: async () => {
      if (!notesLead) return;
      const { data } = await apiClient.post<Lead>(
        `/leads/${notesLead.id}/notes`,
        {
          content: newNoteText.trim(),
          status: noteStatus,
          followUpAt: noteFollowUpAt
            ? new Date(noteFollowUpAt).toISOString()
            : null,
          markContacted: true,
        },
      );
      return data;
    },
    onSuccess: (updated) => {
      invalidateLeads();
      if (updated) {
        setNotesLead(updated);
      }
      setNewNoteText('');
    },
  });

  const deleteLead = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/leads/${id}`);
    },
    onSuccess: () => {
      invalidateLeads();
      setDeleteTarget(null);
    },
  });

  const openCreateModal = () => {
    setEditingLead(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (lead: Lead) => {
    setEditingLead(lead);
    setForm({
      fullName: lead.fullName,
      phone: lead.phone,
      whatsappPhone: lead.whatsappPhone ?? '',
      discipline: lead.discipline ?? '',
      source: lead.source,
      status: lead.status,
      followUpAt: toDateTimeLocalInput(lead.followUpAt),
      notes: lead.notes ?? '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openNotesModal = (lead: Lead) => {
    setNotesLead(lead);
    setNewNoteText('');
    setNoteStatus(lead.status);
    setNoteFollowUpAt(toDateTimeLocalInput(lead.followUpAt));
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.phone.trim()) {
      setFormError('يرجى إدخال الاسم ورقم الهاتف.');
      return;
    }
    setFormError('');
    saveLead.mutate();
  };

  return (
    <DashboardShell
      title="العملاء الجدد (New Leads)"
      subtitle="تسجيل ومتابعة العملاء المحتملين، تذكيرات التواصل، الملاحظات، وحالة القبول أو الرفض"
      actions={
        canWrite ? (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            إضافة عميل جديد
          </Button>
        ) : null
      }
    >
      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="إجمالي العملاء"
          value={stats?.total ?? 0}
          loading={statsLoading}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="تذكيرات مستحقة / اليوم"
          value={stats?.dueCount ?? 0}
          sub={
            (stats?.dueCount ?? 0) > 0
              ? 'يحتاجون تواصل الآن'
              : 'لا توجد تذكيرات متأخرة'
          }
          loading={statsLoading}
          icon={<BellRing className="h-5 w-5" />}
        />
        <StatCard
          label="وافقوا على الحضور"
          value={stats?.acceptedCount ?? 0}
          sub={`تم تسجيل ${stats?.convertedCount ?? 0} كمتدربين`}
          loading={statsLoading}
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="جديد وقيد المتابعة"
          value={(stats?.newCount ?? 0) + (stats?.followUpCount ?? 0)}
          sub={`مرفوض: ${stats?.rejectedCount ?? 0}`}
          loading={statsLoading}
          icon={<UserPlus className="h-5 w-5" />}
        />
      </div>

      {/* Filters & Search */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: 'الكل' },
              {
                key: 'DUE',
                label: `تذكيرات مستحقة (${stats?.dueCount ?? 0})`,
              },
              { key: 'NEW', label: 'جديد' },
              { key: 'FOLLOW_UP', label: 'متابعة' },
              { key: 'ACCEPTED', label: 'وافق على الحضور' },
              { key: 'REJECTED', label: 'رفض' },
              { key: 'CONVERTED', label: 'تم التسجيل' },
            ] as const
          ).map((tab) => {
            const active = filterTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilterTab(tab.key);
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="h-4 w-4 text-zinc-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="ابحث بالاسم أو رقم الهاتف أو الملاحظات..."
              className="pr-10"
            />
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value as LeadSource | 'ALL');
                setPage(1);
              }}
            >
              <option value="ALL">كل مصادر التواصل</option>
              {Object.entries(LEAD_SOURCE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </Select>
            {(search || filterTab !== 'ALL' || sourceFilter !== 'ALL') ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setSearch('');
                  setFilterTab('ALL');
                  setSourceFilter('ALL');
                  setPage(1);
                }}
                className="shrink-0"
              >
                إعادة ضبط
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      {/* Leads List */}
      <Card className="space-y-3">
        {isLoading ? (
          <ListSkeleton count={5} />
        ) : leads.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <p className="text-sm text-zinc-400">
              لا توجد نتائج مطابقة حالياً.
            </p>
            {canWrite ? (
              <Button variant="outline" onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                إضافة أول عميل محتمل
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            {leads.map((lead) => {
            const reminder = getReminderBadge(lead);
            const waPhone = lead.whatsappPhone || lead.phone;
            const notesCount = lead.leadNotes?.length ?? 0;

            return (
              <div
                key={lead.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-950 p-4 hover:border-zinc-700/80 transition"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white text-base">
                      {lead.fullName}
                    </span>
                    <Badge tone={LEAD_STATUS_TONES[lead.status]}>
                      {LEAD_STATUS_LABELS[lead.status]}
                    </Badge>
                    <Badge tone="default">
                      {LEAD_SOURCE_LABELS[lead.source]}
                    </Badge>
                    {lead.discipline ? (
                      <Badge tone="info">
                        {disciplineLabel(lead.discipline)}
                      </Badge>
                    ) : null}
                    {reminder ? (
                      <Badge tone={reminder.tone} className="gap-1">
                        <CalendarClock className="h-3 w-3" />
                        {reminder.label}
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                    <a
                      href={`tel:${lead.phone}`}
                      className="inline-flex items-center gap-1 text-zinc-200 hover:text-orange-400 transition"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {lead.phone}
                    </a>
                    <span>أضيف: {formatDateAr(lead.createdAt)}</span>
                    {lead.lastContactedAt ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        آخر تواصل: {formatDateTimeAr(lead.lastContactedAt)}
                      </span>
                    ) : null}
                    <span>
                      بواسطة:{' '}
                      {lead.createdBy.fullNameAr || lead.createdBy.fullName}
                    </span>
                  </div>

                  {lead.notes ? (
                    <p className="text-xs text-zinc-300 bg-zinc-900/70 border border-zinc-800/80 rounded-lg px-3 py-2 line-clamp-2">
                      {lead.notes}
                    </p>
                  ) : null}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildLeadWhatsAppUrl(waPhone, lead.fullName)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-800 bg-emerald-950/60 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/70 transition"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    واتساب
                  </a>

                  {canWrite ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openNotesModal(lead)}
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" />
                        ملاحظات وتذكير ({notesCount})
                      </Button>

                      <Select
                        className="w-40 py-1.5 text-xs"
                        disabled={updateStatus.isPending}
                        value={lead.status}
                        onChange={(e) =>
                          updateStatus.mutate({
                            id: lead.id,
                            status: e.target.value as LeadStatus,
                          })
                        }
                      >
                        {Object.entries(LEAD_STATUS_LABELS).map(
                          ([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ),
                        )}
                      </Select>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditModal(lead)}
                        title="تعديل"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteTarget(lead)}
                        className="text-rose-400 hover:text-rose-300 hover:bg-rose-950/50"
                        title="حذف"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            );
            })}
            <Pagination
              page={page}
              totalItems={totalLeads}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Create / Edit Lead Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingLead ? 'تعديل بيانات العميل' : 'إضافة عميل جديد (Lead)'}
        subtitle="سجّل بيانات الشخص وموعد التذكير وأي ملاحظات للمتابعة"
      >
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {formError ? (
            <div className="rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="الاسم بالكامل *">
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="مثال: أحمد محمود"
                required
              />
            </Field>
            <Field label="رقم الهاتف *">
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01012345678"
                dir="ltr"
                required
              />
            </Field>
            <Field label="رقم الواتساب (إن اختلف)">
              <Input
                value={form.whatsappPhone}
                onChange={(e) =>
                  setForm({ ...form, whatsappPhone: e.target.value })
                }
                placeholder="اختياري"
                dir="ltr"
              />
            </Field>
            <Field label="مصدر التواصل">
              <Select
                value={form.source}
                onChange={(e) =>
                  setForm({ ...form, source: e.target.value as LeadSource })
                }
              >
                {Object.entries(LEAD_SOURCE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="الرياضة / البرنامج المهتم به">
              <Select
                value={form.discipline}
                onChange={(e) =>
                  setForm({
                    ...form,
                    discipline: e.target.value as Discipline | '',
                  })
                }
              >
                <option value="">غير محدد</option>
                {disciplines
                  .filter((d) => d.isActive || d.key === form.discipline)
                  .map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.nameAr}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="الحالة">
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as LeadStatus })
                }
              >
                {Object.entries(LEAD_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="تذكير للتواصل مرة أخرى (تاريخ ووقت)">
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <DatePicker
                  value={form.followUpAt ? form.followUpAt.slice(0, 10) : ''}
                  onChange={(ymd) => {
                    if (!ymd) {
                      setForm({ ...form, followUpAt: '' });
                      return;
                    }
                    const timePart = form.followUpAt?.slice(11, 16) || '14:00';
                    setForm({ ...form, followUpAt: `${ymd}T${timePart}` });
                  }}
                  placeholder="اختر تاريخ التذكير"
                />
                <Input
                  type="time"
                  value={form.followUpAt ? form.followUpAt.slice(11, 16) : ''}
                  onChange={(e) => {
                    const t = e.target.value || '14:00';
                    const datePart =
                      form.followUpAt?.slice(0, 10) ||
                      new Date().toISOString().slice(0, 10);
                    setForm({ ...form, followUpAt: `${datePart}T${t}` });
                  }}
                  dir="ltr"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      followUpAt: addDaysPreset(1),
                      status:
                        form.status === 'NEW' ? 'FOLLOW_UP' : form.status,
                    })
                  }
                >
                  غداً (2 ظهراً)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      followUpAt: addDaysPreset(3),
                      status:
                        form.status === 'NEW' ? 'FOLLOW_UP' : form.status,
                    })
                  }
                >
                  بعد 3 أيام
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setForm({
                      ...form,
                      followUpAt: addDaysPreset(7),
                      status:
                        form.status === 'NEW' ? 'FOLLOW_UP' : form.status,
                    })
                  }
                >
                  بعد أسبوع
                </Button>
                {form.followUpAt ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setForm({ ...form, followUpAt: '' })}
                  >
                    إلغاء التذكير
                  </Button>
                ) : null}
              </div>
            </div>
          </Field>

          <Field label="ملاحظات">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="مثال: سأل عن مواعيد الكيك بوكسينج وطلب نكلمه بكرة بعد العصر..."
            />
          </Field>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={saveLead.isPending}>
              {saveLead.isPending
                ? 'جاري الحفظ...'
                : editingLead
                  ? 'حفظ التعديلات'
                  : 'إضافة العميل'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Notes & Reminder Timeline Modal */}
      <Modal
        open={Boolean(notesLead)}
        onClose={() => setNotesLead(null)}
        title={
          notesLead ? `متابعة وملاحظات: ${notesLead.fullName}` : 'المتابعة'
        }
        subtitle={notesLead ? `${notesLead.phone}` : undefined}
      >
        {notesLead ? (
          <div className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newNoteText.trim()) return;
                addNoteMutation.mutate();
              }}
              className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950/70 p-4"
            >
              <Field label="إضافة ملاحظة تواصل جديدة">
                <Textarea
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="اكتب نتيجة المكالمة أو الرسالة (مثال: رد ووافق ييجي حصة تجريبية يوم الخميس)..."
                  required
                />
              </Field>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="تحديث الحالة">
                  <Select
                    value={noteStatus}
                    onChange={(e) =>
                      setNoteStatus(e.target.value as LeadStatus)
                    }
                  >
                    {Object.entries(LEAD_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="تحديد / تعديل التذكير القادم">
                  <div className="grid grid-cols-2 gap-2">
                    <DatePicker
                      value={noteFollowUpAt ? noteFollowUpAt.slice(0, 10) : ''}
                      onChange={(ymd) => {
                        if (!ymd) {
                          setNoteFollowUpAt('');
                          return;
                        }
                        const timePart = noteFollowUpAt?.slice(11, 16) || '14:00';
                        setNoteFollowUpAt(`${ymd}T${timePart}`);
                      }}
                      placeholder="اختر التاريخ"
                    />
                    <Input
                      type="time"
                      value={noteFollowUpAt ? noteFollowUpAt.slice(11, 16) : ''}
                      onChange={(e) => {
                        const t = e.target.value || '14:00';
                        const datePart =
                          noteFollowUpAt?.slice(0, 10) ||
                          new Date().toISOString().slice(0, 10);
                        setNoteFollowUpAt(`${datePart}T${t}`);
                      }}
                      dir="ltr"
                    />
                  </div>
                </Field>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setNoteFollowUpAt(addDaysPreset(1))}
                  >
                    غداً
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setNoteFollowUpAt(addDaysPreset(3))}
                  >
                    بعد 3 أيام
                  </Button>
                  {noteFollowUpAt ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setNoteFollowUpAt('')}
                    >
                      مسح التذكير
                    </Button>
                  ) : null}
                </div>
                <Button type="submit" disabled={addNoteMutation.isPending}>
                  {addNoteMutation.isPending
                    ? 'جاري الحفظ...'
                    : 'حفظ الملاحظة والتحديث'}
                </Button>
              </div>
            </form>

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-zinc-400">
                سجل الملاحظات والمتابعات ({notesLead.leadNotes?.length ?? 0})
              </h4>
              {!notesLead.leadNotes || notesLead.leadNotes.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  لا توجد ملاحظات مسجلة حتى الآن.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {notesLead.leadNotes.map((note) => (
                    <div
                      key={note.id}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-950 p-3 space-y-1"
                    >
                      <p className="text-sm text-zinc-100 whitespace-pre-wrap">
                        {note.content}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span>
                          {note.createdBy.fullNameAr || note.createdBy.fullName}
                        </span>
                        <span>{formatDateTimeAr(note.createdAt)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteLead.mutate(deleteTarget.id);
        }}
        loading={deleteLead.isPending}
        message={
          deleteTarget
            ? `هل أنت متأكد من حذف العميل "${deleteTarget.fullName}" وجميع ملاحظاته؟`
            : ''
        }
      />
    </DashboardShell>
  );
}
