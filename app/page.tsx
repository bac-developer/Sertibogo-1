'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { generateCertificateNumber, TEMPLATE_PRESETS } from '@/lib/templates';
import { CertificateDraft, RecipientEntry } from '@/lib/types';
import { AlertCircle, ExternalLink, X } from 'lucide-react';
import { AdminVerificationPanel } from '@/components/AdminVerificationPanel';
import { AuthProvider, useAuth } from '@/components/AuthProvider';
import { CertificateGenerator } from '@/components/CertificateGenerator';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FullPreviewTab } from '@/components/FullPreviewTab';
import { MonitoringDashboard } from '@/components/MonitoringDashboard';
import { PortalTab, TopNav } from '@/components/TopNav';

function PortalWorkspace() {
  const { authError, clearAuthError, signIn, isSigningIn } = useAuth();
  const [activeTab, setActiveTab] = useState<PortalTab>('generator');
  const [recipients, setRecipients] = useState<RecipientEntry[]>([]);
  const [currentPageUrl, setCurrentPageUrl] = useState<string>('');
  const [draft, setDraft] = useState<CertificateDraft>(() => {
    const defaultPreset = TEMPLATE_PRESETS[0];
    return {
      certificateNumber: 'SERTI/SDBG/2026/0001',
      recipientName: 'Clara Agustina, S.Pd',
      recipientEmail: '',
      recipientRole: 'Peserta Pelatihan',
      activityType: 'Pelatihan Implementasi Pembelajaran Mendalam & Literasi Digital',
      certificateTitle: defaultPreset.defaultTitle,
      principalName: 'Fransiscus Xaverius Suhari Irawan, S.E',
      eventDate: '2026-12-08',
      templateId: defaultPreset.id,
      templateLabel: defaultPreset.label,
      customBgUrl: '',
      primaryColor: defaultPreset.primaryColor,
      accentColor: defaultPreset.accentColor,
      citationText: defaultPreset.defaultCitation,
      includeStamp: true,
    };
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      const localIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      setCurrentPageUrl(window.location.href);
      setDraft((prev) => ({
        ...prev,
        eventDate: localIso,
        certificateNumber: generateCertificateNumber(1),
      }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <TopNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8">
        {authError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Login dengan Google belum berhasil</p>
                <p className="mt-0.5 text-red-800">{authError}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              {currentPageUrl && (
                <a
                  href={currentPageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-red-900 bg-white border border-red-200 rounded-lg hover:bg-red-100/50 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka di Tab Baru
                </a>
              )}
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void signIn()}
                className="px-3 py-1.5 font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {isSigningIn ? 'Menghubungkan...' : 'Coba Lagi'}
              </button>
              <button
                type="button"
                onClick={clearAuthError}
                className="p-1 text-red-700 hover:bg-red-100 rounded cursor-pointer shrink-0"
                aria-label="Tutup pesan kesalahan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
        >
          {activeTab === 'generator' && (
            <CertificateGenerator
              onNavigateTab={setActiveTab}
              draft={draft}
              setDraft={setDraft}
              recipients={recipients}
              setRecipients={setRecipients}
            />
          )}

          {activeTab === 'preview' && (
            <FullPreviewTab
              draft={draft}
              recipients={recipients}
              onBackToEditor={() => setActiveTab('generator')}
            />
          )}

          {activeTab === 'dashboard' && (
            <MonitoringDashboard
              onGoToGenerator={() => setActiveTab('generator')}
            />
          )}

          {activeTab === 'admin' && <AdminVerificationPanel />}
        </motion.div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Sertibogo · Portal Penerbitan Sertifikat SD Bopkri Gondolayu Yogyakarta
          </span>
          <span>Ukuran Standar A4 Landscape (297 × 210 mm)</span>
        </div>
      </footer>
    </div>
  );
}

export default function Page() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PortalWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
