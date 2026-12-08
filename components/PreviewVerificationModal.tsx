'use client';

import React from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Mail,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { formatIndonesianDate } from '@/lib/templates';
import { CertificateDraft, RecipientEntry } from '@/lib/types';
import { ScaledCertificatePreview } from './ScaledCertificatePreview';

interface PreviewVerificationModalProps {
  open: boolean;
  onClose: () => void;
  draft: CertificateDraft;
  recipients: RecipientEntry[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  canIssueAndSend: boolean;
  isProcessing: boolean;
  onDownloadPdf: () => void;
  onConfirmIssueAndSend: () => void;
  onIssueWithoutEmail: () => void;
}

export function PreviewVerificationModal({
  open,
  onClose,
  draft,
  recipients,
  activeIndex,
  onChangeIndex,
  canIssueAndSend,
  isProcessing,
  onDownloadPdf,
  onConfirmIssueAndSend,
  onIssueWithoutEmail,
}: PreviewVerificationModalProps) {
  const currentRecipient = recipients[activeIndex];
  const effectiveDraft: CertificateDraft = currentRecipient
    ? {
        ...draft,
        recipientName: currentRecipient.name,
        recipientEmail: currentRecipient.email,
        recipientRole: currentRecipient.role || draft.recipientRole,
      }
    : draft;

  const recipientsWithEmail = recipients.length
    ? recipients.filter((r) => r.email && r.email.includes('@')).length
    : effectiveDraft.recipientEmail.includes('@')
      ? 1
      : 0;
  const totalCount = recipients.length || 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.18 }}
            className="bg-white border border-slate-200 rounded-xl max-w-5xl w-full overflow-hidden my-auto"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 id="preview-modal-title" className="text-base font-semibold text-slate-900">
                  Pratinjau &amp; Verifikasi Akhir Sertifikat
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ukuran A4 Landscape (297 mm × 210 mm) · Stempel Resmi SD Bopkri Gondolayu
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Tutup pratinjau"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {recipients.length > 1 && (
                <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5">
                  <span className="text-xs font-medium text-slate-700 tabular-nums">
                    Penerima {activeIndex + 1} dari {recipients.length} ·{' '}
                    <span className="font-semibold text-slate-900">
                      {effectiveDraft.recipientName}
                    </span>{' '}
                    ({effectiveDraft.recipientEmail || 'tanpa email'})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={activeIndex === 0}
                      onClick={() => onChangeIndex(Math.max(0, activeIndex - 1))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Sebelumnya
                    </button>
                    <button
                      type="button"
                      disabled={activeIndex >= recipients.length - 1}
                      onClick={() =>
                        onChangeIndex(Math.min(recipients.length - 1, activeIndex + 1))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      Berikutnya
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              <ScaledCertificatePreview draft={effectiveDraft} />

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-1 text-xs border-t border-slate-200">
                <div>
                  <span className="text-slate-500 block">Kepala Sekolah</span>
                  <span className="font-semibold text-slate-900">
                    {effectiveDraft.principalName}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Tanggal Terbit</span>
                  <span className="font-semibold text-slate-900">
                    {formatIndonesianDate(effectiveDraft.eventDate)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Sertifikat</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {totalCount} dokumen (A4 Landscape)
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Kesiapan Pengiriman Email</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {recipientsWithEmail} dari {totalCount} memiliki alamat email
                  </span>
                </div>
              </div>

              {!canIssueAndSend && (
                <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <p>
                    Akun Anda belum diverifikasi Admin SD Bopkri Gondolayu. Anda tetap dapat mengunduh pratinjau PDF, namun penerbitan resmi ke dasbor dan pengiriman email otomatis membutuhkan verifikasi akses tingkat tinggi dari Admin.
                  </p>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                Kembali Edit
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={onDownloadPdf}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  Unduh PDF A4
                </button>

                {canIssueAndSend && (
                  <>
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={onIssueWithoutEmail}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#162D4C] bg-white border border-[#162D4C] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Terbitkan ke Dasbor Saja
                    </button>

                    <button
                      type="button"
                      disabled={isProcessing || recipientsWithEmail === 0}
                      onClick={onConfirmIssueAndSend}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                    >
                      <Mail className="w-4 h-4" />
                      {isProcessing
                        ? 'Memproses & Mengirim...'
                        : `Konfirmasi & Kirim Email (${recipientsWithEmail})`}
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
