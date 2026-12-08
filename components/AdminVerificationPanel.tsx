'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { BOOTSTRAPPED_ADMIN_EMAIL, db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { UserAccount, UserRole } from '@/lib/types';
import { useAuth } from './AuthProvider';
import { GoogleMarkSvg } from './TopNav';

export function AdminVerificationPanel() {
  const { authReady, firebaseUser, userProfile, isAdmin, isVerified, isSigningIn, signIn } = useAuth();
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    if (!authReady || !firebaseUser || !isAdmin) return;
    setLoading(true);
    const path = 'users';
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      setUsersList(snap.docs.map((d) => d.data() as UserAccount));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    } finally {
      setLoading(false);
    }
  }, [authReady, firebaseUser, isAdmin]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) return;
    let active = true;
    const path = 'users';
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    getDocs(q)
      .then((snap) => {
        if (!active) return;
        setUsersList(snap.docs.map((d) => d.data() as UserAccount));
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
  }, [authReady, firebaseUser, isAdmin]);

  const handleUpdateUserRole = async (
    target: UserAccount,
    nextRole: UserRole,
    nextVerified: boolean
  ) => {
    if (!firebaseUser || !isAdmin) return;
    setUpdatingUid(target.uid);
    setMessage(null);
    const userPath = `users/${target.uid}`;

    try {
      const batch = writeBatch(db);
      const userRef = doc(db, 'users', target.uid);
      batch.update(userRef, {
        role: nextRole,
        verified: nextVerified,
        updatedAt: serverTimestamp(),
      });

      const adminRef = doc(db, 'admins', target.uid);
      if (nextRole === 'admin' && nextVerified) {
        batch.set(adminRef, {
          uid: target.uid,
          email: target.email,
          grantedBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
        });
      } else {
        batch.delete(adminRef);
      }

      await batch.commit();
      setUsersList((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? { ...u, role: nextRole, verified: nextVerified }
            : u
        )
      );
      setMessage(
        `Hak akses untuk ${target.displayName} (${target.email}) diperbarui menjadi ${
          nextVerified
            ? nextRole === 'admin'
              ? 'Admin'
              : 'Operator Terverifikasi'
            : 'Menunggu Verifikasi'
        }.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    } finally {
      setUpdatingUid(null);
    }
  };

  if (!firebaseUser) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center max-w-xl mx-auto my-8 space-y-4">
        <ShieldCheck className="w-8 h-8 text-[#162D4C] mx-auto" />
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Verifikasi Akses Portal Sertibogo
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Masuk dengan akun Google Anda untuk melihat status verifikasi akses tingkat tinggi atau mengelola persetujuan pengguna sebagai Admin.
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

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 my-4">
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-6 h-6 text-[#162D4C]" />
            <h1 className="font-serif text-2xl font-bold text-slate-900">
              Status Verifikasi Akun Anda
            </h1>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block">Akun Google</span>
              <span className="font-semibold text-slate-900">
                {firebaseUser.displayName} · {firebaseUser.email}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Tingkat Akses</span>
              {isVerified ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Operator Terverifikasi (Akses Tinggi Aktif)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                  <Clock className="w-4 h-4" />
                  Menunggu Verifikasi Admin
                </span>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed pt-2">
            Untuk menjaga keabsahan sertifikat resmi SD Bopkri Gondolayu, akun Google baru wajib diverifikasi oleh Admin ({BOOTSTRAPPED_ADMIN_EMAIL}) sebelum dapat menerbitkan sertifikat resmi ke dasbor dan mengirim email otomatis.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Kontrol Akses Tingkat Tinggi · Khusus Administrator
          </p>
          <h1 className="font-serif text-3xl font-bold text-slate-900 mt-1">
            Verifikasi Pengguna Google
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Setujui akun guru atau staf yang masuk dengan Google untuk memberikan akses penerbitan sertifikat resmi dan pengiriman email otomatis.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Segarkan Daftar
        </button>
      </div>

      {message && (
        <div className="p-4 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-4">
          <span className="font-medium">{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : usersList.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Belum ada pengguna terdaftar selain akun Anda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Nama Pengguna</th>
                  <th className="py-3 px-4">Email Google</th>
                  <th className="py-3 px-4">Status Verifikasi</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4 text-right">Aksi Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {usersList.map((u) => {
                  const isSelf = u.uid === userProfile?.uid;
                  const isRootAdmin = u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                  const busy = updatingUid === u.uid;

                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {u.displayName}
                        {isSelf && (
                          <span className="ml-2 text-[11px] font-normal text-slate-500">
                            (Anda)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{u.email}</td>
                      <td className="py-3 px-4">
                        {u.verified ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Terverifikasi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            Menunggu Verifikasi
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 capitalize">
                        {u.role === 'admin'
                          ? 'Administrator'
                          : u.role === 'operator'
                            ? 'Operator Terverifikasi'
                            : 'Tertunda'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isRootAdmin ? (
                          <span className="text-[11px] text-slate-500">Admin Utama Sistem</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            {(!u.verified || u.role !== 'operator') && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleUpdateUserRole(u, 'operator', true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#162D4C] rounded-md hover:bg-[#1e3d66] disabled:opacity-50 cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Verifikasi Operator
                              </button>
                            )}
                            {u.role !== 'admin' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleUpdateUserRole(u, 'admin', true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#162D4C] bg-white border border-[#162D4C] rounded-md hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Jadikan Admin
                              </button>
                            )}
                            {u.verified && !isSelf && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleUpdateUserRole(u, 'pending', false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-red-700 bg-white border border-red-200 rounded-md hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                Cabut
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
