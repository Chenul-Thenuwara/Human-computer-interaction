// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
  type User,
} from "firebase/auth";
import { getStorage } from "firebase/storage";
import { getFirestore, doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "mock_key",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "mock_domain",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "mock_project_id",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "mock_bucket",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "mock_sender_id",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "mock_app_id",
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "mock_measurement_id",
};

const isConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
if (!isConfigured) {
  console.warn("Firebase is not configured. Copy .env.example to .env.local and add your project's values.");
}

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Analytics (optional)
let analytics: Analytics | undefined;
const asksForPrivacy = () => navigator.doNotTrack === "1" || !!(navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl;
if (typeof window !== "undefined" && isConfigured && !asksForPrivacy()) {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}

// Auth
const auth = getAuth(app);
const storage = getStorage(app);
const db = getFirestore(app);

async function signIn(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

async function signUp(email: string, password: string) {
  return createUserWithEmailAndPassword(auth, email, password);
}

async function resetPassword(email: string) {
  return sendPasswordResetEmail(auth, email);
}

function signOut() {
  return firebaseSignOut(auth);
}

function onAuthChange(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

async function getUserProfile(uid: string): Promise<{ role: string | null; status: string } | null> {
  const userDoc = await getDoc(doc(db, "users", uid));
  if (!userDoc.exists()) return null;
  const { role, status } = userDoc.data();
  return { role: role ?? null, status: status ?? "active" };
}

async function getUserRole(uid: string): Promise<string | null> {
  return (await getUserProfile(uid))?.role ?? null;
}

const profilesBeingMade = new Map<string, Promise<void>>();

/**
 * Creates the person's profile unless they have one. New people are always customers.
 * Signing up and the sign-in listener both call this at once, so they share one attempt:
 * the second write would count as an update, which the database rules refuse.
 */
function createUserProfile(uid: string, email: string, displayName?: string): Promise<void> {
  const underway = profilesBeingMade.get(uid);
  if (underway) return underway;
  const attempt = writeUserProfile(uid, email, displayName).finally(() => profilesBeingMade.delete(uid));
  profilesBeingMade.set(uid, attempt);
  return attempt;
}

async function writeUserProfile(uid: string, email: string, displayName?: string) {
  const userRef = doc(db, "users", uid);
  const existing = await getDoc(userRef);
  if (!existing.exists()) {
    await setDoc(userRef, {
      uid,
      email,
      displayName: displayName ?? email.split("@")[0],
      role: "user",
      createdAt: serverTimestamp(),
    });
  }
}

/** Gives a new account the name the person typed. Their profile may already have been made with a name taken from the email. */
async function nameAccount(user: User, displayName: string) {
  await updateProfile(user, { displayName });
  await createUserProfile(user.uid, user.email ?? "", displayName);
  await updateDoc(doc(db, "users", user.uid), { displayName });
}

export { nameAccount, app, analytics, auth, storage, db, signIn, signUp, resetPassword, signOut, onAuthChange, signInWithGoogle, getUserProfile, getUserRole, createUserProfile };
export type { User };

