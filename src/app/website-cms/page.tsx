'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Image as ImageIcon, Plus, Save, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { ImageUploadField } from '@/components/image-upload';
import {
  Badge,
  Button,
  Card,
  CardGridSkeleton,
  Field,
  Input,
  ListSkeleton,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { DISCIPLINE_LABELS } from '@/lib/formatters';
import type { Discipline, Program } from '@/types/domain';

export default function WebsiteCmsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'programs' | 'faqs' | 'sections'>('programs');
  const [editingProgram, setEditingProgram] = useState<Partial<Program> | null>(
    null,
  );
  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);

  const [questionAr, setQuestionAr] = useState('');
  const [questionEn, setQuestionEn] = useState('');
  const [answerAr, setAnswerAr] = useState('');
  const [answerEn, setAnswerEn] = useState('');

  const [secSlug, setSecSlug] = useState('');
  const [secTitleAr, setSecTitleAr] = useState('');
  const [secTitleEn, setSecTitleEn] = useState('');
  const [secSubAr, setSecSubAr] = useState('');
  const [secBody, setSecBody] = useState('');

  const { data: programs = [], isLoading: progLoading } = useQuery({
    queryKey: ['cms-programs'],
    queryFn: async () => {
      const { data } = await apiClient.get<Program[]>('/cms/programs');
      return data;
    },
  });

  const { data: faqs = [], isLoading: faqLoading } = useQuery({
    queryKey: ['cms-faqs'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        Array<{
          id: string;
          questionAr: string;
          questionEn: string;
          answerAr: string;
        }>
      >('/cms/faqs');
      return data;
    },
  });

  const { data: sections = [], isLoading: secLoading } = useQuery({
    queryKey: ['cms-sections'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        Array<{
          id: string;
          slug: string;
          titleAr: string;
          titleEn: string;
          subtitleAr?: string;
        }>
      >('/cms/sections');
      return data;
    },
  });

  const saveProgram = useMutation({
    mutationFn: async () => {
      if (!editingProgram) return;
      if (editingProgram.id) {
        await apiClient.patch(`/cms/programs/${editingProgram.id}`, {
          nameEn: editingProgram.nameEn,
          nameAr: editingProgram.nameAr,
          eyebrowEn: editingProgram.eyebrowEn,
          eyebrowAr: editingProgram.eyebrowAr,
          taglineEn: editingProgram.taglineEn,
          taglineAr: editingProgram.taglineAr,
          shortDescriptionEn: editingProgram.shortDescriptionEn,
          shortDescriptionAr: editingProgram.shortDescriptionAr,
          fullDescriptionEn: editingProgram.fullDescriptionEn,
          fullDescriptionAr: editingProgram.fullDescriptionAr,
          imageUrl: editingProgram.imageUrl,
          priority: Number(editingProgram.priority ?? 0),
          isPublished: editingProgram.isPublished ?? true,
        });
      } else {
        await apiClient.post('/cms/programs', {
          slug: editingProgram.slug,
          discipline: editingProgram.discipline ?? 'MMA',
          priority: Number(editingProgram.priority ?? 1),
          nameEn: editingProgram.nameEn,
          nameAr: editingProgram.nameAr,
          eyebrowEn: editingProgram.eyebrowEn,
          eyebrowAr: editingProgram.eyebrowAr,
          taglineEn: editingProgram.taglineEn,
          taglineAr: editingProgram.taglineAr,
          shortDescriptionEn: editingProgram.shortDescriptionEn,
          shortDescriptionAr: editingProgram.shortDescriptionAr,
          fullDescriptionEn:
            editingProgram.fullDescriptionEn || editingProgram.shortDescriptionEn,
          fullDescriptionAr:
            editingProgram.fullDescriptionAr || editingProgram.shortDescriptionAr,
          imageUrl: editingProgram.imageUrl || '/images/mma.jpg',
        });
      }
    },
    onSuccess: () => {
      setEditingProgram(null);
      qc.invalidateQueries({ queryKey: ['cms-programs'] });
    },
  });

  const addFaq = useMutation({
    mutationFn: async () => {
      await apiClient.post('/cms/faqs', {
        questionAr,
        questionEn: questionEn || questionAr,
        answerAr,
        answerEn: answerEn || answerAr,
      });
    },
    onSuccess: () => {
      setFaqModalOpen(false);
      setQuestionAr('');
      setQuestionEn('');
      setAnswerAr('');
      setAnswerEn('');
      qc.invalidateQueries({ queryKey: ['cms-faqs'] });
    },
  });

  const deleteFaq = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/cms/faqs/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cms-faqs'] }),
  });

  const addSection = useMutation({
    mutationFn: async () => {
      await apiClient.post('/cms/sections', {
        slug: secSlug,
        titleAr: secTitleAr,
        titleEn: secTitleEn || secTitleAr,
        subtitleAr: secSubAr,
        contentJson: { body: secBody },
      });
    },
    onSuccess: () => {
      setSectionModalOpen(false);
      setSecSlug('');
      setSecTitleAr('');
      setSecTitleEn('');
      setSecSubAr('');
      setSecBody('');
      qc.invalidateQueries({ queryKey: ['cms-sections'] });
    },
  });

  return (
    <DashboardShell
      title="إدارة محتوى الموقع (Website CMS)"
      subtitle="تحكم كامل في البرامج، الصور، العناوين والـ Subtitle، الأسئلة الشائعة، والأقسام الديناميكية"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === 'programs' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTab('programs')}
          >
            البرامج
          </Button>
          <Button
            variant={tab === 'faqs' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTab('faqs')}
          >
            الأسئلة الشائعة
          </Button>
          <Button
            variant={tab === 'sections' ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setTab('sections')}
          >
            أقسام ديناميكية
          </Button>
        </div>
      }
    >
      {tab === 'programs' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() =>
                setEditingProgram({
                  slug: '',
                  discipline: 'MMA',
                  priority: programs.length + 1,
                  isPublished: true,
                  imageUrl: '/images/mma.jpg',
                })
              }
            >
              <Plus className="h-4 w-4" />
              <span>إضافة برنامج جديد</span>
            </Button>
          </div>

          {progLoading ? (
            <CardGridSkeleton count={6} cols="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {programs.map((p) => (
                <Card
                  key={p.id}
                  className="group overflow-hidden p-0 flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 w-full bg-zinc-950 overflow-hidden">
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.imageUrl}
                          alt={p.nameAr}
                          className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-700">
                          <ImageIcon className="h-12 w-12" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/35 to-transparent" />
                      <div className="absolute top-3 left-3">
                        <Badge tone={p.isPublished ? 'success' : 'warning'}>
                          {p.isPublished ? 'منشور' : 'مسودة'}
                        </Badge>
                      </div>
                      <div className="absolute bottom-3 right-3 left-3">
                        <p className="text-[11px] font-semibold text-red-400">
                          {p.eyebrowAr}
                        </p>
                        <h3 className="text-lg font-bold text-white">
                          {p.nameAr} / {p.nameEn}
                        </h3>
                      </div>
                    </div>

                    <div className="p-4 space-y-1.5">
                      <p className="text-xs font-medium text-amber-300">
                        {p.taglineAr}
                      </p>
                      <p className="text-xs text-zinc-400 line-clamp-2">
                        {p.shortDescriptionAr}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-zinc-800/80 bg-zinc-950/40 flex justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setEditingProgram(p)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>تعديل العنوان والتفاصيل</span>
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {tab === 'faqs' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setFaqModalOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>إضافة سؤال شائع</span>
            </Button>
          </div>

          <Card className="space-y-3">
            {faqLoading ? (
              <ListSkeleton count={4} />
            ) : faqs.length === 0 ? (
              <p className="text-sm text-zinc-400 text-center py-6">
                لا توجد أسئلة شائعة مضافة بعد.
              </p>
            ) : (
              faqs.map((f) => (
                <div
                  key={f.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
                >
                  <div>
                    <p className="font-semibold text-white">{f.questionAr}</p>
                    <p className="text-xs text-zinc-400 mt-1">{f.answerAr}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => deleteFaq.mutate(f.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))
            )}
          </Card>
        </div>
      ) : null}

      {tab === 'sections' ? (
        <div className="space-y-4">
          <Card className="border-sky-900/50 bg-sky-950/20 text-xs text-sky-200 leading-relaxed">
            <strong>ما هي الأقسام الديناميكية؟</strong> هي مساحات إضافية حرة يمكنك إضافتها للموقع العام بدون تدخل مبرمج — مثل: إعلان معسكر الصيف، بطولات قادمة، عروض خاصة، أو تنويهات للجمهور.
          </Card>
          <div className="flex justify-end">
            <Button onClick={() => setSectionModalOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>إضافة قسم ديناميكي جديد</span>
            </Button>
          </div>

          {secLoading ? (
            <CardGridSkeleton count={4} cols="grid-cols-1 md:grid-cols-2" />
          ) : sections.length === 0 ? (
            <Card>
              <p className="text-sm text-zinc-400 text-center py-6">
                لا توجد أقسام ديناميكية مضافة بعد.
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sections.map((s) => (
                <Card key={s.id} className="space-y-2">
                  <Badge tone="info">{s.slug}</Badge>
                  <h4 className="font-bold text-white">{s.titleAr}</h4>
                  <p className="text-xs text-zinc-400">{s.subtitleAr}</p>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Add / Edit Program Modal */}
      <Modal
        open={Boolean(editingProgram)}
        onClose={() => setEditingProgram(null)}
        title={editingProgram?.id ? 'تعديل البرنامج' : 'إضافة برنامج جديد'}
        subtitle="عدّل العناوين، الـ Subtitle، الوصف، وصورة البرنامج"
        maxWidth="max-w-3xl"
      >
        {editingProgram ? (
          <div className="space-y-4">
            <ImageUploadField
              label="صورة البرنامج"
              value={editingProgram.imageUrl}
              onChange={(url) =>
                setEditingProgram({ ...editingProgram, imageUrl: url })
              }
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {!editingProgram.id ? (
                <>
                  <Field label="Slug (المعرف)">
                    <Input
                      placeholder="مثال: muay-thai"
                      value={editingProgram.slug ?? ''}
                      onChange={(e) =>
                        setEditingProgram({
                          ...editingProgram,
                          slug: e.target.value,
                        })
                      }
                    />
                  </Field>
                  <Field label="التخصص">
                    <Select
                      value={editingProgram.discipline ?? 'MMA'}
                      onChange={(e) =>
                        setEditingProgram({
                          ...editingProgram,
                          discipline: e.target.value as Discipline,
                        })
                      }
                    >
                      {Object.entries(DISCIPLINE_LABELS).map(([k, l]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </>
              ) : null}

              <Field label="اسم البرنامج (عربي)">
                <Input
                  value={editingProgram.nameAr ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      nameAr: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Program Name (English)">
                <Input
                  value={editingProgram.nameEn ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      nameEn: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="العنوان الفرعي / Eyebrow (عربي)">
                <Input
                  value={editingProgram.eyebrowAr ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      eyebrowAr: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Eyebrow (English)">
                <Input
                  value={editingProgram.eyebrowEn ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      eyebrowEn: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="الشعار / Subtitle (عربي)">
                <Input
                  value={editingProgram.taglineAr ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      taglineAr: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Tagline / Subtitle (English)">
                <Input
                  value={editingProgram.taglineEn ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      taglineEn: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="وصف مختصر (عربي)">
                <Textarea
                  value={editingProgram.shortDescriptionAr ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      shortDescriptionAr: e.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Short Description (English)">
                <Textarea
                  value={editingProgram.shortDescriptionEn ?? ''}
                  onChange={(e) =>
                    setEditingProgram({
                      ...editingProgram,
                      shortDescriptionEn: e.target.value,
                    })
                  }
                />
              </Field>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <Button variant="ghost" onClick={() => setEditingProgram(null)}>
                إلغاء
              </Button>
              <Button
                onClick={() => saveProgram.mutate()}
                disabled={saveProgram.isPending}
              >
                <Save className="h-4 w-4" />
                <span>
                  {saveProgram.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                </span>
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add FAQ Modal */}
      <Modal
        open={faqModalOpen}
        onClose={() => setFaqModalOpen(false)}
        title="إضافة سؤال شائع"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="السؤال (عربي)">
            <Input
              value={questionAr}
              onChange={(e) => setQuestionAr(e.target.value)}
            />
          </Field>
          <Field label="Question (English)">
            <Input
              value={questionEn}
              onChange={(e) => setQuestionEn(e.target.value)}
            />
          </Field>
          <Field label="الإجابة (عربي)">
            <Textarea
              value={answerAr}
              onChange={(e) => setAnswerAr(e.target.value)}
            />
          </Field>
          <Field label="Answer (English)">
            <Textarea
              value={answerEn}
              onChange={(e) => setAnswerEn(e.target.value)}
            />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setFaqModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => addFaq.mutate()}
            disabled={!questionAr || !answerAr || addFaq.isPending}
          >
            إضافة السؤال
          </Button>
        </div>
      </Modal>

      {/* Add Dynamic Section Modal */}
      <Modal
        open={sectionModalOpen}
        onClose={() => setSectionModalOpen(false)}
        title="إضافة قسم ديناميكي جديد للموقع"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Slug (المعرف)">
            <Input
              placeholder="مثال: summer-camp"
              value={secSlug}
              onChange={(e) => setSecSlug(e.target.value)}
            />
          </Field>
          <Field label="العنوان (عربي)">
            <Input
              value={secTitleAr}
              onChange={(e) => setSecTitleAr(e.target.value)}
            />
          </Field>
          <Field label="Title (English)">
            <Input
              value={secTitleEn}
              onChange={(e) => setSecTitleEn(e.target.value)}
            />
          </Field>
          <Field label="العنوان الفرعي (عربي)">
            <Input
              value={secSubAr}
              onChange={(e) => setSecSubAr(e.target.value)}
            />
          </Field>
        </div>
        <Field label="محتوى القسم">
          <Textarea
            value={secBody}
            onChange={(e) => setSecBody(e.target.value)}
          />
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button variant="ghost" onClick={() => setSectionModalOpen(false)}>
            إلغاء
          </Button>
          <Button
            onClick={() => addSection.mutate()}
            disabled={!secSlug || !secTitleAr || addSection.isPending}
          >
            إنشاء القسم
          </Button>
        </div>
      </Modal>
    </DashboardShell>
  );
}
