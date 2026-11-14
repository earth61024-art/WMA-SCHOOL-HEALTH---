import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  getGoogleAccessToken,
  getGoogleSyncPrefs,
  googleSignIn,
  googleSignOut,
  GoogleSyncPrefs,
  initGoogleAuth,
  saveGoogleSyncPrefs,
  TARGET_GOOGLE_EMAIL,
} from '../services/googleWorkspaceService';
import { testFirestoreConnection } from '../services/firebaseClient';
import {
  FirestoreCounts,
  subscribeToFirestoreCollections,
} from '../services/firestoreSyncService';
import { dataService } from '../services/dataService';

interface GoogleWorkspaceContextValue {
  googleUser: User | null;
  accessToken: string | null;
  needsAuth: boolean;
  isSigningIn: boolean;
  authError: string | null;
  syncPrefs: GoogleSyncPrefs;
  isTargetEmailMatch: boolean;
  firestoreConnected: boolean;
  firestoreError: string | null;
  firestoreCounts: FirestoreCounts;
  isSyncingFirestore: boolean;
  lastFirestoreSyncAt: string | null;
  signIn: (loginHint?: string) => Promise<{ user: User; accessToken: string } | null>;
  signOut: () => Promise<void>;
  updateSyncPrefs: (partial: Partial<GoogleSyncPrefs>) => void;
  clearAuthError: () => void;
  syncAllToFirestore: () => Promise<number>;
}

const GoogleWorkspaceContext = createContext<GoogleWorkspaceContextValue | undefined>(undefined);

export const GoogleWorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncPrefs, setSyncPrefs] = useState<GoogleSyncPrefs>(() => getGoogleSyncPrefs());

  // Firebase Firestore State
  const [firestoreConnected, setFirestoreConnected] = useState<boolean>(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [firestoreCounts, setFirestoreCounts] = useState<FirestoreCounts>({
    students: 0,
    visits: 0,
    categories: 0,
    medicines: 0,
  });
  const [isSyncingFirestore, setIsSyncingFirestore] = useState<boolean>(false);
  const [lastFirestoreSyncAt, setLastFirestoreSyncAt] = useState<string | null>(null);

  // Validate Connection to Firestore on boot
  useEffect(() => {
    testFirestoreConnection().then((res) => {
      setFirestoreConnected(res.connected);
      setFirestoreError(res.error || null);
    });
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
        setNeedsAuth(false);
      },
      (user) => {
        setGoogleUser(user);
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  // Attach Firestore real-time listeners only when auth is ready and user is verified
  useEffect(() => {
    if (!googleUser || !googleUser.emailVerified) {
      setFirestoreCounts({ students: 0, visits: 0, categories: 0, medicines: 0 });
      return;
    }

    const unsub = subscribeToFirestoreCollections(googleUser, {
      onStudents: (items) => {
        dataService.applyFirestoreStudents(items);
        window.dispatchEvent(new CustomEvent('wma-firestore-sync'));
      },
      onVisits: (items) => {
        dataService.applyFirestoreVisits(items);
        window.dispatchEvent(new CustomEvent('wma-firestore-sync'));
      },
      onCategories: (items) => {
        dataService.applyFirestoreCategories(items);
      },
      onMedicines: (items) => {
        dataService.applyFirestoreMedicines(items);
      },
      onConfig: (configId, payload) => {
        dataService.applyFirestoreConfig(configId, payload);
      },
      onCountsChange: (counts) => {
        setFirestoreCounts(counts);
      },
    });

    return () => unsub();
  }, [googleUser]);

  const syncAllToFirestore = useCallback(async () => {
    setIsSyncingFirestore(true);
    try {
      const count = await dataService.syncAllLocalToFirestore();
      setLastFirestoreSyncAt(new Date().toISOString());
      return count;
    } finally {
      setIsSyncingFirestore(false);
    }
  }, []);

  const signIn = useCallback(async (loginHint: string = TARGET_GOOGLE_EMAIL) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleSignIn(loginHint);
      setGoogleUser(res.user);
      setAccessToken(res.accessToken);
      setNeedsAuth(false);
      return res;
    } catch (err: any) {
      const code = err?.code || '';
      let msg = err?.message || 'ไม่สามารถเข้าสู่ระบบ Google ได้';
      if (code === 'auth/popup-closed-by-user') {
        msg = 'หน้าต่างเข้าสู่ระบบ Google ถูกปิดก่อนดำเนินการเสร็จสิ้น';
      } else if (code === 'auth/popup-blocked') {
        msg = 'เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปแล้วลองใหม่อีกครั้ง';
      }
      setAuthError(msg);
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await googleSignOut();
    setGoogleUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
  }, []);

  const updateSyncPrefs = useCallback((partial: Partial<GoogleSyncPrefs>) => {
    const next = saveGoogleSyncPrefs(partial);
    setSyncPrefs(next);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  useEffect(() => {
    getGoogleAccessToken().then((t) => {
      if (t) setAccessToken(t);
    });
  }, []);

  const isTargetEmailMatch = Boolean(
    googleUser?.email && googleUser.email.toLowerCase() === TARGET_GOOGLE_EMAIL.toLowerCase()
  );

  return (
    <GoogleWorkspaceContext.Provider
      value={{
        googleUser,
        accessToken,
        needsAuth,
        isSigningIn,
        authError,
        syncPrefs,
        isTargetEmailMatch,
        firestoreConnected,
        firestoreError,
        firestoreCounts,
        isSyncingFirestore,
        lastFirestoreSyncAt,
        signIn,
        signOut,
        updateSyncPrefs,
        clearAuthError,
        syncAllToFirestore,
      }}
    >
      {children}
    </GoogleWorkspaceContext.Provider>
  );
};

export const useGoogleWorkspace = (): GoogleWorkspaceContextValue => {
  const ctx = useContext(GoogleWorkspaceContext);
  if (!ctx) {
    throw new Error('useGoogleWorkspace must be used within GoogleWorkspaceProvider');
  }
  return ctx;
};
