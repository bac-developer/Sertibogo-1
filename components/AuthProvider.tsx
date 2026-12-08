'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  authorizeGmailScope,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  getCachedGmailToken,
  logOut,
  signInWithGoogle,
} from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestoreErrors';
import { UserAccount } from '@/lib/types';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserAccount | null;
  gmailToken: string | null;
  isAdmin: boolean;
  isVerified: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  ensureGmailToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserAccount | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const syncUserDocument = useCallback(async (user: User): Promise<UserAccount | null> => {
    const userPath = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const isBootstrappedAdmin =
      user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data() as UserAccount;
        if (isBootstrappedAdmin && (!data.verified || data.role !== 'admin')) {
          const updated: UserAccount = {
            ...data,
            role: 'admin',
            verified: true,
          };
          await setDoc(
            userRef,
            {
              uid: data.uid,
              email: data.email,
              displayName: data.displayName,
              photoURL: data.photoURL,
              role: 'admin',
              verified: true,
              createdAt: data.createdAt,
              updatedAt: serverTimestamp(),
            },
            { merge: false }
          );
          return updated;
        }
        return data;
      }

      const newProfile: UserAccount = {
        uid: user.uid,
        email: (user.email || 'user@example.com').slice(0, 200),
        displayName: (user.displayName || user.email || 'Pengguna Google').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 500),
        role: isBootstrappedAdmin ? 'admin' : 'pending',
        verified: isBootstrappedAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await setDoc(userRef, newProfile);

      if (isBootstrappedAdmin) {
        const adminRef = doc(db, 'admins', user.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid: user.uid,
            email: newProfile.email,
            grantedBy: 'system_bootstrap',
            createdAt: serverTimestamp(),
          });
        }
      }

      return newProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setGmailToken(getCachedGmailToken());
      if (user) {
        try {
          const profile = await syncUserDocument(user);
          setUserProfile(profile);
          setAuthError(null);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Gagal memuat profil pengguna.');
        }
      } else {
        setUserProfile(null);
        setGmailToken(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [syncUserDocument]);

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { user, accessToken } = await signInWithGoogle();
      setGmailToken(accessToken);
      const profile = await syncUserDocument(user);
      setUserProfile(profile);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal masuk dengan akun Google.'
      );
    } finally {
      setIsSigningIn(false);
    }
  }, [syncUserDocument]);

  const signOutHandler = useCallback(async () => {
    await logOut();
    setUserProfile(null);
    setGmailToken(null);
  }, []);

  const ensureGmailToken = useCallback(async (): Promise<string | null> => {
    const existingToken = getCachedGmailToken();
    if (existingToken) {
      setGmailToken(existingToken);
      return existingToken;
    }
    const freshToken = await authorizeGmailScope();
    setGmailToken(freshToken);
    return freshToken;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    const profile = await syncUserDocument(firebaseUser);
    setUserProfile(profile);
  }, [firebaseUser, syncUserDocument]);

  const isBootstrappedAdmin = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );

  const isAdmin = Boolean(
    isBootstrappedAdmin || (userProfile?.verified && userProfile?.role === 'admin')
  );
  const isVerified = Boolean(
    isAdmin || (userProfile?.verified && userProfile?.role === 'operator')
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        gmailToken,
        isAdmin,
        isVerified,
        isSigningIn,
        authError,
        signIn,
        signOut: signOutHandler,
        ensureGmailToken,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}
