import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = se încarcă
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (next) => {
      setUser(next);
      if (next) setGuest(false);
    });
    return unsub;
  }, []);

  return <AuthContext.Provider value={{ user, guest, enterGuest: () => setGuest(true), exitGuest: () => setGuest(false) }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
