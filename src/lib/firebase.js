import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// TODO: Înlocuiește cu credențialele proiectului tău din Firebase Console
// Firebase Console → Project Settings → Your apps → SDK setup and configuration
const firebaseConfig = {
  apiKey: 'AIzaSyDhuoetD9Jsnp3bN8hh88XIhg7R4U_mY5Y',
  authDomain: 'hackstage-913bc.firebaseapp.com',
  projectId: 'hackstage-913bc',
  storageBucket: 'hackstage-913bc.firebasestorage.app',
  messagingSenderId: '528835617065',
  appId: '1:528835617065:web:b12f0dcf01712de9999738',
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
