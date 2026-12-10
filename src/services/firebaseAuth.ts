/**
 * Firebase Authentication & Google Workspace Token Provider
 * معالج تسجيل الدخول بحساب Google وفق إرشادات Workspace Integration
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut as fbSignOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Reuse existing Firebase app instance if already initialized
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Configure Google Auth Provider with the authorized Workspace scopes
export const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.addScope('https://www.googleapis.com/auth/gmail.send');
provider.setCustomParameters({
  prompt: 'select_account',
});

// Flag to track sign-in progress
let isSigningIn = false;

// IN-MEMORY TOKEN CACHING (Mandatory: NEVER store in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;

/**
 * Initialize Firebase Auth listener
 */
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // If user is logged in from prior session without token in memory,
        // we keep the user state but signal that token acquisition or re-auth may be needed
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export type GoogleSignInResult =
  | { status: 'success'; user: User; accessToken: string }
  | { status: 'cancelled'; message: string }
  | { status: 'error'; code?: string; message: string };

/**
 * Google Sign In via Popup with Workspace scopes
 */
export const googleSignIn = async (): Promise<GoogleSignInResult> => {
  if (isSigningIn) {
    return {
      status: 'cancelled',
      message: 'نافذة تسجيل الدخول قيد الفتح بالفعل.',
    };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      return {
        status: 'error',
        message: 'لم يتم استلام رمز الوصول (Access Token) من Google. يرجى المحاولة مرة أخرى.',
      };
    }

    cachedAccessToken = credential.accessToken;
    return { status: 'success', user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    const code = error?.code as string | undefined;

    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return {
        status: 'cancelled',
        message: 'تم إغلاق نافذة تسجيل الدخول قبل إتمام الربط. يمكنك المحاولة مرة أخرى للمزامنة مع Google Sheets.',
      };
    }

    if (code === 'auth/popup-blocked') {
      return {
        status: 'error',
        code,
        message: 'حظر المتصفح النافذة المنبثقة لتسجيل الدخول. يرجى السماح بالنوافذ المنبثقة لهذا الموقع ثم المحاولة مجدداً.',
      };
    }

    if (code === 'auth/network-request-failed') {
      return {
        status: 'error',
        code,
        message: 'تعذر الاتصال بخدمات Google. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.',
      };
    }

    if (code === 'auth/unauthorized-domain') {
      return {
        status: 'error',
        code,
        message: 'النطاق الحالي غير مصرح له بتسجيل الدخول عبر Firebase. يرجى التحقق من إعدادات النطاقات المصرح بها.',
      };
    }

    return {
      status: 'error',
      code,
      message: 'تعذر إتمام تسجيل الدخول بحساب Google. يرجى إعادة المحاولة.',
    };
  } finally {
    isSigningIn = false;
  }
};

/**
 * Get the cached access token in memory
 */
export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

/**
 * Retrieve a fresh Firebase ID token for the currently signed-in user.
 * Never persisted to localStorage or sessionStorage.
 */
export const getFirebaseIdToken = async (forceRefresh = false): Promise<string | null> => {
  const currentUser = auth.currentUser;
  if (!currentUser) return null;
  try {
    return await currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
};

/**
 * Log out and clear memory cache
 */
export const logout = async (): Promise<void> => {
  await fbSignOut(auth);
  cachedAccessToken = null;
};
