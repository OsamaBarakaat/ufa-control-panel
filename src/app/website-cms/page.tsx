'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit2,
  Film,
  HelpCircle,
  Image as ImageIcon,
  Plus,
  Save,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import {
  ImageUploadField,
  MultiImageUploadField,
  VideoUploadField,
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
  ListSkeleton,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { useDisciplines } from '@/lib/use-disciplines';
import type { Discipline, Program } from '@/types/domain';

interface SiteSettingRow {
  key: string;
  valueJson: Record<string, unknown>;
}

interface FacilityItem {
  id: string;
  titleEn: string;
  titleAr: string;
  descriptionEn: string;
  descriptionAr: string;
  image: string;
  specsEn: string;
  specsAr: string;
}

const DEFAULT_FACILITIES: FacilityItem[] = [
  {
    id: 'mma-cage',
    titleEn: 'Pro MMA Octagon Cage',
    titleAr: 'قفص الـ MMA الاحترافي',
    descriptionEn: 'Full-spec padded octagon cage for wall wrestling and live MMA rounds.',
    descriptionAr: 'قفص أوكتاجون احترافي مبطن بالكامل لتدريبات مصارعة الحائط وجولات الـ MMA.',
    image: '/images/facility-cage.jpg',
    specsEn: '24 ft Competition Octagon',
    specsAr: 'قفص بطولات 24 قدم',
  },
  {
    id: 'boxing-ring',
    titleEn: 'Championship Boxing Ring',
    titleAr: 'حلبة الملاكمة الاحترافية',
    descriptionEn: 'Elevated competition boxing ring for technical sparring and mitt work.',
    descriptionAr: 'حلبة ملاكمة مرتفعة بأرضية ممتصة للصدمات لتدريبات الميتس والسبارينج.',
    image: '/images/facility-ring.jpg',
    specsEn: '4-Rope Competition Setup',
    specsAr: '4 حبال للمنافسات',
  },
  {
    id: 'sandbags-zone',
    titleEn: 'Heavy Sandbags Zone',
    titleAr: 'منطقة الساند باجز',
    descriptionEn: 'Heavy leather punching bags and banana Muay Thai bags.',
    descriptionAr: 'صف متكامل من أكياس الملاكمة الجلدية الثقيلة وأكياس المواي تاي.',
    image: '/images/facility-sandbags.jpg',
    specsEn: 'Heavy & Thai Bags',
    specsAr: 'أكياس ثقيلة ومواي تاي',
  },
  {
    id: 'mat-floor',
    titleEn: 'Shock-Absorbing Mat Floor',
    titleAr: 'أرضية البساط والفلور',
    descriptionEn: 'High-density tatami and wrestling mats sanitized daily.',
    descriptionAr: 'أرضية تاتامي وبساط عالي الكثافة معقمة يومياً.',
    image: '/images/facility-floor.jpg',
    specsEn: '40mm Tatami Mats',
    specsAr: 'تاتامي 40 مم',
  },
];

export default function WebsiteCmsPage() {
  const qc = useQueryClient();
  const { disciplines } = useDisciplines(true);
  const [tab, setTab] = useState<'programs' | 'media' | 'marquee' | 'faqs' | 'settings'>('programs');
  const [editingProgram, setEditingProgram] = useState<Partial<Program> | null>(null);
  const [faqModalOpen, setFaqModalOpen] = useState(false);

  // Confirm delete states
  const [deleteProgramTarget, setDeleteProgramTarget] = useState<Program | null>(null);
  const [deleteFaqTarget, setDeleteFaqTarget] = useState<{ id: string; questionAr: string } | null>(null);

  // FAQ form
  const [questionAr, setQuestionAr] = useState('');
  const [questionEn, setQuestionEn] = useState('');
  const [answerAr, setAnswerAr] = useState('');
  const [answerEn, setAnswerEn] = useState('');

  // Hero & Founder Media state
  const [heroVideoUrl, setHeroVideoUrl] = useState('/videos/intro1.mp4');
  const [heroPosterUrl, setHeroPosterUrl] = useState('/images/ufa.jpg');
  const [agamyPhotoUrl, setAgamyPhotoUrl] = useState('/images/coach-agamy-a.jpg');
  const [agamyVideoUrl, setAgamyVideoUrl] = useState('/videos/intro1.mp4');
  const [facilities, setFacilities] = useState<FacilityItem[]>(DEFAULT_FACILITIES);

  // Marquee state (Top Orange Strip + Bottom Dark Strip)
  const [marqueeTopEnabled, setMarqueeTopEnabled] = useState(true);
  const [marqueeTopItemsEn, setMarqueeTopItemsEn] = useState(
    'UNLEASH YOUR WARRIOR\nKIDS MARTIAL ARTS\nMMA\nKICKBOXING\nBOXING\nJIU-JITSU\nWRESTLING\nLADIES ONLY\n6 OF OCTOBER CITY CLUB - GATE 7',
  );
  const [marqueeTopItemsAr, setMarqueeTopItemsAr] = useState(
    'أطلق العنان للمقاتل بداخلك\nفنون قتالية للأطفال\nفنون القتال المختلطة MMA\nكيك بوكسينج\nملاكمة\nجوجيتسو\nمصارعة\nحصص خاصة للسيدات\nنادي مدينة 6 أكتوبر - بوابة 7',
  );
  const [marqueeBottomEnabled, setMarqueeBottomEnabled] = useState(true);
  const [marqueeBottomItemsEn, setMarqueeBottomItemsEn] = useState(
    'UNLEASH YOUR WARRIOR\nPRO & AMATEUR FIGHTERS\nREAL MARTIAL ARTS\n6 OF OCTOBER CITY CLUB - GATE 7\n1-ON-1 PRIVATE COACHING',
  );
  const [marqueeBottomItemsAr, setMarqueeBottomItemsAr] = useState(
    'أطلق العنان للمقاتل بداخلك\nمقاتلون محترفون وهواة\nفنون قتالية حقيقية\nنادي مدينة 6 أكتوبر - بوابة 7\nتدريب خاص فردي 1-ON-1',
  );

  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);

  // Academy Info & Legal state
  const [mobiles, setMobiles] = useState<string[]>(['01032858805']);
  const [email, setEmail] = useState('info@ufa-academy.eg');
  const [locationEn, setLocationEn] = useState('6 of October City Club - Gate 7');
  const [locationAr, setLocationAr] = useState('نادي مدينة 6 أكتوبر - بوابة 7');
  const [googleMapsUrl, setGoogleMapsUrl] = useState('https://maps.app.goo.gl/1oeTfcbZSSqe42sL9');
  const [hoursEn, setHoursEn] = useState('Sat – Thu: 10:00 AM – 10:30 PM | Fri: 2:00 PM – 9:00 PM');
  const [hoursAr, setHoursAr] = useState('السبت – الخميس: 10:00 ص – 10:30 م | الجمعة: 2:00 م – 9:00 م');
  const [holidaysEn, setHolidaysEn] = useState('Official national holidays announced on Instagram');
  const [holidaysAr, setHolidaysAr] = useState('يتم الإعلان عن الإجازات الرسمية عبر إنستجرام');
  const [instagramUrl, setInstagramUrl] = useState('https://www.instagram.com/ufaegy');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [privacyAr, setPrivacyAr] = useState('تحترم أكاديمية UFA خصوصية جميع المتدربين وأولياء الأمور ولا تشارك البيانات الشخصية مع أي طرف ثالث.');
  const [privacyEn, setPrivacyEn] = useState('UFA Academy respects the privacy of all athletes and parents and never shares personal data with third parties.');
  const [termsAr, setTermsAr] = useState('تخضع جميع الاشتراكات والحصص التدريبية للوائح السلامة والانضباط داخل أكاديمية UFA.');
  const [termsEn, setTermsEn] = useState('All memberships and training sessions are subject to UFA Academy safety and code-of-conduct policies.');

  const [savedNotice, setSavedNotice] = useState('');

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
          answerEn: string;
        }>
      >('/cms/faqs');
      return data;
    },
  });

  useQuery({
    queryKey: ['cms-site-data'],
    queryFn: async () => {
      const { data } = await apiClient.get<{ settings: SiteSettingRow[] }>('/cms/site-data');
      const byKey = new Map((data.settings ?? []).map((s) => [s.key, s.valueJson]));

      const info = byKey.get('academy_info') as Record<string, string> | undefined;
      if (info) {
        const infoMobiles = Array.isArray(info.mobiles)
          ? (info.mobiles as string[]).filter((m) => typeof m === 'string' && m.trim())
          : [];
        if (infoMobiles.length > 0) {
          setMobiles(infoMobiles.slice(0, 5));
        } else if (info.mobile) {
          setMobiles([String(info.mobile)]);
        }
        if (info.email) setEmail(info.email);
        if (info.location) setLocationEn(info.location);
        if (info.locationAr) setLocationAr(info.locationAr);
        if (info.googleMapsUrl) setGoogleMapsUrl(info.googleMapsUrl);
        if (info.hours) setHoursEn(info.hours);
        if (info.hoursAr) setHoursAr(info.hoursAr);
        if (info.holidaysEn) setHolidaysEn(info.holidaysEn);
        if (info.holidaysAr) setHolidaysAr(info.holidaysAr);
        if (info.instagramUrl) setInstagramUrl(info.instagramUrl);
        if (info.facebookUrl) setFacebookUrl(info.facebookUrl);
        if (info.tiktokUrl) setTiktokUrl(info.tiktokUrl);
        if (info.youtubeUrl) setYoutubeUrl(info.youtubeUrl);
      }

      const hero = byKey.get('hero_media') as Record<string, string> | undefined;
      if (hero) {
        if (hero.heroVideoUrl) setHeroVideoUrl(hero.heroVideoUrl);
        if (hero.heroPosterUrl) setHeroPosterUrl(hero.heroPosterUrl);
        if (hero.agamyPhotoUrl) setAgamyPhotoUrl(hero.agamyPhotoUrl);
        if (hero.agamyVideoUrl) setAgamyVideoUrl(hero.agamyVideoUrl);
      }

      const fac = byKey.get('facilities_media') as { items?: FacilityItem[] } | undefined;
      if (fac?.items?.length) {
        setFacilities(fac.items);
      }

      const mq = byKey.get('marquee_config') as
        | {
            enabled?: boolean;
            itemsEn?: string[];
            itemsAr?: string[];
            top?: { enabled?: boolean; itemsEn?: string[]; itemsAr?: string[] };
            bottom?: { enabled?: boolean; itemsEn?: string[]; itemsAr?: string[] };
          }
        | undefined;
      if (mq) {
        const topCfg = mq.top ?? mq;
        if (typeof topCfg.enabled === 'boolean') setMarqueeTopEnabled(topCfg.enabled);
        if (topCfg.itemsEn?.length) setMarqueeTopItemsEn(topCfg.itemsEn.join('\n'));
        if (topCfg.itemsAr?.length) setMarqueeTopItemsAr(topCfg.itemsAr.join('\n'));
        if (mq.bottom) {
          if (typeof mq.bottom.enabled === 'boolean') setMarqueeBottomEnabled(mq.bottom.enabled);
          if (mq.bottom.itemsEn?.length) setMarqueeBottomItemsEn(mq.bottom.itemsEn.join('\n'));
          if (mq.bottom.itemsAr?.length) setMarqueeBottomItemsAr(mq.bottom.itemsAr.join('\n'));
        }
      }

      const legal = byKey.get('legal_pages') as Record<string, string> | undefined;
      if (legal) {
        if (legal.privacyAr) setPrivacyAr(legal.privacyAr);
        if (legal.privacyEn) setPrivacyEn(legal.privacyEn);
        if (legal.termsAr) setTermsAr(legal.termsAr);
        if (legal.termsEn) setTermsEn(legal.termsEn);
      }

      return data;
    },
  });

  const notifySaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const saveSettingMutation = useMutation({
    mutationFn: async ({
      key,
      valueJson,
    }: {
      key: string;
      valueJson: Record<string, unknown>;
    }) => {
      await apiClient.put(`/cms/settings/${key}`, { valueJson });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cms-site-data'] });
      notifySaved('تم حفظ التغييرات بنجاح');
    },
  });

  const saveProgram = useMutation({
    mutationFn: async () => {
      if (!editingProgram) return;
      const payload = {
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
        videoUrl: editingProgram.videoUrl,
        galleryJson: editingProgram.galleryJson,
        priority: Number(editingProgram.priority ?? 1),
        isPublished: editingProgram.isPublished ?? true,
      };
      if (editingProgram.id) {
        await apiClient.patch(`/cms/programs/${editingProgram.id}`, payload);
      } else {
        await apiClient.post('/cms/programs', {
          ...payload,
          slug: editingProgram.slug,
          discipline: editingProgram.discipline ?? 'MMA',
        });
      }
    },
    onSuccess: () => {
      setEditingProgram(null);
      qc.invalidateQueries({ queryKey: ['cms-programs'] });
    },
  });

  const deleteProgram = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/cms/programs/${id}`);
    },
    onSuccess: () => {
      setDeleteProgramTarget(null);
      qc.invalidateQueries({ queryKey: ['cms-programs'] });
    },
  });

  const saveFaq = useMutation({
    mutationFn: async () => {
      const payload = {
        questionAr,
        questionEn: questionEn || questionAr,
        answerAr,
        answerEn: answerEn || answerAr,
      };
      if (editingFaqId) {
        await apiClient.patch(`/cms/faqs/${editingFaqId}`, payload);
      } else {
        await apiClient.post('/cms/faqs', {
          ...payload,
          sortOrder: faqs.length + 1,
        });
      }
    },
    onSuccess: () => {
      setFaqModalOpen(false);
      setEditingFaqId(null);
      setQuestionAr('');
      setQuestionEn('');
      setAnswerAr('');
      setAnswerEn('');
      qc.invalidateQueries({ queryKey: ['cms-faqs'] });
      notifySaved('تم حفظ السؤال بنجاح');
    },
  });

  const deleteFaq = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/cms/faqs/${id}`);
    },
    onSuccess: () => {
      setDeleteFaqTarget(null);
      qc.invalidateQueries({ queryKey: ['cms-faqs'] });
    },
  });

  return (
    <DashboardShell
      title="إدارة محتوى الموقع والميديا (Website CMS)"
      subtitle="التحكم الكامل في البرامج، الفيديوهات، صور الأكاديمية، الشريط المتحرك، الأسئلة الشائعة، وإعدادات التواصل والسياسات"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant={tab === 'programs' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('programs')}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>البرامج والميديا</span>
          </Button>
          <Button
            variant={tab === 'media' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('media')}
          >
            <Film className="h-3.5 w-3.5" />
            <span>الهيرو والأكاديمية والمؤسس</span>
          </Button>
          <Button
            variant={tab === 'marquee' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('marquee')}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>الشريط المتحرك</span>
          </Button>
          <Button
            variant={tab === 'faqs' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('faqs')}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>الأسئلة الشائعة</span>
          </Button>
          <Button
            variant={tab === 'settings' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setTab('settings')}
          >
            <Settings className="h-3.5 w-3.5" />
            <span>الإعدادات والسياسات</span>
          </Button>
        </div>
      }
    >
      {savedNotice ? (
        <div className="rounded-xl border border-emerald-700 bg-emerald-950/50 px-4 py-2.5 text-sm text-emerald-200">
          {savedNotice}
        </div>
      ) : null}

      {/* TAB 1: PROGRAMS + MEDIA */}
      {tab === 'programs' ? (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              onClick={() =>
                setEditingProgram({
                  discipline: 'MMA',
                  priority: programs.length + 1,
                  isPublished: true,
                })
              }
            >
              <Plus className="h-4 w-4" />
              <span>إضافة برنامج جديد</span>
            </Button>
          </div>
          {progLoading ? (
            <CardGridSkeleton count={6} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {programs.map((p) => (
                <Card key={p.id} className="overflow-hidden p-0 flex flex-col justify-between">
                  <div>
                    <div className="relative h-44 w-full bg-zinc-950">
                      {p.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={resolveMediaPreviewUrl(p.imageUrl)}
                          alt={p.nameAr}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-transparent" />
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        <Badge tone={p.isPublished ? 'success' : 'warning'}>
                          {p.isPublished ? 'منشور' : 'مسودة'}
                        </Badge>
                      </div>
                      <div className="absolute bottom-3 right-3 left-3">
                        <p className="text-base font-bold text-white">{p.nameAr}</p>
                        <p className="text-xs text-zinc-300">{p.nameEn}</p>
                      </div>
                    </div>
                    <div className="p-4">
                      <p className="text-xs text-zinc-400 line-clamp-2">
                        {p.shortDescriptionAr}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 px-4 py-3 border-t border-zinc-800/80 bg-zinc-950/40">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingProgram(p)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>تعديل الميديا والبيانات</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setDeleteProgramTarget(p)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* TAB 2: HERO, FOUNDER & FACILITIES MEDIA */}
      {tab === 'media' ? (
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-white">ميديا الهيرو وكابتن عجمي</h2>
              <Button
                onClick={() =>
                  saveSettingMutation.mutate({
                    key: 'hero_media',
                    valueJson: {
                      heroVideoUrl,
                      heroPosterUrl,
                      agamyPhotoUrl,
                      agamyVideoUrl,
                    },
                  })
                }
                disabled={saveSettingMutation.isPending}
              >
                <Save className="h-4 w-4" />
                <span>حفظ ميديا الهيرو والمؤسس</span>
              </Button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <VideoUploadField
                label="فيديو الهيرو الرئيسي"
                value={heroVideoUrl}
                onChange={setHeroVideoUrl}
              />
              <ImageUploadField
                label="صورة غلاف الهيرو (Poster)"
                value={heroPosterUrl}
                onChange={setHeroPosterUrl}
              />
              <VideoUploadField
                label="فيديو كابتن عجمي التدريبي"
                value={agamyVideoUrl}
                onChange={setAgamyVideoUrl}
              />
              <ImageUploadField
                label="صورة كابتن عجمي الرئيسية"
                value={agamyPhotoUrl}
                onChange={setAgamyPhotoUrl}
              />
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-white">صور وتفاصيل مرافق الأكاديمية (The Academy Arena)</h2>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setFacilities((prev) => [
                      ...prev,
                      {
                        id: `arena-${Date.now()}`,
                        titleEn: 'New Arena Facility',
                        titleAr: 'مرفق جديد',
                        descriptionEn: '',
                        descriptionAr: '',
                        image: '/images/facility-cage.jpg',
                        specsEn: '',
                        specsAr: '',
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة مرفق</span>
                </Button>
                <Button
                  onClick={() =>
                    saveSettingMutation.mutate({
                      key: 'facilities_media',
                      valueJson: { items: facilities },
                    })
                  }
                  disabled={saveSettingMutation.isPending}
                >
                  <Save className="h-4 w-4" />
                  <span>حفظ صور الأكاديمية</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {facilities.map((fac, idx) => (
                <div
                  key={fac.id}
                  className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-orange-400 text-sm">
                      {fac.titleAr || 'مرفق جديد'}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge>{fac.id}</Badge>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          setFacilities((prev) => prev.filter((_, i) => i !== idx))
                        }
                        title="حذف المرفق"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <ImageUploadField
                    value={fac.image}
                    onChange={(url) =>
                      setFacilities((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, image: url } : item)),
                      )
                    }
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="العنوان (عربي)">
                      <Input
                        value={fac.titleAr}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, titleAr: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Title (EN)">
                      <Input
                        dir="ltr"
                        value={fac.titleEn}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, titleEn: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="المواصفات (عربي)">
                      <Input
                        value={fac.specsAr}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, specsAr: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Specs (EN)">
                      <Input
                        dir="ltr"
                        value={fac.specsEn}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, specsEn: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <Field label="الوصف (عربي)">
                      <Textarea
                        rows={2}
                        value={fac.descriptionAr}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, descriptionAr: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                    <Field label="Description (EN)">
                      <Textarea
                        dir="ltr"
                        rows={2}
                        value={fac.descriptionEn}
                        onChange={(e) =>
                          setFacilities((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, descriptionEn: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 3: MARQUEE STRIP CONTROL (BOTH TOP & BOTTOM STRIPS) */}
      {tab === 'marquee' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-white">التحكم الكامل في الشريطين المتحركين (Marquee)</h2>
              <p className="text-xs text-zinc-400">
                يمكنك إظهار أو إخفاء كل شريط بشكل مستقل وتعديل الكلمات التي تظهر فيه بالعربي والإنجليزي
              </p>
            </div>
            <Button
              onClick={() =>
                saveSettingMutation.mutate({
                  key: 'marquee_config',
                  valueJson: {
                    top: {
                      enabled: marqueeTopEnabled,
                      itemsEn: marqueeTopItemsEn.split('\n').map((s) => s.trim()).filter(Boolean),
                      itemsAr: marqueeTopItemsAr.split('\n').map((s) => s.trim()).filter(Boolean),
                    },
                    bottom: {
                      enabled: marqueeBottomEnabled,
                      itemsEn: marqueeBottomItemsEn.split('\n').map((s) => s.trim()).filter(Boolean),
                      itemsAr: marqueeBottomItemsAr.split('\n').map((s) => s.trim()).filter(Boolean),
                    },
                  },
                })
              }
              disabled={saveSettingMutation.isPending}
            >
              <Save className="h-4 w-4" />
              <span>حفظ إعدادات الشريطين</span>
            </Button>
          </div>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-orange-400">1. الشريط الأول (البرتقالي — أسفل الهيرو مباشرة)</h3>
              <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marqueeTopEnabled}
                  onChange={(e) => setMarqueeTopEnabled(e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
                <span className="text-xs font-semibold text-white">
                  إظهار الشريط الأول على الموقع
                </span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="الكلمات بالعربية (جملة في كل سطر)">
                <Textarea
                  rows={6}
                  value={marqueeTopItemsAr}
                  onChange={(e) => setMarqueeTopItemsAr(e.target.value)}
                />
              </Field>
              <Field label="English Items (one per line)">
                <Textarea
                  dir="ltr"
                  rows={6}
                  value={marqueeTopItemsEn}
                  onChange={(e) => setMarqueeTopItemsEn(e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-white">2. الشريط الثاني (الداكن — أسفل البرامج التدريبية)</h3>
              <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={marqueeBottomEnabled}
                  onChange={(e) => setMarqueeBottomEnabled(e.target.checked)}
                  className="h-4 w-4 accent-orange-500"
                />
                <span className="text-xs font-semibold text-white">
                  إظهار الشريط الثاني على الموقع
                </span>
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="الكلمات بالعربية (جملة في كل سطر)">
                <Textarea
                  rows={6}
                  value={marqueeBottomItemsAr}
                  onChange={(e) => setMarqueeBottomItemsAr(e.target.value)}
                />
              </Field>
              <Field label="English Items (one per line)">
                <Textarea
                  dir="ltr"
                  rows={6}
                  value={marqueeBottomItemsEn}
                  onChange={(e) => setMarqueeBottomItemsEn(e.target.value)}
                />
              </Field>
            </div>
          </Card>
        </div>
      ) : null}

      {/* TAB 4: FAQS */}
      {tab === 'faqs' ? (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-white">الأسئلة الشائعة (FAQ)</h2>
            <Button
              size="sm"
              onClick={() => {
                setEditingFaqId(null);
                setQuestionAr('');
                setQuestionEn('');
                setAnswerAr('');
                setAnswerEn('');
                setFaqModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>إضافة سؤال</span>
            </Button>
          </div>
          {faqLoading ? (
            <ListSkeleton count={4} />
          ) : (
            <div className="space-y-2">
              {faqs.map((f) => (
                <div
                  key={f.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
                >
                  <div>
                    <p className="font-semibold text-white">{f.questionAr}</p>
                    <p className="text-xs text-zinc-400 mt-1">{f.answerAr}</p>
                    <p dir="ltr" className="text-[11px] text-zinc-500 mt-1 text-right">
                      {f.questionEn}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingFaqId(f.id);
                        setQuestionAr(f.questionAr);
                        setQuestionEn(f.questionEn);
                        setAnswerAr(f.answerAr);
                        setAnswerEn(f.answerEn);
                        setFaqModalOpen(true);
                      }}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setDeleteFaqTarget(f)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {/* TAB 5: SITE SETTINGS, SOCIAL, HOURS, HOLIDAYS & LEGAL */}
      {tab === 'settings' ? (
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-white">بيانات التواصل ومواعيد التدريب والإجازات والسوشيال</h2>
              <Button
                onClick={() => {
                  const cleanMobiles = mobiles
                    .map((m) => m.trim())
                    .filter(Boolean)
                    .slice(0, 5);
                  saveSettingMutation.mutate({
                    key: 'academy_info',
                    valueJson: {
                      mobile: cleanMobiles[0] || '',
                      mobiles: cleanMobiles,
                      email,
                      location: locationEn,
                      locationAr,
                      googleMapsUrl,
                      hours: hoursEn,
                      hoursAr,
                      holidaysEn,
                      holidaysAr,
                      instagramUrl,
                      facebookUrl,
                      tiktokUrl,
                      youtubeUrl,
                    },
                  });
                }}
                disabled={saveSettingMutation.isPending}
              >
                <Save className="h-4 w-4" />
                <span>حفظ بيانات الأكاديمية</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-zinc-300">
                    أرقام التليفون ({mobiles.length}/5 بحد أقصى)
                  </label>
                  {mobiles.length < 5 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setMobiles([...mobiles, ''])}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>إضافة رقم موبايل</span>
                    </Button>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {mobiles.map((num, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input
                        dir="ltr"
                        placeholder={`رقم ${idx + 1} (مثال: 010...)`}
                        value={num}
                        onChange={(e) => {
                          const next = [...mobiles];
                          next[idx] = e.target.value.replace(/[^0-9+\s-]/g, '');
                          setMobiles(next);
                        }}
                      />
                      {mobiles.length > 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-rose-400 hover:text-rose-300 hover:bg-rose-950/50 shrink-0"
                          onClick={() =>
                            setMobiles(mobiles.filter((_, i) => i !== idx))
                          }
                          title="حذف الرقم"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
              <Field label="البريد الإلكتروني الرسمي">
                <Input dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="العنوان (عربي)">
                <Input value={locationAr} onChange={(e) => setLocationAr(e.target.value)} />
              </Field>
              <Field label="Location (EN)">
                <Input dir="ltr" value={locationEn} onChange={(e) => setLocationEn(e.target.value)} />
              </Field>
              <div className="md:col-span-2">
                <Field label="رابط خرائط جوجل (Google Maps URL)">
                  <Input
                    dir="ltr"
                    value={googleMapsUrl}
                    onChange={(e) => setGoogleMapsUrl(e.target.value)}
                    placeholder="https://maps.app.goo.gl/1oeTfcbZSSqe42sL9"
                  />
                </Field>
              </div>
              <Field label="مواعيد التدريب (عربي)">
                <Input value={hoursAr} onChange={(e) => setHoursAr(e.target.value)} />
              </Field>
              <Field label="Opening Hours (EN)">
                <Input dir="ltr" value={hoursEn} onChange={(e) => setHoursEn(e.target.value)} />
              </Field>
              <Field label="أيام الإجازة (عربي)">
                <Input value={holidaysAr} onChange={(e) => setHolidaysAr(e.target.value)} />
              </Field>
              <Field label="Holidays / Off-days (EN)">
                <Input dir="ltr" value={holidaysEn} onChange={(e) => setHolidaysEn(e.target.value)} />
              </Field>
              <Field label="رابط Instagram">
                <Input dir="ltr" value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} />
              </Field>
              <Field label="رابط Facebook">
                <Input dir="ltr" value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} />
              </Field>
              <Field label="رابط TikTok">
                <Input dir="ltr" value={tiktokUrl} onChange={(e) => setTiktokUrl(e.target.value)} />
              </Field>
              <Field label="رابط YouTube">
                <Input dir="ltr" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold text-white">إعدادات الخصوصية والشروط والأحكام</h2>
              <Button
                onClick={() =>
                  saveSettingMutation.mutate({
                    key: 'legal_pages',
                    valueJson: { privacyAr, privacyEn, termsAr, termsEn },
                  })
                }
                disabled={saveSettingMutation.isPending}
              >
                <Save className="h-4 w-4" />
                <span>حفظ السياسات والشروط</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="سياسة الخصوصية (عربي)">
                <Textarea rows={4} value={privacyAr} onChange={(e) => setPrivacyAr(e.target.value)} />
              </Field>
              <Field label="Privacy Policy (EN)">
                <Textarea dir="ltr" rows={4} value={privacyEn} onChange={(e) => setPrivacyEn(e.target.value)} />
              </Field>
              <Field label="الشروط والأحكام (عربي)">
                <Textarea rows={4} value={termsAr} onChange={(e) => setTermsAr(e.target.value)} />
              </Field>
              <Field label="Terms & Conditions (EN)">
                <Textarea dir="ltr" rows={4} value={termsEn} onChange={(e) => setTermsEn(e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Edit/Create Program Modal with Image, Video & Gallery */}
      <Modal
        open={Boolean(editingProgram)}
        onClose={() => setEditingProgram(null)}
        title={
          editingProgram?.id
            ? `تعديل برنامج ${editingProgram.nameAr}`
            : 'إضافة برنامج جديد'
        }
        maxWidth="max-w-3xl"
      >
        {editingProgram ? (
          <div className="space-y-4">
            <ImageUploadField
              value={editingProgram.imageUrl}
              onChange={(url) =>
                setEditingProgram({ ...editingProgram, imageUrl: url })
              }
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {!editingProgram.id ? (
                <>
                  <Field label="Slug">
                    <Input
                      value={editingProgram.slug ?? ''}
                      onChange={(e) =>
                        setEditingProgram({ ...editingProgram, slug: e.target.value })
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
                      {disciplines
                        .filter(
                          (d) =>
                            d.isActive ||
                            d.key === (editingProgram.discipline ?? 'MMA'),
                        )
                        .map((d) => (
                          <option key={d.key} value={d.key}>
                            {d.nameAr}
                          </option>
                        ))}
                    </Select>
                  </Field>
                </>
              ) : null}
              <Field label="الاسم (عربي)">
                <Input
                  value={editingProgram.nameAr ?? ''}
                  onChange={(e) =>
                    setEditingProgram({ ...editingProgram, nameAr: e.target.value })
                  }
                />
              </Field>
              <Field label="Name (EN)">
                <Input
                  value={editingProgram.nameEn ?? ''}
                  onChange={(e) =>
                    setEditingProgram({ ...editingProgram, nameEn: e.target.value })
                  }
                />
              </Field>
              <Field label="الشعار (عربي)">
                <Input
                  value={editingProgram.taglineAr ?? ''}
                  onChange={(e) =>
                    setEditingProgram({ ...editingProgram, taglineAr: e.target.value })
                  }
                />
              </Field>
              <Field label="Tagline (EN)">
                <Input
                  value={editingProgram.taglineEn ?? ''}
                  onChange={(e) =>
                    setEditingProgram({ ...editingProgram, taglineEn: e.target.value })
                  }
                />
              </Field>
              <div className="md:col-span-2">
                <MultiImageUploadField
                  label="معرض صور البرنامج"
                  values={editingProgram.galleryJson ?? []}
                  onChange={(urls) =>
                    setEditingProgram({ ...editingProgram, galleryJson: urls })
                  }
                />
              </div>
              <Field label="الوصف (عربي)" className="md:col-span-2">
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
              <Field label="Description (EN)" className="md:col-span-2">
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
                <span>{saveProgram.isPending ? 'جاري الحفظ...' : 'حفظ'}</span>
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Add/Edit FAQ Modal */}
      <Modal
        open={faqModalOpen}
        onClose={() => {
          setFaqModalOpen(false);
          setEditingFaqId(null);
        }}
        title={editingFaqId ? 'تعديل السؤال الشائع' : 'إضافة سؤال شائع جديد'}
      >
        <div className="space-y-3">
          <Field label="السؤال (عربي)">
            <Input value={questionAr} onChange={(e) => setQuestionAr(e.target.value)} />
          </Field>
          <Field label="Question (EN)">
            <Input dir="ltr" value={questionEn} onChange={(e) => setQuestionEn(e.target.value)} />
          </Field>
          <Field label="الإجابة (عربي)">
            <Textarea value={answerAr} onChange={(e) => setAnswerAr(e.target.value)} />
          </Field>
          <Field label="Answer (EN)">
            <Textarea dir="ltr" value={answerEn} onChange={(e) => setAnswerEn(e.target.value)} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
          <Button
            variant="ghost"
            onClick={() => {
              setFaqModalOpen(false);
              setEditingFaqId(null);
            }}
          >
            إلغاء
          </Button>
          <Button
            onClick={() => saveFaq.mutate()}
            disabled={!questionAr || !answerAr || saveFaq.isPending}
          >
            {saveFaq.isPending
              ? 'جاري الحفظ...'
              : editingFaqId
                ? 'حفظ التعديل'
                : 'إضافة السؤال'}
          </Button>
        </div>
      </Modal>

      {/* Confirm Delete Modals */}
      <ConfirmModal
        open={Boolean(deleteProgramTarget)}
        onClose={() => setDeleteProgramTarget(null)}
        onConfirm={() =>
          deleteProgramTarget && deleteProgram.mutate(deleteProgramTarget.id)
        }
        loading={deleteProgram.isPending}
        title="تأكيد حذف البرنامج"
        message={`هل أنت متأكد من حذف برنامج "${deleteProgramTarget?.nameAr}" نهائياً من الموقع؟`}
      />

      <ConfirmModal
        open={Boolean(deleteFaqTarget)}
        onClose={() => setDeleteFaqTarget(null)}
        onConfirm={() => deleteFaqTarget && deleteFaq.mutate(deleteFaqTarget.id)}
        loading={deleteFaq.isPending}
        title="تأكيد حذف السؤال"
        message={`هل أنت متأكد من حذف السؤال "${deleteFaqTarget?.questionAr}" نهائياً؟`}
      />
    </DashboardShell>
  );
}
