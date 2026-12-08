import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Playfair_Display, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-playfair',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: 'Sertibogo — Portal Sertifikat SD Bopkri Gondolayu',
  description:
    'Portal otomatisasi pembuatan, pratinjau A4 landscape, pengunduhan PDF, dan pengiriman email sertifikat resmi SD Bopkri Gondolayu.',
  openGraph: {
    title: 'Sertibogo — Portal Sertifikat SD Bopkri Gondolayu',
    description:
      'Portal otomatisasi pembuatan, pratinjau A4 landscape, pengunduhan PDF, dan pengiriman email sertifikat resmi SD Bopkri Gondolayu.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sertibogo — Portal Sertifikat SD Bopkri Gondolayu',
    description:
      'Portal otomatisasi pembuatan, pratinjau A4 landscape, pengunduhan PDF, dan pengiriman email sertifikat resmi SD Bopkri Gondolayu.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${jakarta.variable} ${playfair.variable} ${jetbrains.variable}`}>
      <body suppressHydrationWarning className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
