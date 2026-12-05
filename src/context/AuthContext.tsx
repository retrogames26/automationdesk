import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  ADMIN_EMAIL_DOMAIN,
  auth,
  BOOTSTRAP_OWNER_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { AdminUser, UserProfile } from '../types/smarthome';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  adminProfile: AdminUser | null;
  isAdmin: boolean;
  registerCustomer: (params: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<void>;
  loginCustomer: (email: string, password: string) => Promise<void>;
  loginCustomerWithGoogle: () => Promise<void>;
  updateCustomerProfile: (params: { name: string; phone: string }) => Promise<void>;
  loginAdmin: (usernameOrEmail: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfiles: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getAuthErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  if (err instanceof Error) {
    const match = err.message.match(/auth\/[a-z0-9-]+/i);
    if (match) return match[0].toLowerCase();
  }
  return '';
}

function formatGoogleAuthError(err: unknown): Error {
  const code = getAuthErrorCode(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return new Error(
        `Google Sign-In is blocked for "${host}". Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains.`
      );
    case 'auth/operation-not-allowed':
      return new Error(
        'Google Sign-In is disabled in Firebase. Enable Google under Firebase Console -> Authentication -> Sign-in method (and set a support email).'
      );
    case 'auth/popup-blocked':
      return new Error(
        `The Google Sign-In popup was blocked by your browser. Please allow popups for "${host}" or open the app in a full browser tab and try again.`
      );
    case 'auth/popup-closed-by-user':
      return new Error('Google Sign-In popup was closed before sign-in completed.');
    case 'auth/cancelled-popup-request':
      return new Error('Another sign-in popup was already open. Please click Continue with Google once.');
    case 'auth/account-exists-with-different-credential':
      return new Error(
        'An account with this email already exists using Email & Password. Please sign in with your password instead.'
      );
    case 'auth/network-request-failed':
      return new Error('Network error while connecting to Google Sign-In. Check your internet connection and try again.');
    case 'auth/internal-error':
      return new Error(
        'Firebase returned an internal error during Google Sign-In. Verify your Google provider & Support Email in Firebase Console -> Authentication -> Sign-in method.'
      );
    default:
      return err instanceof Error ? err : new Error('Google Sign-In failed.');
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUser | null>(null);

  const loadProfiles = async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUserProfile(null);
      setAdminProfile(null);
      return;
    }

    // Check customer profile
    try {
      const userSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (userSnap.exists()) {
        setUserProfile(userSnap.data() as UserProfile);
      } else {
        setUserProfile(null);
      }
    } catch {
      setUserProfile(null);
    }

    // Check admin record
    try {
      const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
      if (adminSnap.exists()) {
        const data = adminSnap.data() as AdminUser;
        setAdminProfile(data.active ? data : null);
      } else if (
        firebaseUser.email === BOOTSTRAP_OWNER_EMAIL &&
        firebaseUser.emailVerified
      ) {
        setAdminProfile({
          uid: firebaseUser.uid,
          username: 'owner',
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || 'Administrator',
          role: 'super_admin',
          active: true,
        });
      } else {
        setAdminProfile(null);
      }
    } catch {
      if (
        firebaseUser.email === BOOTSTRAP_OWNER_EMAIL &&
        firebaseUser.emailVerified
      ) {
        setAdminProfile({
          uid: firebaseUser.uid,
          username: 'owner',
          email: firebaseUser.email,
          displayName: firebaseUser.displayName || 'Administrator',
          role: 'super_admin',
          active: true,
        });
      } else {
        setAdminProfile(null);
      }
    }
  };

  const ensureCustomerProfile = async (firebaseUser: User) => {
    const profileRef = doc(db, 'users', firebaseUser.uid);
    let exists = false;
    try {
      const snap = await getDoc(profileRef);
      exists = snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
    }
    if (!exists) {
      const fallbackName =
        firebaseUser.displayName?.trim() ||
        firebaseUser.email?.split('@')[0] ||
        'Customer';
      const safeEmail = (
        firebaseUser.email?.trim() || `${firebaseUser.uid}@google.user`
      ).slice(0, 150);
      const profile: UserProfile = {
        uid: firebaseUser.uid,
        name: fallbackName.slice(0, 100),
        email: safeEmail,
        phone: (firebaseUser.phoneNumber || '').slice(0, 30),
        role: 'customer',
      };
      try {
        await setDoc(profileRef, {
          ...profile,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setUserProfile(profile);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `users/${firebaseUser.uid}`);
      }
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        const redirectResult = await getRedirectResult(auth);
        if (redirectResult?.user) {
          await ensureCustomerProfile(redirectResult.user);
        }
      } catch (error) {
        console.error('Google redirect sign-in check failed:', error);
      }
    })();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await loadProfiles(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const registerCustomer = async ({
    name,
    phone,
    email,
    password,
  }: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });

    const profile: UserProfile = {
      uid: cred.user.uid,
      name: name.trim().slice(0, 100),
      email: email.trim().slice(0, 150),
      phone: phone.trim().slice(0, 30),
      role: 'customer',
    };

    try {
      await setDoc(doc(db, 'users', cred.user.uid), {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setUserProfile(profile);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${cred.user.uid}`);
    }
  };

  const loginCustomer = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureCustomerProfile(cred.user);
    await loadProfiles(cred.user);
  };

  const loginCustomerWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    provider.setCustomParameters({ prompt: 'select_account' });

    let signedInUser: User | null = null;
    try {
      const cred = await signInWithPopup(auth, provider);
      signedInUser = cred.user;
    } catch (err) {
      const code = getAuthErrorCode(err);
      const isTopWindow = typeof window !== 'undefined' && window.self === window.top;
      if (
        isTopWindow &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        await signInWithRedirect(auth, provider);
        return;
      }
      throw formatGoogleAuthError(err);
    }

    if (signedInUser) {
      await ensureCustomerProfile(signedInUser);
      await loadProfiles(signedInUser);
    }
  };

  const updateCustomerProfile = async ({ name, phone }: { name: string; phone: string }) => {
    if (!user) throw new Error('Must be signed in.');
    const path = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: name.trim().slice(0, 100),
        phone: phone.trim().slice(0, 30),
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) =>
        prev
          ? { ...prev, name: name.trim().slice(0, 100), phone: phone.trim().slice(0, 30) }
          : null
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const loginAdmin = async (usernameOrEmail: string, password: string) => {
    const cleanInput = usernameOrEmail.trim();
    const resolvedEmail = cleanInput.includes('@')
      ? cleanInput
      : cleanInput.toLowerCase() === 'eshaan'
      ? BOOTSTRAP_OWNER_EMAIL
      : `${cleanInput}@${ADMIN_EMAIL_DOMAIN}`;

    const cred = await signInWithEmailAndPassword(auth, resolvedEmail, password);
    const adminSnap = await getDoc(doc(db, 'admins', cred.user.uid));
    const isBootstrapEmail = cred.user.email === BOOTSTRAP_OWNER_EMAIL;
    const isVerifiedBootstrap = isBootstrapEmail && cred.user.emailVerified;

    if (!adminSnap.exists() && isBootstrapEmail && !cred.user.emailVerified) {
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Ignore rate-limit errors if verification email was already sent
      }
      await signOut(auth);
      throw new Error(
        `Verification email sent to ${BOOTSTRAP_OWNER_EMAIL}. Please click the verification link in your inbox, then sign in again.`
      );
    }

    if (!adminSnap.exists() && !isVerifiedBootstrap) {
      await signOut(auth);
      throw new Error(
        'Access denied. This account is not registered as an active SmartHome Desk administrator.'
      );
    }

    if (!adminSnap.exists() && isVerifiedBootstrap) {
      try {
        await setDoc(doc(db, 'admins', cred.user.uid), {
          uid: cred.user.uid,
          username: 'eshaan',
          email: cred.user.email || BOOTSTRAP_OWNER_EMAIL,
          displayName: cred.user.displayName || 'Eshaan',
          role: 'super_admin',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `admins/${cred.user.uid}`);
      }
    }

    if (adminSnap.exists() && !(adminSnap.data() as AdminUser).active) {
      await signOut(auth);
      throw new Error('This administrator account is currently deactivated.');
    }

    await loadProfiles(cred.user);
  };

  const logout = async () => {
    await signOut(auth);
    setUserProfile(null);
    setAdminProfile(null);
  };

  const refreshProfiles = async () => {
    await loadProfiles(auth.currentUser);
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        userProfile,
        adminProfile,
        isAdmin: Boolean(adminProfile?.active),
        registerCustomer,
        loginCustomer,
        loginCustomerWithGoogle,
        updateCustomerProfile,
        loginAdmin,
        logout,
        refreshProfiles,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
