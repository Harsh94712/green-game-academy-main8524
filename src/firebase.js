import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBWaccNyjRgnfB77TOse538I32bR2T5C50",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "learnville-3b3bf.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "learnville-3b3bf",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "learnville-3b3bf.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "396325398530",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:396325398530:web:d485de596fc4d012fd5f1b",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-FPNBHYDEGD"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const analytics = getAnalytics(app);

// Connect to emulators in development
if (import.meta.env.DEV) {
  import('firebase/auth').then(({ connectAuthEmulator }) => {
    try {
      connectAuthEmulator(auth, 'http://localhost:9099');
    } catch (error) {
      // Emulator already connected
    }
  });
  
  import('firebase/firestore').then(({ connectFirestoreEmulator }) => {
    try {
      connectFirestoreEmulator(db, 'localhost', 8080);
    } catch (error) {
      // Emulator already connected
    }
  });
}

export { app, auth, db, analytics };