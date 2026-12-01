import { Alert, Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';

export function notify(message) {
  Alert.alert('شافي للاستقبال', message);
}

export function confirmAction(message) {
  return new Promise(resolve => {
    Alert.alert('تأكيد الإجراء', message, [
      { text: 'إلغاء', style: 'cancel', onPress: () => resolve(false) },
      { text: 'تأكيد', style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

export function copyText(text) {
  return Clipboard.setStringAsync(text);
}

export async function openWhatsApp(phone, text) {
  const query = `phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}`;
  try {
    await Linking.openURL(`whatsapp://send?${query}`);
  } catch {
    await Linking.openURL(`https://api.whatsapp.com/send?${query}`);
  }
}
