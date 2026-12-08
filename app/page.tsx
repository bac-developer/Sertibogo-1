'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { generateCertificateNumber, TEMPLATE_PRESETS } from '@/lib/templates';
import { CertificateDraft, RecipientEntry } from '@/lib/types';
import { AdminVerificationPanel } from '@/components/AdminVerificationPanel';
import { AuthProvider } from '@/components/AuthProvider';
import { CertificateGenerator } from '@/components/CertificateGenerator';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { FullPreviewTab } from '@/components/FullPreviewTab';
import { MonitoringDashboard } from '@/components/MonitoringDashboard';
import { PortalTab, TopNav } from '@/components/TopNav';

function PortalWorkspace() {
  const [activeTab, setActiveTab] = useState<PortalTab>('generator');
  const [recipients, setRecipients] = useState<RecipientEntry[]>([]);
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
