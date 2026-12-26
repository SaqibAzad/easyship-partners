// Sign-in for EasyShip staff (Accounts) on the portal.
//
// Staff use the same logins as the rider app, which live in Firebase project
// `easyshipprod`, not in the clients' project. This is a second, separate
// Firebase app, so a staff session never mixes with a client session.
// (Firebase web config is public by design; access is checked by the API.)
const staffConfig = {
  apiKey: 'AIzaSyDUYdxf6qBlP7zFBELavRbLb3OnOPz5F58',
  authDomain: 'easyshipprod.firebaseapp.com',
  projectId: 'easyshipprod',
  storageBucket: 'easyshipprod.firebasestorage.app',
  messagingSenderId: '619022684434',
  appId: '1:619022684434:web:442cbfd6dfdc64fb2d63cb',
};

let staffAuth = null;

export const getStaffAuth = async () => {
  if (typeof window === 'undefined') return null;
  if (staffAuth) return staffAuth;
  const { initializeApp, getApps } = await import('firebase/app');
  const { getAuth } = await import('firebase/auth');
  const app = getApps().find((a) => a.name === 'staff') || initializeApp(staffConfig, 'staff');
  staffAuth = getAuth(app);
  return staffAuth;
};

export const staffSignIn = async (email, password) => {
  const auth = await getStaffAuth();
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  return signInWithEmailAndPassword(auth, email.trim(), password);
};

export const staffSignOut = async () => {
  const auth = await getStaffAuth();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
};

export const onStaffChange = async (callback) => {
  const auth = await getStaffAuth();
  const { onAuthStateChanged } = await import('firebase/auth');
  return onAuthStateChanged(auth, callback);
};

/** Calls the EasyShip API as the signed-in staff member, through /api/staff. */
export const staffApi = async (path, { method = 'GET', body } = {}) => {
  const auth = await getStaffAuth();
  const user = auth?.currentUser;
  if (!user) throw new Error('Not signed in');
  const token = await user.getIdToken();
  const res = await fetch(`/api/staff/${path}`, {
    method,
    headers: { 'x-staff-token': token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data?.detail;
    const message = typeof d === 'string' ? d : d?.message || data?.error || `Error ${res.status}`;
    const err = new Error(message);
    err.status = res.status;
    err.detail = d;
    throw err;
  }
  return data;
};
