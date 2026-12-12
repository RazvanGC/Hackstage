import { initializeApp } from 'firebase/app';

// Firebase rămâne doar pentru servicii care nu au echivalent Supabase (ex: Analytics).
// Auth a migrat pe Supabase — vezi src/context/AuthContext.js și src/lib/supabase.js.
const firebaseConfig = {
  apiKey: 'AIzaSyDhuoetD9Jsnp3bN8hh88XIhg7R4U_mY5Y',
  authDomain: 'hackstage-913bc.firebaseapp.com',
  projectId: 'hackstage-913bc',
  storageBucket: 'hackstage-913bc.firebasestorage.app',
  messagingSenderId: '528835617065',
  appId: '1:528835617065:web:b12f0dcf01712de9999738',
};

export const firebaseApp = initializeApp(firebaseConfig);
