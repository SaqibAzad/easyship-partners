'use client';

import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { getFirebaseAuth } from '@/lib/firebase';

const AuthContext = createContext({});
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const registeringRef = useRef(false);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const auth = await getFirebaseAuth();
        if (!auth) { setLoading(false); return; }
        const { onAuthStateChanged } = await import('firebase/auth');
        onAuthStateChanged(auth, (firebaseUser) => {
          if (registeringRef.current) return;
          if (firebaseUser) {
            setUser({
              email: firebaseUser.email,
              uid: firebaseUser.uid,
              displayName: firebaseUser.displayName,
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

  const getToken = async () => {
    const auth = await getFirebaseAuth();
    if (!auth?.currentUser) return null;
    return auth.currentUser.getIdToken();
  };

  const login = async (email, password) => {
    try {
      const auth = await getFirebaseAuth();
      const { signInWithEmailAndPassword } = await import('firebase/auth');
      await signInWithEmailAndPassword(auth, email, password);
      return { success: true };
    } catch (error) {
      let message = 'Login failed. Please try again.';
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') message = 'Invalid email or password.';
      if (error.code === 'auth/user-not-found') message = 'No account found with this email.';
      if (error.code === 'auth/invalid-email') message = 'Invalid email address.';
      if (error.code === 'auth/too-many-requests') message = 'Too many attempts. Please try again later.';
      return { success: false, error: message };
    }
  };

  const register = async (email, password, businessName) => {
    let newUser = null;
    registeringRef.current = true;
    try {
      const auth = await getFirebaseAuth();
      const { createUserWithEmailAndPassword, updateProfile, deleteUser } = await import('firebase/auth');
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      newUser = credential.user;
      await updateProfile(newUser, { displayName: businessName });

      const token = await newUser.getIdToken();
      const res = await fetch('/api/create-partner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, name: businessName, email }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        await deleteUser(newUser);
        registeringRef.current = false;
        return { success: false, error: err.error || 'Failed to create account. Please try again.' };
      }

      setUser({ email: newUser.email, uid: newUser.uid, displayName: newUser.displayName });
      registeringRef.current = false;
      return { success: true };
    } catch (error) {
      if (newUser) {
        try { const { deleteUser } = await import('firebase/auth'); await deleteUser(newUser); } catch {}
      }
      registeringRef.current = false;
      let message = 'Registration failed. Please try again.';
      if (error.code === 'auth/email-already-in-use') message = 'An account with this email already exists.';
      if (error.code === 'auth/weak-password') message = 'Password must be at least 6 characters.';
      if (error.code === 'auth/invalid-email') message = 'Invalid email address.';
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      const auth = await getFirebaseAuth();
      const { signOut } = await import('firebase/auth');
      await signOut(auth);
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, getToken }}>
      {children}
    </AuthContext.Provider>
  );
}
