'use client';

import React, { useRef, useState } from 'react';
import { Film, ImagePlus, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui';

const WEBSITE_ORIGIN = 'https://ufa-website-liard.vercel.app';

export function resolveMediaPreviewUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('/uploads/')) {
    const apiBase = (
      apiClient.defaults.baseURL || 'https://ufa-backend.vercel.app/api'
    ).replace(/\/+$/, '');
    return `${apiBase}${url}`;
  }
  if (url.startsWith('/images/') || url.startsWith('/videos/')) {
    return `${WEBSITE_ORIGIN}${url}`;
  }
  return url;
}

async function uploadMediaFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await apiClient.post<{ url: string }>('/uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url;
}

export function ImageUploadField({
  label = 'صورة',
  value,
  onChange,
}: {
  label?: string;
  value?: string | null;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File) => {
    setError('');
    setUploading(true);
    try {
      const url = await uploadMediaFile(file);
      onChange(url);
    } catch {
      setError('فشل رفع الصورة — تأكد من أن حجم الملف مناسب');
    } finally {
      setUploading(false);
    }
  };

  const previewUrl = resolveMediaPreviewUrl(value);

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-zinc-300">{label}</label>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 p-3">
        <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Preview" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-7 w-7 text-zinc-600" />
          )}
        </div>

        <div className="flex-1 space-y-2 text-center sm:text-right">
          <p className="text-xs text-zinc-400">
            اختر صورة من جهازك ليتم رفعها مباشرة (PNG, JPG, WEBP)
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري الرفع...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>{value ? 'تغيير الصورة' : 'رفع صورة'}</span>
              </>
            )}
          </Button>
          {error ? <p className="text-xs text-rose-400">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

export function VideoUploadField({
  label = 'فيديو',
  value,
  onChange,
}: {
  label?: string;
  value?: string | null;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (file: File) => {
    setError('');
    setUploading(true);
    try {
      const url = await uploadMediaFile(file);
      onChange(url);
    } catch {
      setError('فشل رفع الفيديو — تأكد من صيغة الفيديو وحجمه');
    } finally {
      setUploading(false);
    }
  };

  const previewUrl = resolveMediaPreviewUrl(value);

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-zinc-300">{label}</label>
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      <div className="flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-dashed border-zinc-700 bg-zinc-950/70 p-3">
        <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center">
          {previewUrl ? (
            <video
              key={previewUrl}
              src={previewUrl}
              muted
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <Film className="h-7 w-7 text-zinc-600" />
          )}
        </div>

        <div className="flex-1 space-y-2 text-center sm:text-right">
          <p className="text-xs text-zinc-400">
            اختر ملف فيديو من جهازك ليتم رفعه مباشرة للسيرفر (MP4, MOV, WEBM)
          </p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>جاري رفع الفيديو...</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" />
                <span>{value ? 'تغيير الفيديو' : 'رفع فيديو'}</span>
              </>
            )}
          </Button>
          {error ? <p className="text-xs text-rose-400">{error}</p> : null}
        </div>
      </div>
    </div>
  );
}

export function MultiImageUploadField({
  label = 'معرض الصور',
  values = [],
  onChange,
}: {
  label?: string;
  values?: string[];
  onChange: (urls: string[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (files: FileList) => {
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadMediaFile(file);
        uploaded.push(url);
      }
      onChange([...values, ...uploaded]);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-zinc-300">{label}</label>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>جاري الرفع...</span>
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              <span>إضافة صور من الجهاز</span>
            </>
          )}
        </Button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
        }}
      />

      {values.length > 0 ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
          {values.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative aspect-[4/3] overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 group"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveMediaPreviewUrl(url)}
                alt=""
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                className="absolute top-1 left-1 rounded-md bg-black/80 p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                title="حذف الصورة"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/40 p-4 text-center text-xs text-zinc-500">
          لم يتم رفع صور إضافية بعد. اضغط &quot;إضافة صور من الجهاز&quot; للرفع.
        </div>
      )}
    </div>
  );
}
