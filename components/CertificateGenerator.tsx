'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Globe,
  Mail,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { clearCachedGmailToken, db, formatFirebaseAuthError } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { downloadSampleExcelTemplate, parseRecipientsExcel } from '@/lib/excelParser';
import {
  createMultiPageA4LandscapePdf,
  generateA4LandscapePdfFromElement,
  renderElementToA4LandscapeImage,
  triggerBlobDownload,
} from '@/lib/pdfGenerator';
import {
  formatIndonesianDate,
  generateCertificateNumber,
  getTemplateById,
  suggestTemplateLocally,
  TEMPLATE_PRESETS,
} from '@/lib/templates';
import {
  CertificateDraft,
  GroundingReference,
  RecipientEntry,
  RecipientRole,
} from '@/lib/types';
import { useAuth } from './AuthProvider';
import { CertificateCanvas } from './CertificateCanvas';
import { PreviewVerificationModal } from './PreviewVerificationModal';
import { ScaledCertificatePreview } from './ScaledCertificatePreview';
import { TemplateFrameSvg } from './TemplateFrames';
import { GoogleMarkSvg } from './TopNav';

interface CertificateGeneratorProps {
  onNavigateTab: (tab: 'generator' | 'preview' | 'dashboard' | 'admin') => void;
  draft: CertificateDraft;
  setDraft: React.Dispatch<React.SetStateAction<CertificateDraft>>;
  recipients: RecipientEntry[];
  setRecipients: React.Dispatch<React.SetStateAction<RecipientEntry[]>>;
}

export function CertificateGenerator({
  onNavigateTab,
  draft,
  setDraft,
  recipients,
  setRecipients,
}: CertificateGeneratorProps) {
  const { firebaseUser, userProfile, isVerified, isSigningIn, signIn, ensureGmailToken } = useAuth();
  const [inputMode, setInputMode] = useState<'single' | 'excel'>(
    recipients.length > 0 ? 'excel' : 'single'
  );
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isMatchingTemplate, setIsMatchingTemplate] = useState(false);
  const [templateRationale, setTemplateRationale] = useState<string | null>(null);
  const [groundingRefs, setGroundingRefs] = useState<GroundingReference[]>([]);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmEmailDialog, setConfirmEmailDialog] = useState(false);

  const exportCanvasRef = useRef<HTMLDivElement>(null);
  const [exportRenderDraft, setExportRenderDraft] = useState<CertificateDraft>(draft);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePreviewDraft = useMemo<CertificateDraft>(() => {
    if (inputMode === 'excel' && recipients.length > 0) {
      const active = recipients[Math.min(previewIndex, recipients.length - 1)];
      return {
        ...draft,
        recipientName: active.name,
        recipientEmail: active.email,
        recipientRole: active.role || draft.recipientRole,
      };
    }
    return draft;
  }, [draft, inputMode, previewIndex, recipients]);

  const activeRecipientsList = useMemo<RecipientEntry[]>(() => {
    if (inputMode === 'excel' && recipients.length > 0) {
      return recipients;
    }
    if (!draft.recipientName.trim()) {
      return [];
    }
    return [
      {
        id: 'single_1',
        name: draft.recipientName.trim(),
        email: draft.recipientEmail.trim(),
        role: draft.recipientRole,
      },
    ];
  }, [draft, inputMode, recipients]);

  const handleSelectTemplatePreset = (presetId: string) => {
    const preset = getTemplateById(presetId);
    setDraft((prev) => ({
      ...prev,
      templateId: preset.id,
      templateLabel: preset.label,
      primaryColor: preset.primaryColor,
      accentColor: preset.accentColor,
      customBgUrl: '',
      citationText: prev.citationText || preset.defaultCitation,
    }));
  };

  const handleAutoMatchTemplateFromInternet = async () => {
    const queryTitle = draft.certificateTitle.trim() || draft.activityType.trim();
    if (!queryTitle) {
      setStatusMessage({
        type: 'error',
        text: 'Masukkan Judul Sertifikat atau Jenis Kegiatan terlebih dahulu untuk mencocokkan template.',
      });
      return;
    }

    setIsMatchingTemplate(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/templates/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          certificateTitle: draft.certificateTitle,
          activityType: draft.activityType,
          recipientRole: draft.recipientRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mencocokkan template.');
      }

      const preset = getTemplateById(data.templateId || 'academic');
      setDraft((prev) => ({
        ...prev,
        templateId: preset.id,
        templateLabel: preset.label,
        certificateTitle: data.formalHeading || prev.certificateTitle,
        citationText: data.citationText || prev.citationText,
        primaryColor: data.primaryColor || preset.primaryColor,
        accentColor: data.accentColor || preset.accentColor,
        customBgUrl: '',
      }));
      setTemplateRationale(data.designRationale || null);
      setGroundingRefs(Array.isArray(data.references) ? data.references : []);
      setStatusMessage({
        type: 'success',
        text: `Template otomatis disesuaikan ke "${preset.label}" berdasarkan referensi internet.`,
      });
    } catch {
      const localMatch = suggestTemplateLocally(queryTitle, draft.recipientRole);
      setDraft((prev) => ({
        ...prev,
        templateId: localMatch.id,
        templateLabel: localMatch.label,
        primaryColor: localMatch.primaryColor,
        accentColor: localMatch.accentColor,
        citationText: localMatch.defaultCitation,
      }));
      setTemplateRationale(
        `Dipadankan secara lokal ke gaya ${localMatch.label} berdasarkan judul "${queryTitle}".`
      );
      setStatusMessage({
        type: 'info',
        text: `Template disesuaikan ke "${localMatch.label}".`,
      });
    } finally {
      setIsMatchingTemplate(false);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelError(null);
    setStatusMessage(null);
    try {
      const parsed = await parseRecipientsExcel(file, draft.recipientRole);
      setRecipients(parsed);
      setPreviewIndex(0);
      setInputMode('excel');
      setStatusMessage({
        type: 'success',
        text: `${parsed.length} nama penerima berhasil diimpor dari berkas "${file.name}".`,
      });
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'Gagal membaca berkas Excel.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const renderAndWaitForDraft = async (targetDraft: CertificateDraft) => {
    setExportRenderDraft(targetDraft);
    await new Promise((resolve) => setTimeout(resolve, 140));
    if (!exportCanvasRef.current) {
      throw new Error('Kanvas ekspor PDF belum siap.');
    }
    return exportCanvasRef.current;
  };

  const handleDownloadPdf = async () => {
    const targets = activeRecipientsList;
    if (!targets.length) {
      setStatusMessage({
        type: 'error',
        text: 'Isi Nama Penerima atau unggah berkas Excel terlebih dahulu.',
      });
      return;
    }

    setIsProcessing(true);
    setStatusMessage(null);

    try {
      if (targets.length === 1) {
        setProgressText('Menyusun PDF A4 Landscape...');
        const singleDraft: CertificateDraft = {
          ...draft,
          recipientName: targets[0].name,
          recipientEmail: targets[0].email,
          recipientRole: targets[0].role || draft.recipientRole,
        };
        const el = await renderAndWaitForDraft(singleDraft);
        const { blob } = await generateA4LandscapePdfFromElement(el);
        const safeName = targets[0].name.replace(/[^a-zA-Z0-9_-]+/g, '_');
        triggerBlobDownload(blob, `Sertifikat_${safeName}_A4_Landscape.pdf`);
        setStatusMessage({
          type: 'success',
          text: `PDF A4 Landscape untuk ${targets[0].name} berhasil diunduh.`,
        });
      } else {
        const pageDataUrls: string[] = [];
        for (let i = 0; i < targets.length; i++) {
          setProgressText(`Merender halaman ${i + 1} dari ${targets.length}...`);
          const itemDraft: CertificateDraft = {
            ...draft,
            certificateNumber: generateCertificateNumber(i + 1),
            recipientName: targets[i].name,
            recipientEmail: targets[i].email,
            recipientRole: targets[i].role || draft.recipientRole,
          };
          const el = await renderAndWaitForDraft(itemDraft);
          const dataUrl = await renderElementToA4LandscapeImage(el);
          pageDataUrls.push(dataUrl);
        }
        const multiBlob = createMultiPageA4LandscapePdf(pageDataUrls);
        triggerBlobDownload(
          multiBlob,
          `Sertifikat_Batch_${targets.length}_Penerima_A4_Landscape.pdf`
        );
        setStatusMessage({
          type: 'success',
          text: `PDF gabungan (${targets.length} halaman A4 Landscape) berhasil diunduh.`,
        });
      }
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal membuat berkas PDF.',
      });
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const executeIssueAndOptionalEmail = async (sendEmail: boolean) => {
    if (!firebaseUser || !isVerified) {
      setStatusMessage({
        type: 'error',
        text: 'Akun Anda harus masuk dengan Google dan diverifikasi Admin untuk menerbitkan sertifikat resmi.',
      });
      return;
    }

    const targets = activeRecipientsList;
    if (!targets.length) {
      setStatusMessage({
        type: 'error',
        text: 'Isi Nama Penerima atau unggah daftar Excel terlebih dahulu.',
      });
      return;
    }

    setIsProcessing(true);
    setStatusMessage(null);
    setConfirmEmailDialog(false);

    let accessToken: string | null = null;
    if (sendEmail) {
      try {
        setProgressText('Memverifikasi izin Gmail...');
        accessToken = await ensureGmailToken();
        if (!accessToken) {
          throw new Error(
            'Izin Gmail belum aktif. Silakan masuk ulang dan izinkan akses pengiriman email.'
          );
        }
      } catch (err) {
        setIsProcessing(false);
        setProgressText('');
        setStatusMessage({
          type: 'error',
          text: formatFirebaseAuthError(err),
        });
        return;
      }
    }

    const batchId = `batch_${Date.now()}`;
    let sentSuccessCount = 0;
    let sentFailCount = 0;

    try {
      const preparedRecords: {
        docId: string;
        certNum: string;
        target: RecipientEntry;
        emailStatus: 'belum_dikirim' | 'terkirim' | 'gagal';
        emailSentAt: string;
      }[] = [];

      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        const certNum =
          targets.length === 1 && draft.certificateNumber.trim()
            ? draft.certificateNumber.trim()
            : generateCertificateNumber(i + 1);
        const docId = `cert_${Date.now()}_${i + 1}`;
        let emailStatus: 'belum_dikirim' | 'terkirim' | 'gagal' = 'belum_dikirim';
        let emailSentAt = '';

        if (sendEmail && target.email && target.email.includes('@') && accessToken) {
          setProgressText(
            `Membuat PDF & mengirim email (${i + 1}/${targets.length}): ${target.name}...`
          );
          const itemDraft: CertificateDraft = {
            ...draft,
            certificateNumber: certNum,
            recipientName: target.name,
            recipientEmail: target.email,
            recipientRole: target.role || draft.recipientRole,
          };
          const el = await renderAndWaitForDraft(itemDraft);
          const { base64 } = await generateA4LandscapePdfFromElement(el);
          const safeFile = `Sertifikat_${target.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;

          const mailRes = await fetch('/api/gmail/send', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              to: target.email,
              recipientName: target.name,
              certificateNumber: certNum,
              certificateTitle: draft.certificateTitle,
              activityType: draft.activityType,
              eventDate: formatIndonesianDate(draft.eventDate),
              principalName: draft.principalName,
              pdfBase64: base64,
              fileName: safeFile,
            }),
          });

          if (mailRes.ok) {
            emailStatus = 'terkirim';
            emailSentAt = new Date().toISOString();
            sentSuccessCount++;
          } else {
            if (mailRes.status === 401 || mailRes.status === 403) {
              clearCachedGmailToken();
            }
            emailStatus = 'gagal';
            sentFailCount++;
          }
        }

        preparedRecords.push({
          docId,
          certNum,
          target,
          emailStatus,
          emailSentAt,
        });
      }

      setProgressText('Menyimpan catatan sertifikat ke Firestore...');
      const batch = writeBatch(db);
      const batchRef = doc(db, 'batches', batchId);
      batch.set(batchRef, {
        title: draft.certificateTitle.slice(0, 180),
        activityType: (draft.activityType || draft.certificateTitle).slice(0, 150),
        recipientRole: draft.recipientRole,
        totalCount: preparedRecords.length,
        sentCount: sentSuccessCount,
        issuedByUid: firebaseUser.uid,
        issuedByName: (userProfile?.displayName || firebaseUser.displayName || 'Admin').slice(
          0,
          120
        ),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      preparedRecords.forEach((rec) => {
        const certRef = doc(collection(db, 'certificates'), rec.docId);
        batch.set(certRef, {
          certificateNumber: rec.certNum.slice(0, 80),
          recipientName: rec.target.name.slice(0, 150),
          recipientEmail: rec.target.email.slice(0, 200),
          recipientRole: rec.target.role || draft.recipientRole,
          activityType: (draft.activityType || draft.certificateTitle).slice(0, 150),
          certificateTitle: draft.certificateTitle.slice(0, 180),
          principalName: draft.principalName.slice(0, 150),
          eventDate: draft.eventDate.slice(0, 60),
          templateId: draft.templateId.slice(0, 80),
          templateLabel: draft.templateLabel.slice(0, 120),
          citationText: draft.citationText.slice(0, 600),
          emailStatus: rec.emailStatus,
          emailSentAt: rec.emailSentAt,
          batchId,
          issuedByUid: firebaseUser.uid,
          issuedByName: (userProfile?.displayName || firebaseUser.displayName || 'Admin').slice(
            0,
            120
          ),
          status: 'terbit',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      try {
        await batch.commit();
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.WRITE, 'certificates');
      }

      setModalOpen(false);
      setStatusMessage({
        type: sentFailCount > 0 ? 'info' : 'success',
        text: sendEmail
          ? `${preparedRecords.length} sertifikat diterbitkan ke dasbor. Email terkirim: ${sentSuccessCount}, gagal: ${sentFailCount}.`
          : `${preparedRecords.length} sertifikat berhasil diterbitkan ke Dasbor Pemantauan.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Terjadi kesalahan saat menerbitkan sertifikat.',
      });
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const recipientsWithEmailCount = activeRecipientsList.filter(
    (r) => r.email && r.email.includes('@')
  ).length;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            SD Bopkri Gondolayu Yogyakarta · Format A4 Landscape (297 × 210 mm)
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-slate-900 mt-1 tracking-tight">
            Generator Sertifikat Otomatis
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-2xl">
            Buat sertifikat resmi bagi peserta pelatihan, murid, atau pengisi pelatihan dengan stempel resmi sekolah, unggah massal Excel, penyesuaian template otomatis dari internet, unduh PDF, dan kirim otomatis via Gmail.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            Verifikasi Akhir
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('dashboard')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] transition-colors whitespace-nowrap cursor-pointer"
          >
            Dasbor Terbit
          </button>
        </div>
      </div>

      {/* Verification Notice */}
      {!firebaseUser ? (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#162D4C] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Mode Pratinjau Lokal · Masuk dengan Google untuk Akses Penuh
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Anda dapat mencoba pratinjau dan mengunduh PDF secara langsung. Untuk menerbitkan ke dasbor pemantauan dan mengirim email otomatis via Gmail, masuk dengan Google dan pastikan akun Anda telah diverifikasi Admin.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSigningIn}
            onClick={() => void signIn()}
            className="inline-flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 self-start sm:self-center"
          >
            <GoogleMarkSvg />
            {isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}
          </button>
        </div>
      ) : !isVerified ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Akun Menunggu Verifikasi Admin
              </p>
              <p className="text-xs text-amber-900 mt-0.5">
                Akun <span className="font-medium">{firebaseUser.email}</span> berstatus <span className="font-semibold">Menunggu Verifikasi</span>. Hubungi Admin SD Bopkri Gondolayu untuk memberikan akses tingkat tinggi (penerbitan resmi dan pengiriman email otomatis).
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {statusMessage && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-4 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : statusMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-slate-100 border-slate-300 text-slate-800'
          }`}
        >
          <span className="font-medium">{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Form Column */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Sumber Data Penerima
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setInputMode('single')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  inputMode === 'single'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Input Nama Tunggal
              </button>
              <button
                type="button"
                onClick={() => setInputMode('excel')}
                className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  inputMode === 'excel'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Upload Excel Massal
              </button>
            </div>
          </div>

          {inputMode === 'single' ? (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="recipient-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Penerima Sertifikat
                </label>
                <input
                  id="recipient-name"
                  type="text"
                  value={draft.recipientName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, recipientName: e.target.value }))
                  }
                  placeholder="Contoh: Yohanes Bagus Prakoso, S.Pd"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
                />
              </div>

              <div>
                <label
                  htmlFor="recipient-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Penerima (untuk kirim otomatis)
                </label>
                <input
                  id="recipient-email"
                  type="email"
                  value={draft.recipientEmail}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, recipientEmail: e.target.value }))
                  }
                  placeholder="contoh: penerima@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Unggah Daftar Nama (.xlsx / .xls / .csv)
                </span>
                <button
                  type="button"
                  onClick={downloadSampleExcelTemplate}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#162D4C] hover:underline cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Unduh Contoh Excel
                </button>
              </div>

              <div className="border border-dashed border-slate-300 rounded-lg p-5 text-center bg-slate-50/70">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleExcelUpload}
                  className="hidden"
                  id="excel-upload-input"
                />
                <label
                  htmlFor="excel-upload-input"
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Pilih Berkas Excel
                </label>
                <p className="text-[11px] text-slate-500 mt-2">
                  Kolom yang dikenali otomatis: <span className="font-mono">Nama</span>,{' '}
                  <span className="font-mono">Email</span>, dan{' '}
                  <span className="font-mono">Kategori</span> (opsional).
                </p>
              </div>

              {excelError && <p className="text-xs text-red-600 font-medium">{excelError}</p>}

              {recipients.length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      {recipients.length} Penerima Siap Dicetak
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRecipients([]);
                        setPreviewIndex(0);
                      }}
                      className="text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Bersihkan
                    </button>
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                    {recipients.map((rec, idx) => (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setPreviewIndex(idx)}
                        className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          previewIndex === idx
                            ? 'bg-slate-100 font-semibold text-[#162D4C]'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <span className="truncate">
                          {idx + 1}. {rec.name}
                        </span>
                        <span className="text-[11px] text-slate-500 truncate max-w-[140px]">
                          {rec.email || 'tanpa email'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Kategori Penerima
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['Peserta Pelatihan', 'Murid', 'Pengisi Pelatihan'] as RecipientRole[]).map(
                (role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, recipientRole: role }))}
                    className={`py-2 px-2 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                      draft.recipientRole === role
                        ? 'bg-white text-slate-900 shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {role}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="certificate-title"
                className="block text-xs font-semibold text-slate-700"
              >
                Judul Sertifikat
              </label>
              <button
                type="button"
                disabled={isMatchingTemplate}
                onClick={() => void handleAutoMatchTemplateFromInternet()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#162D4C] hover:underline disabled:opacity-50 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                {isMatchingTemplate ? 'Mencari referensi...' : 'Cari Template Otomatis'}
              </button>
            </div>
            <input
              id="certificate-title"
              type="text"
              value={draft.certificateTitle}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, certificateTitle: e.target.value }))
              }
              placeholder="Contoh: SERTIFIKAT PELATIHAN"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
            />
            {templateRationale && (
              <p className="text-[11px] text-slate-600 leading-relaxed">{templateRationale}</p>
            )}
            {groundingRefs.length > 0 && (
              <div className="pt-1 space-y-1">
                <p className="text-[11px] font-semibold text-slate-600">
                  Referensi Desain dari Internet:
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {groundingRefs.map((ref, idx) => (
                    <a
                      key={idx}
                      href={ref.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-[#162D4C] hover:underline max-w-[200px] truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{ref.title}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="activity-type"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Jenis Kegiatan
            </label>
            <input
              id="activity-type"
              type="text"
              value={draft.activityType}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, activityType: e.target.value }))
              }
              placeholder="Contoh: Workshop Pembelajaran Mendalam Kurikulum Merdeka"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="principal-name"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Kepala Sekolah
              </label>
              <input
                id="principal-name"
                type="text"
                value={draft.principalName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, principalName: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
              />
            </div>
            <div>
              <label
                htmlFor="event-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Tanggal Sertifikat
              </label>
              <input
                id="event-date"
                type="date"
                value={draft.eventDate}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, eventDate: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label
                htmlFor="cert-number"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nomor Sertifikat
              </label>
              <input
                id="cert-number"
                type="text"
                value={draft.certificateNumber}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, certificateNumber: e.target.value }))
                }
                className="w-full px-3.5 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
              />
            </div>
            <div>
              <label
                htmlFor="citation-text"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Redaksi Penghargaan / Keterangan
              </label>
              <textarea
                id="citation-text"
                rows={2}
                value={draft.citationText}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, citationText: e.target.value }))
                }
                className="w-full px-3.5 py-2 text-xs leading-relaxed bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Bingkai Template A4 Landscape
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.includeStamp}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, includeStamp: e.target.checked }))
                  }
                  className="rounded border-slate-300 accent-[#162D4C]"
                />
                Stempel SD Bopkri Gondolayu
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {TEMPLATE_PRESETS.map((preset) => {
                const selected = draft.templateId === preset.id && !draft.customBgUrl;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectTemplatePreset(preset.id)}
                    className={`p-2 text-left rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#162D4C] bg-slate-50 ring-1 ring-[#162D4C]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="aspect-4/3 w-full rounded overflow-hidden bg-slate-50 mb-1.5 border border-slate-100">
                      <TemplateFrameSvg
                        templateId={preset.id}
                        primaryColor={preset.primaryColor}
                        accentColor={preset.accentColor}
                      />
                    </div>
                    <p className="text-[11px] font-semibold text-slate-900 truncate">
                      {preset.label}
                    </p>
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="custom-bg-url"
                className="block text-[11px] font-medium text-slate-600 mb-1"
              >
                Atau Tempel URL Gambar Template dari Internet (opsional)
              </label>
              <input
                id="custom-bg-url"
                type="url"
                value={draft.customBgUrl}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, customBgUrl: e.target.value }))
                }
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
              />
            </div>
          </div>
        </div>

        {/* Right Live Preview & Action Column */}
        <div className="lg:col-span-7 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Pratinjau Langsung Sertifikat
                </h2>
                <p className="text-xs text-slate-500">
                  A4 Landscape (297 mm × 210 mm) · {draft.templateLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#162D4C] bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Perbesar Verifikasi Akhir
              </button>
            </div>

            <ScaledCertificatePreview draft={activePreviewDraft} />

            {progressText && <p className="text-xs font-medium text-[#162D4C]">{progressText}</p>}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={isProcessing || activeRecipientsList.length === 0}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                Unduh PDF ({activeRecipientsList.length || 1})
              </button>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isProcessing || !isVerified || activeRecipientsList.length === 0}
                  onClick={() => void executeIssueAndOptionalEmail(false)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#162D4C] bg-white border border-[#162D4C] rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Terbitkan ke Dasbor
                </button>

                <button
                  type="button"
                  disabled={isProcessing || !isVerified || recipientsWithEmailCount === 0}
                  onClick={() => setConfirmEmailDialog(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Mail className="w-4 h-4" />
                  Kirim Otomatis via Email ({recipientsWithEmailCount})
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {confirmEmailDialog && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Konfirmasi Pengiriman Email Otomatis
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Anda akan menerbitkan{' '}
              <span className="font-semibold text-slate-900">
                {activeRecipientsList.length} sertifikat
              </span>{' '}
              dan mengirim lampiran PDF A4 Landscape secara otomatis melalui akun Gmail Anda ke{' '}
              <span className="font-semibold text-slate-900">
                {recipientsWithEmailCount} alamat email penerima
              </span>
              . Pastikan Anda sudah memeriksa pratinjau akhir sebelum mengirim.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmEmailDialog(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="px-4 py-2 text-xs font-medium text-[#162D4C] bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                Periksa Pratinjau
              </button>
              <button
                type="button"
                onClick={() => void executeIssueAndOptionalEmail(true)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] cursor-pointer"
              >
                Ya, Kirim Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      <PreviewVerificationModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        draft={activePreviewDraft}
        recipients={activeRecipientsList}
        activeIndex={previewIndex}
        onChangeIndex={setPreviewIndex}
        canIssueAndSend={isVerified}
        isProcessing={isProcessing}
        onDownloadPdf={() => void handleDownloadPdf()}
        onIssueWithoutEmail={() => void executeIssueAndOptionalEmail(false)}
        onConfirmIssueAndSend={() => {
          setModalOpen(false);
          setConfirmEmailDialog(true);
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '-9999px',
          top: 0,
          pointerEvents: 'none',
          opacity: 1,
        }}
      >
        <CertificateCanvas draft={exportRenderDraft} containerRef={exportCanvasRef} />
      </div>
    </div>
  );
}
