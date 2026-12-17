import { FirebaseApp, initializeApp } from 'firebase/app';
import { Auth, GoogleAuthProvider, User, getAuth, signInWithPopup, signOut } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

interface FirebaseResolvedConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
}

const resolvedConfig: FirebaseResolvedConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || appletConfig.apiKey || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || appletConfig.authDomain || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || appletConfig.projectId || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || appletConfig.storageBucket || '',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || appletConfig.messagingSenderId || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || appletConfig.appId || '',
  firestoreDatabaseId:
    import.meta.env.VITE_FIREBASE_DATABASE_ID || appletConfig.firestoreDatabaseId || '(default)',
};

export const isFirebaseConfigured = Boolean(
  resolvedConfig.apiKey && resolvedConfig.projectId && resolvedConfig.appId
);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp({
    apiKey: resolvedConfig.apiKey,
    authDomain: resolvedConfig.authDomain,
    projectId: resolvedConfig.projectId,
    storageBucket: resolvedConfig.storageBucket,
    messagingSenderId: resolvedConfig.messagingSenderId,
    appId: resolvedConfig.appId,
  });
  authInstance = getAuth(app);
  dbInstance =
    resolvedConfig.firestoreDatabaseId && resolvedConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
      : getFirestore(app);
}

export const auth = authInstance;
export const db = dbInstance;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: { providerId?: string | null; email?: string | null }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const u = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function getStandaloneBrowserUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function normalizeLocalhostIfNeeded(): boolean {
  if (typeof window === 'undefined') return false;
  const currentUrl = new URL(window.location.href);
  if (currentUrl.hostname === '127.0.0.1') {
    currentUrl.hostname = 'localhost';
    window.location.replace(currentUrl.toString());
    return true;
  }
  return false;
}

export function isEmbeddedIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export interface SignInOutcome {
  ok: boolean;
  user?: User;
  needsStandaloneBrowser?: boolean;
  errorMessage?: string;
}

export async function signInWithGoogle(): Promise<SignInOutcome> {
  if (!auth) {
    return {
      ok: false,
      errorMessage: 'Layanan autentikasi belum dikonfigurasi.',
    };
  }

  if (normalizeLocalhostIfNeeded()) {
    return { ok: false };
  }

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const credential = await signInWithPopup(auth, provider);
    return { ok: true, user: credential.user };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : '';

    const popupFallbackCodes = new Set([
      'auth/popup-blocked',
      'auth/popup-closed-by-user',
      'auth/cancelled-popup-request',
      'auth/unauthorized-domain',
    ]);

    if (isEmbeddedIframe() || popupFallbackCodes.has(code)) {
      return {
        ok: false,
        needsStandaloneBrowser: true,
        errorMessage:
          code === 'auth/unauthorized-domain'
            ? 'Domain halaman ini belum terdaftar di daftar domain login, atau silakan buka langsung di tab browser penuh.'
            : 'Jendela login tertahan oleh pratinjau browser. Silakan buka di tab browser penuh untuk masuk.',
      };
    }

    return {
      ok: false,
      errorMessage:
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Silakan coba lagi.',
    };
  }
}

export async function signOutGoogle(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}
