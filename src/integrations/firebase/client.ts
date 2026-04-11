import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAuth } from 'firebase/auth';

// 🔐 Safe ENV access (works in dev + production)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
};

// 🧠 Debug (safe - won’t crash app)
if (!firebaseConfig.apiKey) {
  console.warn("⚠️ Firebase ENV not loaded. Check .env and rebuild project.");
}

// 🔁 Prevent multiple Firebase initializations (VERY IMPORTANT)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// 🔌 Initialize services
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

// 🧪 Optional debug logs
console.log("🔥 Firebase initialized:", firebaseConfig.projectId);

export default app;
