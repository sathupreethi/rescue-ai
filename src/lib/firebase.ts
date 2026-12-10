import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

// In-memory demo session token (never stored in localStorage/sessionStorage)
let memoryDemoToken: string | null = null;

export function setDemoToken(token: string | null): void {
  memoryDemoToken = token;
}

export function getDemoToken(): string | null {
  return memoryDemoToken;
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = async () => {
  memoryDemoToken = null;
  if (auth.currentUser) {
    await signOut(auth);
  }
};
export { onAuthStateChanged, type User };

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  let token = memoryDemoToken;
  if (!token) {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) {
      throw new Error('User must be signed in.');
    }
    token = await user.getIdToken();
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
