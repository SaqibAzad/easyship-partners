const firebaseConfig = {
  apiKey: "AIzaSyBPJ23GFohg4RrGUe6rIcMAZvGkU07qvC4",
  authDomain: "easyshipclients.firebaseapp.com",
  projectId: "easyshipclients",
  storageBucket: "easyshipclients.firebasestorage.app",
  messagingSenderId: "82870609314",
  appId: "1:82870609314:web:52149d414ae7ad932efefb",
};

export const FIREBASE_API_KEY = firebaseConfig.apiKey;
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export const isFirebaseConfigured = () => !!(firebaseConfig.apiKey && firebaseConfig.projectId);

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;

export const getFirebaseApp = async () => {
  if (typeof window === 'undefined') return null;
  if (firebaseApp) return firebaseApp;
  const { initializeApp, getApps } = await import('firebase/app');
  firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  return firebaseApp;
};

export const getFirebaseAuth = async () => {
  if (typeof window === 'undefined') return null;
  if (firebaseAuth) return firebaseAuth;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getAuth } = await import('firebase/auth');
  firebaseAuth = getAuth(app);
  return firebaseAuth;
};

export const getFirebaseDb = async () => {
  if (typeof window === 'undefined') return null;
  if (firebaseDb) return firebaseDb;
  const app = await getFirebaseApp();
  if (!app) return null;
  const { getFirestore } = await import('firebase/firestore');
  firebaseDb = getFirestore(app);
  return firebaseDb;
};
