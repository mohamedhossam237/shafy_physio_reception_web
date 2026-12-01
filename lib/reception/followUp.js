// 3-day post-visit WhatsApp follow-up, same flow as the Shafy assistant app:
// shafyai.cloud stores the job and WAPilot sends the check-in after three days.
import { serverTimestamp } from 'firebase/firestore';
import { normalizePhoneForWhatsApp } from '../wapilot';
import { getTodayString } from '../utils';
import { updateVisitRecords } from './visits';

export const SHAFY_API_BASE = 'https://shafyai.cloud';
export const FOLLOW_UP_STATUSES = ['confirmed', 'completed'];

function followUpPhone(visit) {
  const phone = normalizePhoneForWhatsApp(visit.patientPhone || visit.patientMobile || '');
  return /^\d{10,15}$/.test(phone) && !phone.startsWith('000') ? phone : '';
}

export function canScheduleFollowUp(visit) {
  return !!visit && !!followUpPhone(visit);
}

export async function schedule3DayFollowUp(visit, { centerName, force = false } = {}) {
  if (!visit) return { success: false, error: 'لا يوجد موعد.' };
  if (visit.followUpScheduled && !force) return { success: true, skipped: true };
  const phone = followUpPhone(visit);
  if (!phone) return { success: false, error: 'لا يوجد رقم واتساب صالح للمريض.' };

  const payload = {
    patient_id: visit.patientId || visit.appointmentId || visit.id || '',
    patient_name: visit.patientName || 'المريض',
    phone_number: phone,
    doctor_name: visit.doctorNameAr || visit.doctorName || 'أخصائي المركز',
    doctor_specialty: visit.doctorSpecialty || visit.specialty || 'العلاج الطبيعي والتأهيل',
    clinic_name: centerName || visit.clinicName || 'مركز شافي للتأهيل والعلاج الطبيعي',
    appointment_date: visit.date || getTodayString(),
    notes: visit.note || visit.clinicalNotes || visit.notes || '',
  };

  try {
    const response = await fetch(`${SHAFY_API_BASE}/api/followup/schedule-3day-checkin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      throw new Error(`HTTP ${response.status}${body ? `: ${body.slice(0, 160)}` : ''}`);
    }
    const data = await response.json().catch(() => ({}));
    const updates = {
      followUpScheduled: true,
      followUpStatus: 'pending',
      followUpJobId: data?.job?.id || null,
      followUpTriggerTime: data?.job?.trigger_time || null,
    };
    await updateVisitRecords(visit, { ...updates, updatedAt: serverTimestamp() }).catch(() => {});
    return { success: true, data, updates };
  } catch (error) {
    console.warn('[FollowUp] scheduling failed:', error);
    return { success: false, error: error?.message || 'تعذّر جدولة المتابعة.' };
  }
}
