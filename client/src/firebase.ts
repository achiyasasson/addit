import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';

const FIRST_PARTY_HOSTS = new Set(['addit-pro.addit-pro.workers.dev']);
const resolvedAuthDomain =
  typeof window !== 'undefined' && FIRST_PARTY_HOSTS.has(window.location.hostname)
    ? window.location.hostname
    : 'addit-pro-il.firebaseapp.com';

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD9xwER8_M4cREvDHree79o8DbkOe5-oLY',
  authDomain: resolvedAuthDomain,
  projectId: 'addit-pro-il',
  storageBucket: 'addit-pro-il.firebasestorage.app',
  messagingSenderId: '913030257712',
  appId: '1:913030257712:web:5a28d51330393a8391a1f5',
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
export const firebaseAuth = getAuth(app);

export async function consumeGoogleRedirectIdToken(): Promise<string | null> {
  try {
    const result = await getRedirectResult(firebaseAuth);
    if (!result?.user) return null;
    return await result.user.getIdToken();
  } catch {
    return null;
  }
}

export async function signInWithGoogle(): Promise<string | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const isMobile = typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const isFirstParty = typeof window !== 'undefined' && FIRST_PARTY_HOSTS.has(window.location.hostname);

  if (isMobile && isFirstParty) {
    await signInWithRedirect(firebaseAuth, provider);
    return null;
  }

  try {
    const result = await signInWithPopup(firebaseAuth, provider);
    return await result.user.getIdToken();
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(firebaseAuth, provider);
      return null;
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('חלון ההתחברות של Google נסגר לפני השלמת הכניסה.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('הדומיין הנוכחי עדיין לא מאושר בהגדרות Firebase Authentication.');
    }
    throw err;
  }
}

export async function signOutGoogle(): Promise<void> {
  try {
    await signOut(firebaseAuth);
  } catch {}
}
