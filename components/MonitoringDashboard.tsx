'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Mail,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { clearCachedGmailToken, db, formatFirebaseAuthError } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { generateA4LandscapePdfFromElement, triggerBlobDownload } from '@/lib/pdfGenerator';
import { formatIndonesianDate, getTemplateById } from '@/lib/templates';
import { CertificateDraft, CertificateRecord, RecipientRole } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { CertificateCanvas } from './CertificateCanvas';
import { ScaledCertificatePreview } from './ScaledCertificatePreview';
import { GoogleMarkSvg } from './TopNav';

function recordToDraft(rec: CertificateRecord): CertificateDraft {
  const preset = getTemplateById(rec.templateId);
  return {
    certificateNumber: rec.certificateNumber,
    recipientName: rec.recipientName,
    recipientEmail: rec.recipientEmail,
    recipientRole: rec.recipientRole,
    activityType: rec.activityType,
    certificateTitle: rec.certificateTitle,
    principalName: rec.principalName,
    eventDate: rec.eventDate,
    templateId: preset.id,
    templateLabel: rec.templateLabel || preset.label,
    customBgUrl: '',
    primaryColor: preset.primaryColor,
    accentColor: preset.accentColor,
    citationText: rec.citationText,
    includeStamp: true,
  };
}

export function MonitoringDashboard({
  onGoToGenerator,
}: {
  onGoToGenerator: () => void;
}) {
  const { authReady, firebaseUser, isVerified, isAdmin, isSigningIn, signIn, ensureGmailToken } = useAuth();
  const [records, setRecords] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<'Semua' | RecipientRole>('Semua');
  const [emailFilter, setEmailFilter] = useState<'semua' | 'terkirim' | 'belum_dikirim' | 'gagal'>('semua');
  const [previewRecord, setPreviewRecord] = useState<CertificateRecord | null>(null);
  const [confirmSendRecord, setConfirmSendRecord] = useState<CertificateRecord | null>(null);
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState<CertificateRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const exportRef = useRef<HTMLDivElement>(null);
  const [exportDraft, setExportDraft] = useState<CertificateDraft | null>(null);

  const fetchCertificates = useCallback(async () => {
    if (!authReady || !firebaseUser) {
      setRecords([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const path = 'certificates';
    try {
      const q = isVerified
        ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
        : query(
            collection(db, path),
            where('issuedByUid', '==', firebaseUser.uid),
            limit(50)
          );
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CertificateRecord, 'id'>),
      }));
      setRecords(rows);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    } finally {
      setLoading(false);
    }
  }, [authReady, firebaseUser, isVerified]);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      return;
    }
    let active = true;
    const path = 'certificates';
    const q = isVerified
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(100))
      : query(
          collection(db, path),
          where('issuedByUid', '==', firebaseUser.uid),
          limit(50)
        );
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CertificateRecord, 'id'>),
        }));
        setRecords(rows);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser, isVerified]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      if (roleFilter !== 'Semua' && r.recipientRole !== roleFilter) return false;
      if (emailFilter !== 'semua' && r.emailStatus !== emailFilter) return false;
      if (!q) return true;
      return (
        r.recipientName.toLowerCase().includes(q) ||
        r.certificateNumber.toLowerCase().includes(q) ||
        r.activityType.toLowerCase().includes(q) ||
        r.recipientEmail.toLowerCase().includes(q)
      );
    });
  }, [records, searchTerm, roleFilter, emailFilter]);

  const metrics = useMemo(() => {
    const total = records.length;
    const sent = records.filter((r) => r.emailStatus === 'terkirim').length;
    const pendingOrFailed = records.filter((r) => r.emailStatus !== 'terkirim').length;
    const students = records.filter((r) => r.recipientRole === 'Murid').length;
    return { total, sent, pendingOrFailed, students };
  }, [records]);

  const renderDraftForExport = async (rec: CertificateRecord) => {
    setExportDraft(recordToDraft(rec));
    await new Promise((resolve) => setTimeout(resolve, 140));
    if (!exportRef.current) {
      throw new Error('Kanvas PDF belum siap.');
    }
    return exportRef.current;
  };

  const handleDownloadRowPdf = async (rec: CertificateRecord) => {
    setBusyId(rec.id);
    setFeedback(null);
    try {
      const el = await renderDraftForExport(rec);
      const { blob } = await generateA4LandscapePdfFromElement(el);
      const safeName = rec.recipientName.replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerBlobDownload(blob, `Sertifikat_${safeName}_A4_Landscape.pdf`);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunduh PDF.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendRowEmail = async (rec: CertificateRecord) => {
    setConfirmSendRecord(null);
    if (!rec.recipientEmail || !rec.recipientEmail.includes('@')) {
      setFeedback({
        type: 'error',
        text: `Penerima ${rec.recipientName} tidak memiliki alamat email yang valid.`,
      });
      return;
    }

    setBusyId(rec.id);
    setFeedback(null);

    try {
      const token = await ensureGmailToken();
      if (!token) {
        throw new Error('Token Gmail tidak tersedia. Masuk ulang dengan Google.');
      }
      const el = await renderDraftForExport(rec);
      const { base64 } = await generateA4LandscapePdfFromElement(el);
      const safeFile = `Sertifikat_${rec.recipientName.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;

      const res = await fetch('/api/gmail/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          to: rec.recipientEmail,
          recipientName: rec.recipientName,
          certificateNumber: rec.certificateNumber,
          certificateTitle: rec.certificateTitle,
          activityType: rec.activityType,
          eventDate: formatIndonesianDate(rec.eventDate),
          principalName: rec.principalName,
          pdfBase64: base64,
          fileName: safeFile,
        }),
      });

      const data = await res.json();
      const certPath = `certificates/${rec.id}`;
      const certRef = doc(db, 'certificates', rec.id);

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          clearCachedGmailToken();
        }
        try {
          await updateDoc(certRef, {
            emailStatus: 'gagal',
            emailSentAt: rec.emailSentAt || '',
            updatedAt: serverTimestamp(),
          });
        } catch (fsErr) {
          handleFirestoreError(fsErr, OperationType.UPDATE, certPath);
        }
        throw new Error(data.error || 'Gagal mengirim email.');
      }

      const sentAt = new Date().toISOString();
      try {
        await updateDoc(certRef, {
          emailStatus: 'terkirim',
          emailSentAt: sentAt,
          updatedAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.UPDATE, certPath);
      }

      setRecords((prev) =>
        prev.map((item) =>
          item.id === rec.id
            ? { ...item, emailStatus: 'terkirim', emailSentAt: sentAt }
            : item
        )
      );
      setFeedback({
        type: 'success',
        text: `Sertifikat untuk ${rec.recipientName} berhasil dikirim ke ${rec.recipientEmail}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: formatFirebaseAuthError(err),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRecord = async (rec: CertificateRecord) => {
    setConfirmDeleteRecord(null);
    setBusyId(rec.id);
    const certPath = `certificates/${rec.id}`;
    try {
      await deleteDoc(doc(db, 'certificates', rec.id));
      setRecords((prev) => prev.filter((r) => r.id !== rec.id));
      setFeedback({
        type: 'success',
        text: `Catatan sertifikat ${rec.certificateNumber} telah dihapus.`,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, certPath);
    } finally {
      setBusyId(null);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto my-8 space-y-4">
        <ShieldAlert className="w-8 h-8 text-[#162D4C] mx-auto" />
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Masuk untuk Memantau Sertifikat Terbit
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Silakan masuk dengan akun Google Anda untuk mengakses dasbor pemantauan sertifikat terbit SD Bopkri Gondolayu.
          </p>
        </div>
        <button
          type="button"
          disabled={isSigningIn}
          onClick={() => void signIn()}
          className="inline-flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
        >
          <GoogleMarkSvg />
          {isSigningIn ? 'Menghubungkan...' : 'Masuk dengan Google'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pemantauan Real-Time · Arsip Resmi SD Bopkri Gondolayu
          </p>
          <h1 className="font-serif text-3xl font-bold text-slate-900 mt-1">
            Dasbor Pemantauan Sertifikat Terbit
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchCertificates()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] cursor-pointer"
          >
            Buat Sertifikat Baru
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Total Sertifikat Terbit</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{metrics.total}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Terkirim via Email</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{metrics.sent}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Belum Terkirim / Gagal</p>
          <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {metrics.pendingOrFailed}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs text-slate-500">Sertifikat Murid</p>
          <p className="text-2xl font-bold text-[#162D4C] mt-1 tabular-nums">
            {metrics.students}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center justify-between gap-4 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span className="font-medium">{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama penerima, nomor sertifikat, atau kegiatan..."
            className="w-full pl-9 pr-3.5 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#162D4C]/20 focus:border-[#162D4C]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['Semua', 'Peserta Pelatihan', 'Murid', 'Pengisi Pelatihan'] as const).map(
              (r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    roleFilter === r
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              )
            )}
          </div>

          <select
            value={emailFilter}
            onChange={(e) =>
              setEmailFilter(
                e.target.value as 'semua' | 'terkirim' | 'belum_dikirim' | 'gagal'
              )
            }
            aria-label="Filter status email"
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700"
          >
            <option value="semua">Semua Status Email</option>
            <option value="terkirim">Terkirim</option>
            <option value="belum_dikirim">Belum Dikirim</option>
            <option value="gagal">Gagal</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-11 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Belum ada sertifikat terbit yang cocok
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Terbitkan sertifikat pertama melalui Generator untuk memantau riwayat pengiriman dan unduhan di sini.
            </p>
            <button
              type="button"
              onClick={onGoToGenerator}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] cursor-pointer"
            >
              Buat Sertifikat Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Nomor</th>
                  <th className="py-3 px-4">Penerima</th>
                  <th className="py-3 px-4">Kategori &amp; Kegiatan</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Status Email</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRecords.map((rec) => {
                  const isBusy = busyId === rec.id;
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-700 tabular-nums whitespace-nowrap">
                        {rec.certificateNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{rec.recipientName}</p>
                        <p className="text-[11px] text-slate-500">
                          {rec.recipientEmail || 'Tanpa email'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 max-w-[260px] truncate">
                          {rec.activityType}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {rec.recipientRole} · {rec.certificateTitle}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap tabular-nums">
                        {formatIndonesianDate(rec.eventDate)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {rec.emailStatus === 'terkirim' ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terkirim
                          </span>
                        ) : rec.emailStatus === 'gagal' ? (
                          <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            Gagal
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            Belum Dikirim
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(rec)}
                            title="Pratinjau Sertifikat"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDownloadRowPdf(rec)}
                            title="Unduh PDF A4 Landscape"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md disabled:opacity-40 cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {isVerified && rec.recipientEmail && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmSendRecord(rec)}
                              title="Kirim via Gmail"
                              className="p-1.5 text-[#162D4C] hover:bg-slate-100 rounded-md disabled:opacity-40 cursor-pointer"
                            >
                              <Mail className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteRecord(rec)}
                              title="Hapus Arsip"
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md disabled:opacity-40 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {previewRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {previewRecord.recipientName}
                </h3>
                <p className="text-xs text-slate-500 font-mono">
                  {previewRecord.certificateNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ScaledCertificatePreview draft={recordToDraft(previewRecord)} />
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => void handleDownloadRowPdf(previewRecord)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Unduh PDF A4
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmSendRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Konfirmasi Kirim Email Sertifikat
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Kirim sertifikat PDF A4 Landscape nomor{' '}
              <span className="font-mono font-semibold text-slate-900">
                {confirmSendRecord.certificateNumber}
              </span>{' '}
              atas nama{' '}
              <span className="font-semibold text-slate-900">
                {confirmSendRecord.recipientName}
              </span>{' '}
              ke alamat email{' '}
              <span className="font-semibold text-slate-900">
                {confirmSendRecord.recipientEmail}
              </span>
              ?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmSendRecord(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleSendRowEmail(confirmSendRecord)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#162D4C] rounded-lg hover:bg-[#1e3d66] cursor-pointer"
              >
                Kirim Sekarang
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Hapus Catatan Sertifikat?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tindakan ini akan menghapus catatan sertifikat{' '}
              <span className="font-mono font-semibold text-slate-900">
                {confirmDeleteRecord.certificateNumber}
              </span>{' '}
              ({confirmDeleteRecord.recipientName}) secara permanen dari dasbor pemantauan.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteRecord(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteRecord(confirmDeleteRecord)}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}

      {exportDraft && (
        <div
          aria-hidden="true"
          style={{ position: 'fixed', left: '-9999px', top: 0, pointerEvents: 'none' }}
        >
          <CertificateCanvas draft={exportDraft} containerRef={exportRef} />
        </div>
      )}
    </div>
  );
}
