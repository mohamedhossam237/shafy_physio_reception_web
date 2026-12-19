// المريض اللي ميعاده جه ولسه ما سجلش وصول: متأخر كام دقيقة، وإمتى ينفع يتسجل «متغيب».
import { normalizeSlot } from './slotCapacity';

// Only a booking that is still waiting for the patient can be late or become absent.
const isAwaited = (appointment) =>
  ['', 'pending', 'confirmed'].includes(String(appointment?.status || '').toLowerCase()) &&
  !appointment?.checkedInAt &&
  !appointment?.arrivedAt;

// Minutes since the booked time, negative before it, null when the booking has no readable date/time.
function minutesPast(appointment, now) {
  const [year, month, day] = String(appointment?.date || '').split('-').map(Number);
  const slot = normalizeSlot(appointment?.time);
  if (!year || !month || !day || !slot) return null;
  const [hours, minutes] = slot.split(':').map(Number);
  return Math.floor((now.getTime() - new Date(year, month - 1, day, hours, minutes).getTime()) / 60000);
}

export function lateMinutes(appointment, now = new Date()) {
  const past = minutesPast(appointment, now);
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return isAwaited(appointment) && appointment.date === today && past > 0 ? past : 0;
}

export const canMarkAbsent = (appointment, now = new Date()) =>
  isAwaited(appointment) && minutesPast(appointment, now) > 0;

export function lateLabel(total) {
  if (total < 60) return `متأخر ${total} دقيقة`;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `متأخر ${hours} س${minutes ? ` و${minutes} دقيقة` : ''}`;
}

// An absent patient who paid nothing is neither income nor a case; money already collected stays.
export const isUnpaidAbsence = (record) =>
  record?.status === 'no_show' &&
  !(record.paid === true || record.paymentStatus === 'paid' || Number(record.paidAmount) > 0);
