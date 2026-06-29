import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyBNmMJe6k9HTWlAVAtCobAJ2muRs1r_cmI",
  authDomain: "free-credits-5.firebaseapp.com",
  projectId: "free-credits-5",
  storageBucket: "free-credits-5.firebasestorage.app",
  messagingSenderId: "1070205657877",
  appId: "1:1070205657877:web:b50ff75957846cd3fa7f1c",
  databaseURL: "https://free-credits-5-default-rtdb.firebaseio.com",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const database = getDatabase(app);
export const googleProvider = new GoogleAuthProvider();

export { signInWithPopup, signOut, onAuthStateChanged };
