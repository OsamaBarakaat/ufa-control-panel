'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Upload } from 'lucide-react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui';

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
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await apiClient.post<{ url: string }>(
        '/uploads',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        },
      );
      onChange(data.url);
    } catch {
      setError('فشل رفع الصورة — تأكد من أن حجم الملف أقل من 10 ميجا');
    } finally {
      setUploading(false);
    }
  };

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
        <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-zinc-900 flex items-center justify-center">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt="Preview"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImagePlus className="h-8 w-8 text-zinc-600" />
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
