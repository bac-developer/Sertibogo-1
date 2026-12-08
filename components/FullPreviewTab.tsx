'use client';

import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import { generateA4LandscapePdfFromElement, triggerBlobDownload } from '@/lib/pdfGenerator';
import { formatIndonesianDate } from '@/lib/templates';
import { CertificateDraft, RecipientEntry } from '@/lib/types';
import { CertificateCanvas } from './CertificateCanvas';
import { ScaledCertificatePreview } from './ScaledCertificatePreview';

interface FullPreviewTabProps {
  draft: CertificateDraft;
  recipients: RecipientEntry[];
  onBackToEditor: () => void;
}

export function FullPreviewTab({
  draft,
  recipients,
  onBackToEditor,
}: FullPreviewTabProps) {
  const [index, setIndex] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const captureRef = useRef<HTMLDivElement>(null);

  const activeRecipient = recipients[index];
  const effectiveDraft: CertificateDraft = activeRecipient
    ? {
        ...draft,
        recipientName: activeRecipient.name,
        recipientEmail: activeRecipient.email,
        recipientRole: activeRecipient.role || draft.recipientRole,
      }
    : draft;

  const handleDownloadSingle = async () => {
    if (!captureRef.current) return;
    setDownloading(true);
    try {
      const { blob } = await generateA4LandscapePdfFromElement(captureRef.current);
      const safeName = (effectiveDraft.recipientName || 'Sertifikat').replace(
        /[^a-zA-Z0-9_-]+/g,
        '_'
      );
      triggerBlobDownload(blob, `Sertifikat_${safeName}_A4_Landscape.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Verifikasi Tata Letak · A4 Landscape (297 mm × 210 mm)
          </p>
          <h1 className="font-serif text-3xl font-bold text-slate-900 mt-1">
            Pratinjau Penuh Sertifikat
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBackToEditor}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Kembali ke Form
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadSingle()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Menyusun PDF...' : 'Unduh PDF A4'}
          </button>
        </div>
      </div>

      {recipients.length > 1 && (
        <div className="flex items-center justify-between bg-white border border-slate-200 rounded-xl px-5 py-3">
          <span className="text-xs text-slate-600 tabular-nums">
            Menampilkan penerima <strong className="text-slate-900">{index + 1}</strong> dari{' '}
            <strong className="text-slate-900">{recipients.length}</strong>:{' '}
            <span className="font-semibold text-slate-900">
              {effectiveDraft.recipientName}
            </span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={index >= recipients.length - 1}
              onClick={() =>
                setIndex((prev) => Math.min(recipients.length - 1, prev + 1))
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="max-w-5xl mx-auto">
        <ScaledCertificatePreview draft={effectiveDraft} />
      </div>

      <div className="max-w-5xl mx-auto bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
        <div>
          <span className="text-slate-500 block">Nomor Sertifikat</span>
          <span className="font-mono font-semibold text-slate-900 tabular-nums">
            {effectiveDraft.certificateNumber}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Kepala Sekolah</span>
          <span className="font-semibold text-slate-900">
            {effectiveDraft.principalName}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Tanggal</span>
          <span className="font-semibold text-slate-900">
            {formatIndonesianDate(effectiveDraft.eventDate)}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Stempel Resmi</span>
          <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5 text-[#162D4C]" />
            {effectiveDraft.includeStamp ? 'Aktif (SD Bopkri Gondolayu)' : 'Nonaktif'}
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}
      >
        <CertificateCanvas draft={effectiveDraft} containerRef={captureRef} />
      </div>
    </div>
  );
}
