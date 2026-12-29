import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import { AppearanceSync } from '@/components/AppearanceSync';
import { Nav } from '@/components/Nav';
import { Toaster } from '@/components/Toaster';
import { APPEARANCE_SCRIPT } from '@/lib/appearance';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Nutri',
  description: 'Nutrition lookup for ingredients, dishes and fast food',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-AU" className={`${geistSans.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans">
        <Nav />
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <Toaster />
        <AppearanceSync />
      </body>
    </html>
  );
}
