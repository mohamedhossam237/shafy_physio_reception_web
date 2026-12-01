// Mobile: remember the receptionist's resolved profile so the app can open straight
// away on the next launch while the account is refreshed from Firestore.
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'shafy.reception.profile.v1';

export async function readProfileCache(uid) {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    return cached?.uid === uid ? cached.profile : null;
  } catch {
    return null;
  }
}

export async function writeProfileCache(uid, profile) {
  try {
    // Only plain JSON data is kept (Firestore timestamps and the like are dropped).
    await AsyncStorage.setItem(KEY, JSON.stringify({ uid, profile, savedAt: Date.now() }));
  } catch {}
}

export async function clearProfileCache() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
}
