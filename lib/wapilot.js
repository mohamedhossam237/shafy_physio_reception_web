import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';

import { WAPILOT_DEFAULT_INSTANCE_ID, WAPILOT_DEFAULT_TOKEN } from './wapilotDefaults';
import { openWhatsApp } from './receptionPlatform';

export { WAPILOT_DEFAULT_INSTANCE_ID, WAPILOT_DEFAULT_TOKEN };

export function formatPhoneNumber(phone, defaultCountryCode = '20') {
  let cleaned = String(phone || '').replace(/\D/g, '');
  if (cleaned.startsWith('0') && cleaned.length <= 11) {
    cleaned = defaultCountryCode + cleaned.substring(1);
  } else if (!cleaned.startsWith(defaultCountryCode) && cleaned.length <= 10) {
    cleaned = defaultCountryCode + cleaned;
  }
  return cleaned;
}

export function normalizeEgyptianPhone(phone) {
  if (!phone) return '';
  const str = String(phone);
  if (str.startsWith('ID-')) return str;
  let digits = str.trim().replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('20')) {
    return digits.length >= 12 ? '+' + digits : str;
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    digits = '20' + digits.slice(1);
  } else if (digits.length >= 10) {
    digits = '20' + digits;
  } else {
    return str;
  }
  return digits.length >= 12 ? '+' + digits : str;
}

export function normalizePhoneForWhatsApp(raw) {
  return normalizeEgyptianPhone(raw).replace('+', '');
}

export function formatChatId(id, defaultCountryCode = '20') {
  if (String(id).includes('@')) return id;
  const formattedPhone = formatPhoneNumber(id, defaultCountryCode);
  return `${formattedPhone}@c.us`;
}

export async function getGlobalWAPilotConfig() {
  try {
    const snap = await getDoc(doc(db, 'settings', 'wapilot'));
    if (snap.exists()) {
      const data = snap.data();
      return {
        instanceId: data?.instanceId || WAPILOT_DEFAULT_INSTANCE_ID,
        token: data?.token || WAPILOT_DEFAULT_TOKEN,
      };
    }
  } catch (err) {
    console.warn('Using fallback WAPilot config:', err);
  }
  return {
    instanceId: WAPILOT_DEFAULT_INSTANCE_ID,
    token: WAPILOT_DEFAULT_TOKEN,
  };
}

export async function sendWAPilotMessage(token, instanceId, phone, text, defaultCountryCode = '20') {
  const activeToken = token && token.trim() ? token.trim() : WAPILOT_DEFAULT_TOKEN;
  const activeInstanceId = instanceId ? instanceId.trim() : WAPILOT_DEFAULT_INSTANCE_ID;

  if (!activeToken || !activeInstanceId || !phone || !text) {
    return { success: false, message: 'Missing required parameters' };
  }

  const chatId = formatChatId(phone, defaultCountryCode);
  const url = `https://api.wapilot.net/api/v2/${activeInstanceId}/send-message`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        token: activeToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });

    const responseData = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        message: responseData.message || `API failed with status ${response.status}`,
        data: responseData,
      };
    }
    return { success: true, data: responseData };
  } catch (err) {
    return {
      success: false,
      message: err?.message || 'Network error calling WAPilot API',
    };
  }
}

export function buildBookingWhatsAppMessage({
  patientName,
  doctorName,
  centerName,
  date,
  time,
  bookingTypeLabel,
  packageName,
  totalCost,
}) {
  return (
    `مرحباً ${patientName || 'عميلنا العزيز'} 👋\n` +
    `تم تأكيد حجز موعدك في *${centerName || 'مركز شافي للتأهيل والعلاج الطبيعي'}*\n\n` +
    `👨‍⚕️ الأخصائي المعالج: *${doctorName || 'أخصائي المركز'}*\n` +
    `📋 نوع الحجز: *${packageName || bookingTypeLabel || 'جلسة علاج طبيعي'}*\n` +
    `📅 التاريخ: *${date || 'اليوم'}*\n` +
    `⏰ الموعد: *${time || '—'}*\n` +
    (Number(totalCost) > 0 ? `💳 القيمة: *${totalCost} ج.م*\n` : '') +
    `\nنتمنى لك دوام الصحة والعافية 🌿`
  );
}

export const WHATSAPP_STATUS_LABELS = {
  pending: 'قيد الانتظار',
  confirmed: 'مؤكد',
  arrived: 'تم تسجيل الوصول',
  in_progress: 'بدأت الجلسة',
  completed: 'تمت الجلسة',
  cancelled: 'ملغي',
};

// Statuses the patient is told about on WhatsApp (as in the Shafy assistant app).
export const WHATSAPP_NOTIFIED_STATUSES = ['confirmed', 'completed', 'cancelled'];

export function buildStatusWhatsAppMessage({ patientName, centerName, date, time, doctorName, status }) {
  const label = WHATSAPP_STATUS_LABELS[status] || status;
  if (status === 'completed') {
    return (
      `مرحباً ${patientName || ''} 👋\n` +
      `شكراً لزيارتك *${centerName || 'مركز شافي'}* اليوم مع *${doctorName || 'الأخصائي المعالج'}*.\n` +
      `سنتواصل معك خلال ٣ أيام للاطمئنان على تحسن حالتك 🌿`
    );
  }
  return (
    `مرحباً ${patientName || ''}، تم تحديث حالة موعدك في ${centerName || 'المركز'}` +
    `${date ? ` بتاريخ ${date}` : ''}${time ? ` الساعة ${time}` : ''} إلى: *${label}*.`
  );
}

export async function sendOrOpenWhatsAppNotification(phone, message, openFallbackWindow = false) {
  const cleanPhone = normalizePhoneForWhatsApp(phone);
  if (!cleanPhone || cleanPhone.startsWith('ID-') || cleanPhone.startsWith('000')) {
    return { sentViaApi: false, skipped: true };
  }

  try {
    const { instanceId, token } = await getGlobalWAPilotConfig();
    if (instanceId) {
      const res = await sendWAPilotMessage(token, instanceId, cleanPhone, message);
      if (res.success) {
        return { sentViaApi: true };
      }
    }
  } catch (_) {}

  if (openFallbackWindow) {
    await openWhatsApp(cleanPhone, message);
  }
  return { sentViaApi: false };
}
