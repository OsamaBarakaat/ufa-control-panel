'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/components/providers';
import { Button, Card, Input } from '@/components/ui';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      router.replace('/');
    } catch {
      setError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090B] p-4">
      <Card className="w-full max-w-md space-y-6 p-6 md:p-8 border-zinc-800 bg-zinc-950/90">
        <div className="text-center space-y-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/ufa-logo.png"
            alt="UFA Academy Logo"
            className="mx-auto h-16 w-16 object-contain drop-shadow-[0_4px_16px_rgba(249,115,22,0.3)]"
          />
          <h1 className="text-2xl font-extrabold text-white">
            UFA <span className="text-orange-500">ACADEMY</span>
          </h1>
          <p className="text-sm text-zinc-400">
            تسجيل الدخول إلى لوحة التحكم وإدارة الأكاديمية
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              البريد الإلكتروني
            </label>
            <Input
              type="email"
              required
              placeholder="admin@ufa.eg"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300">
              كلمة المرور
            </label>
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute inset-y-0 left-0 flex items-center px-3 text-zinc-400 hover:text-orange-400 transition cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {error ? (
            <p className="rounded-lg bg-rose-950/70 border border-rose-800 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" size="lg" disabled={submitting}>
            {submitting ? 'جاري الدخول...' : 'تسجيل الدخول'}
          </Button>
        </form>

        <div className="border-t border-zinc-800 pt-4 text-xs text-zinc-500 space-y-1">
          <p className="font-medium text-zinc-400">حسابات تجريبية (بعد الـ Seed):</p>
          <p>السوبر أدمن: admin@ufa.eg / Ufa@2026</p>
          <p>الاستقبال: reception@ufa.eg / Ufa@2026</p>
          <p>كابتن عجمي: agamy@ufa.eg / Ufa@2026</p>
          <p>الميديا والموقع: media@ufa.eg / Ufa@2026</p>
        </div>
      </Card>
    </div>
  );
}
