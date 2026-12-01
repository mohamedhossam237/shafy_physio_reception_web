import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore } from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
function initializePersistentAuth() {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch (error) {
    if (error.code !== 'auth/already-initialized') throw error;
    return getAuth(app);
  }
}

export const auth = initializePersistentAuth();
// React Native has no reliable streaming fetch, so Firestore's default WebChannel
// connection can stall forever. Long polling works on every Android/iOS network.
function initializeNativeFirestore() {
  try {
    return initializeFirestore(app, { experimentalForceLongPolling: true });
  } catch {
    return getFirestore(app);
  }
}

export const db = initializeNativeFirestore();
export default app;
