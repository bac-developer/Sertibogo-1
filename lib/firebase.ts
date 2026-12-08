'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  reauthenticateWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

const databaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-cdf578d2-e31f-4b51-ae4f-5c706bf7e7ab';

export const db = getFirestore(app, databaseId);
export const auth = getAuth(app);

// Basic provider for clean Google Sign-In (works for all users waiting for admin verification)
export const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({
  prompt: 'select_account',
});

// Elevated Gmail provider used when verified users authorize automated email sending
export const gmailGoogleProvider = new GoogleAuthProvider();
gmailGoogleProvider.addScope('https://www.googleapis.com/auth/gmail.send');
gmailGoogleProvider.setCustomParameters({
  prompt: 'consent',
});

let cachedGmailAccessToken: string | null = null;

if (typeof window !== 'undefined') {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedGmailAccessToken = null;
    }
  });
}

export async function testFirestoreConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Koneksi Firestore offline. Periksa konfigurasi Firebase.');
    }
  }
}

if (typeof window !== 'undefined') {
  testFirestoreConnection();
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error);

  if (code === 'auth/popup-blocked') {
    return 'Jendela pop-up login Google diblokir oleh browser atau iframe pratinjau. Izinkan pop-up untuk situs ini atau buka portal di tab baru, lalu coba Masuk dengan Google lagi.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Jendela login Google ditutup sebelum selesai. Silakan klik Masuk dengan Google lagi dan selesaikan pemilihan akun.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    return `Domain (${host}) belum diizinkan pada pengaturan Authorized Domains di Firebase Authentication.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Metode login Google belum diaktifkan di Firebase Authentication Console.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi jaringan ke layanan Google terputus. Periksa internet Anda dan coba lagi.';
  }
  if (code === 'auth/internal-error' || code === 'auth/web-storage-unsupported') {
    return 'Browser atau jendela pratinjau membatasi akses login Google. Coba buka portal ini di tab baru dan pastikan cookie pihak ketiga tidak diblokir.';
  }

  if (rawMessage.startsWith('{') && rawMessage.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(rawMessage) as { error?: string };
      if (parsed.error?.toLowerCase().includes('permission')) {
        return 'Akun Google terhubung, tetapi sinkronisasi profil pengguna ditolak oleh aturan keamanan database. Pastikan email akun Google Anda terverifikasi.';
      }
      return parsed.error || 'Terjadi kendala saat menyinkronkan profil pengguna.';
    } catch {
      return 'Terjadi kendala saat menyinkronkan profil pengguna ke database.';
    }
  }

  return rawMessage || 'Gagal masuk dengan akun Google.';
}

export async function signInWithGoogle(): Promise<{
  user: User;
}> {
  const result = await signInWithPopup(auth, basicGoogleProvider);
  return {
    user: result.user,
  };
}

export async function authorizeGmailScope(): Promise<string | null> {
  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, gmailGoogleProvider)
    : await signInWithPopup(auth, gmailGoogleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedGmailAccessToken = credential.accessToken;
  }
  return cachedGmailAccessToken;
}

export function clearCachedGmailToken(): void {
  cachedGmailAccessToken = null;
}

export function getCachedGmailToken(): string | null {
  return cachedGmailAccessToken;
}

export async function logOut(): Promise<void> {
  cachedGmailAccessToken = null;
  await signOut(auth);
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ppdb.sdbogota@gmail.com';
