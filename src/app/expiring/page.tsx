'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { DashboardShell } from '@/components/dashboard-shell';
import { Badge, Button, Card, ListSkeleton } from '@/components/ui';
import { apiClient } from '@/lib/api-client';
import { buildWhatsAppReminderUrl, formatDateAr } from '@/lib/formatters';

interface ExpiringSub {
  id: string;
  remainingSessions: number;
  expiresAt: string;
  trainee: {
    id: string;
    code: string;
    fullName: string;
    phone: string;
    whatsappPhone?: string;
  };
  coach?: { nameAr: string } | null;
}

export default function ExpiringPage() {
  const { data: items = [], isLoading } = useQuery({
    queryKey: ['expiring-soon'],
    queryFn: async () => {
      const { data } = await apiClient.get<ExpiringSub[]>(
        '/subscriptions/expiring-soon',
      );
      return data;
    },
  });

  return (
    <DashboardShell
      title="اشتراكات قاربت على الانتهاء"
      subtitle="المتدربون المتبقي لهم 3 أيام أو أقل أو حصتان أو أقل — مع تذكير واتساب مجاني بضغطة زر"
    >
      <Card className="space-y-3">
        {isLoading ? (
          <ListSkeleton count={4} />
        ) : items.length === 0 ? (
          <p className="text-sm text-zinc-400 text-center py-6">
            لا توجد اشتراكات قاربت على الانتهاء حالياً.
          </p>
        ) : (
          items.map((sub) => {
            const waUrl = buildWhatsAppReminderUrl({
              phone: sub.trainee.whatsappPhone || sub.trainee.phone,
              traineeName: sub.trainee.fullName,
              remainingSessions: sub.remainingSessions,
              expiresAt: sub.expiresAt,
            });
            return (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white">
                      {sub.trainee.fullName}
                    </span>
                    <Badge tone="warning">
                      متبقي {sub.remainingSessions} حصص
                    </Badge>
                    <Badge tone="danger">
                      ينتهي {formatDateAr(sub.expiresAt)}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-400">
                    {sub.trainee.phone} •{' '}
                    {sub.coach ? `كابتن ${sub.coach.nameAr}` : 'أكاديمية مباشر'}
                  </p>
                </div>

                <a href={waUrl} target="_blank" rel="noopener noreferrer">
                  <Button className="bg-emerald-600 hover:bg-emerald-700 text-white">
                    <MessageCircle className="h-4 w-4" />
                    <span>إرسال تذكير واتساب</span>
                  </Button>
                </a>
              </div>
            );
          })
        )}
      </Card>
    </DashboardShell>
  );
}
