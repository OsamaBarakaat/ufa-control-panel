import type { Metadata } from 'next';
import { Cairo } from 'next/font/google';
import './globals.css';
import { AppProviders } from '@/components/providers';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-cairo',
});

export const metadata: Metadata = {
  title: 'لوحة تحكم أكاديمية UFA | UFA Control Panel',
  description: 'نظام إدارة أكاديمية UFA للفنون القتالية والتحكم في الموقع',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body className="min-h-screen bg-zinc-950 text-zinc-50 antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
