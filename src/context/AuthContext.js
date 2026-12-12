import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';

const AuthContext = createContext(null);

// Modul demo: intră în aplicație fără cont Firebase, ca să poți testa (ex. harta).
// Disponibil doar în development sau dacă EXPO_PUBLIC_DEMO_MODE=1 (vezi .env.example).
// Utilizatorul demo nu există în Firebase; datele lui stau doar local.
export const DEMO_ENABLED = __DEV__ || process.env.EXPO_PUBLIC_DEMO_MODE === '1';

const DEMO_USER = { uid: 'demo', email: 'demo@nibiru.local', displayName: 'Demo', isDemo: true };

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(undefined); // undefined = se încarcă
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setFirebaseUser);
    return unsub;
  }, []);

  const user = demo && DEMO_ENABLED ? DEMO_USER : firebaseUser;
  const value = {
    user,
    demoEnabled: DEMO_ENABLED,
    enterDemo: () => DEMO_ENABLED && setDemo(true),
    exitDemo: () => setDemo(false),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
