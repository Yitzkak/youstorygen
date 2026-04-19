import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDaG-3hYIlMUpIV3fKJTEpPuQsbJy_u0LA",
  authDomain: "youstorygen.firebaseapp.com",
  projectId: "youstorygen",
  storageBucket: "youstorygen.firebasestorage.app",
  messagingSenderId: "813073005771",
  appId: "1:813073005771:web:46082b6c6bffbc258bef4e",
  measurementId: "G-GXJ6D16Z4P"
};

// Prevent re-initialization in Next.js hot reload
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
