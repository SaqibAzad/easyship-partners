'use client';

// ============================================
// AUTH CONTEXT
// ============================================
// Manages authentication state across the app
// Uses lazy-loaded Firebase to avoid SSR issues
// ============================================

import { createContext, useContext, useState, useEffect } from 'react';
import { DUMMY_CREDENTIALS, isFirebaseConfigured, getFirebaseAuth } from '@/lib/firebase';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // ============================================
  // CHECK AUTH STATE ON MOUNT
  // ============================================
  useEffect(() => {
    const initAuth = async () => {
      // Check for dummy login first
      const dummyLoggedIn = localStorage.getItem('dummyLoggedIn');
      if (dummyLoggedIn === 'true') {
        const email = localStorage.getItem('dummyEmail');
        setUser({ email, isDummy: true });
        setLoading(false);
        return;
      }

      // If Firebase not configured, stop loading
      if (!isFirebaseConfigured()) {
        setLoading(false);
        return;
      }

      // Try to initialize Firebase and listen for auth changes
      try {
        const auth = await getFirebaseAuth();
        if (!auth) {
          setLoading(false);
          return;
        }

        // Dynamically import onAuthStateChanged
        const { onAuthStateChanged } = await import('firebase/auth');
        
        onAuthStateChanged(auth, (firebaseUser) => {
          if (firebaseUser) {
            setUser({
              email: firebaseUser.email,
              uid: firebaseUser.uid,
              displayName: firebaseUser.displayName,
              isDummy: false
            });
          } else {
            setUser(null);
          }
          setLoading(false);
        });
      } catch (error) {
        console.error('Auth init error:', error);
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  // ============================================
  // LOGIN WITH EMAIL/PASSWORD
  // ============================================
  const login = async (email, password) => {
    // Check dummy credentials first
    if (email === DUMMY_CREDENTIALS.email && password === DUMMY_CREDENTIALS.password) {
      localStorage.setItem('dummyLoggedIn', 'true');
      localStorage.setItem('dummyEmail', email);
      setUser({ email, isDummy: true });
      return { success: true };
    }

    // If Firebase not configured
    if (!isFirebaseConfigured()) {
      return { success: false, error: 'Invalid credentials. Firebase not configured.' };
    }

    try {
      const auth = await getFirebaseAuth();
      if (!auth) {
        return { success: false, error: 'Firebase not available.' };
      }

      const { signInWithEmailAndPassword } = await import('firebase/auth');
      await signInWithEmailAndPassword(auth, email, password);
      return { success: true };
    } catch (error) {
      let message = error.message;
      if (error.code === 'auth/wrong-password') message = 'Incorrect password.';
      if (error.code === 'auth/user-not-found') message = 'No account found with this email.';
      if (error.code === 'auth/invalid-email') message = 'Invalid email address.';
      if (error.code === 'auth/invalid-credential') message = 'Invalid credentials.';
      return { success: false, error: message };
    }
  };

  // ============================================
  // REGISTER NEW ACCOUNT
  // ============================================
  const register = async (email, password) => {
    if (!isFirebaseConfigured()) {
      return { success: false, error: 'Firebase not configured. Cannot create account.' };
    }

    try {
      const auth = await getFirebaseAuth();
      if (!auth) {
        return { success: false, error: 'Firebase not available.' };
      }

      const { createUserWithEmailAndPassword } = await import('firebase/auth');
      await createUserWithEmailAndPassword(auth, email, password);
      return { success: true };
    } catch (error) {
      let message = error.message;
      if (error.code === 'auth/email-already-in-use') message = 'Email already in use.';
      if (error.code === 'auth/weak-password') message = 'Password should be at least 6 characters.';
      return { success: false, error: message };
    }
  };

  // ============================================
  // LOGIN WITH GOOGLE
  // ============================================
  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured()) {
      return { success: false, error: 'Google sign-in unavailable. Firebase not configured.' };
    }

    try {
      const auth = await getFirebaseAuth();
      if (!auth) {
        return { success: false, error: 'Firebase not available.' };
      }

      const { signInWithPopup, GoogleAuthProvider } = await import('firebase/auth');
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      return { success: true };
    } catch (error) {
      if (error.code === 'auth/popup-closed-by-user') {
        return { success: false, error: null };
      }
      return { success: false, error: 'Google sign-in failed.' };
    }
  };

  // ============================================
  // LOGOUT
  // ============================================
  const logout = async () => {
    // Handle dummy logout
    if (user?.isDummy) {
      localStorage.removeItem('dummyLoggedIn');
      localStorage.removeItem('dummyEmail');
      setUser(null);
      return;
    }

    try {
      const auth = await getFirebaseAuth();
      if (auth) {
        const { signOut } = await import('firebase/auth');
        await signOut(auth);
      }
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const value = {
    user,
    loading,
    login,
    register,
    loginWithGoogle,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
