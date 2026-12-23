import {initializeApp, getApps, getApp, type FirebaseApp} from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';

export const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyCco_LokN8fApqxC-v666SBp_YBC5qFKn4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'gen-lang-client-0613019690.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'gen-lang-client-0613019690',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'gen-lang-client-0613019690.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '165305482082',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:165305482082:android:cd2220fe1bb4d9ed284a3b',
};

export const FIRESTORE_DATABASE_ID =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || 'ai-studio-android-old-5741e401-e12a-4c07-a663-6207dc38618e';

export const MASTER_ADMIN_EMAIL = 'abdelrhmanelsayedsmv@gmail.com';

const app: FirebaseApp = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);

let dbInstance: Firestore;
try {
  // experimentalAutoDetectLongPolling prevents Firestore hangs in iframes, proxies, and strict networks
  dbInstance = initializeFirestore(
    app,
    {
      experimentalAutoDetectLongPolling: true,
    },
    FIRESTORE_DATABASE_ID,
  );
} catch {
  dbInstance = getFirestore(app, FIRESTORE_DATABASE_ID);
}

export const firebaseApp = app;
export const auth: Auth = getAuth(app);
export const db: Firestore = dbInstance;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return firebaseSignOut(auth);
}
