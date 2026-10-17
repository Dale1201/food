import type { Metadata } from 'next';
import { Geist } from 'next/font/google';
import { Nav } from '@/components/Nav';
import { Toaster } from '@/components/Toaster';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Nutri',
  description: 'Nutrition lookup for ingredients, dishes and fast food',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en-AU" className={`${geistSans.variable} antialiased`}>
      <body className="min-h-screen font-sans">
        <header className="border-b border-line">
          <Nav />
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
        <Toaster />
      </body>
    </html>
  );
}
