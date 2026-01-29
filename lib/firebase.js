// ============================================
// FIREBASE CONFIGURATION (Lazy loaded)
// ============================================

// ============================================
// DUMMY CREDENTIALS (Remove after Firebase setup)
// ============================================
export const DUMMY_CREDENTIALS = {
  email: 'Muhammad.saqib@markaz.app',
  password: 'Markaz2026'
};

// Firebase config - hardcoded for now
// TODO: Move to environment variables for production
const firebaseConfig = {
  apiKey: "AIzaSyBPJ23GFohg4RrGUe6rIcMAZvGkU07qvC4",
  authDomain: "easyshipclients.firebaseapp.com",
  projectId: "easyshipclients",
  storageBucket: "easyshipclients.firebasestorage.app",
  messagingSenderId: "82870609314",
  appId: "1:82870609314:web:52149d414ae7ad932efefb",
  measurementId: "G-2DMJ5TBXPZ"
};

export const isFirebaseConfigured = () => {
  return !!(firebaseConfig.apiKey && firebaseConfig.projectId);
};

// Cache for Firebase instances
let firebaseApp = null;
let firebaseAuth = null;

// Lazy load Firebase and get auth instance
export const getFirebaseAuth = async () => {
  // Only run on client
  if (typeof window === 'undefined') return null;

  // Return null if not configured
  if (!isFirebaseConfigured()) return null;

  // Return cached auth if already initialized
  if (firebaseAuth) return firebaseAuth;

  try {
    // Dynamic imports - only loads Firebase when this function is called
    const { initializeApp, getApps } = await import('firebase/app');
    const { getAuth } = await import('firebase/auth');

    // Initialize app only once
    firebaseApp = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    firebaseAuth = getAuth(firebaseApp);

    console.log('🔥 Firebase initialized successfully');
    return firebaseAuth;
  } catch (error) {
    console.error('Firebase init error:', error);
    return null;
  }
};