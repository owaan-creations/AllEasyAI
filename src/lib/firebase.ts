import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getDatabase, ref, get, set, update, remove, onValue, off } from "firebase/database";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBNmMJe6k9HTWlAVAtCobAJ2muRs1r_cmI",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "free-credits-5.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "free-credits-5",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "free-credits-5.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1070205657877",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1070205657877:web:b50ff75957846cd3fa7f1c",
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || "https://free-credits-5-default-rtdb.firebaseio.com",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getDatabase(app);

// RTDB helpers
export async function rtdbGet(path: string): Promise<any> {
  const snap = await get(ref(db, path));
  return snap.val();
}

export async function rtdbSet(path: string, value: any): Promise<void> {
  await set(ref(db, path), value);
}

export async function rtdbUpdate(path: string, value: any): Promise<void> {
  await update(ref(db, path), value);
}

export async function rtdbRemove(path: string): Promise<void> {
  await remove(ref(db, path));
}

export function rtdbOnValue(path: string, callback: (data: any) => void): () => void {
  const dbRef = ref(db, path);
  const unsubscribe = onValue(dbRef, (snap) => {
    callback(snap.val());
  });
  return () => off(dbRef, "value", unsubscribe as any);
}
