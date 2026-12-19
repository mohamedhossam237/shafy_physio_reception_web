// الحد في نفس الميعاد: حالة واحدة، أو حالتين لو الدكتور فعّل الإعداد.
// نفس المنطق منسوخ في كل تطبيقات شافي — أي تعديل هنا لازم يتنقل لباقيهم.

export const slotCapacity = (doctor) => (Number(doctor?.maxPatientsPerSlot) === 2 ? 2 : 1);

// "17:00" و "05:00 PM" و "5:00 م" نفس الميعاد.
export function normalizeSlot(time) {
  const text = String(time || '');
  const match = text.match(/(\d{1,2}):(\d{2})/);
  if (!match) return '';
  let hours = Number(match[1]);
  if (/pm|م/i.test(text) && hours < 12) hours += 12;
  if (/am|ص/i.test(text) && hours === 12) hours = 0;
  return `${String(hours).padStart(2, '0')}:${match[2]}`;
}

const isInactive = (status) => /cancel|no_show|ملغ/i.test(String(status || ''));
const idOf = (p) => p?.patientId || p?.patientUid || p?.id || '';
const nameOf = (p) => String(p?.patientName || p?.name || '').trim().replace(/\s+/g, ' ').toLowerCase();

// patient: { id, name } — record: a booking with patientId / patientName.
const isPatient = (record, id, name) => {
  const recordId = record.patientId || record.patientUid;
  if (id && recordId) return recordId === id;
  return Boolean(name) && nameOf(record) === name;
};

// Active patients at that time. One patient counts once: logging a session writes a second record.
export function patientsAt(records, time, excludeId) {
  const slot = normalizeSlot(time);
  const found = [];
  if (!slot) return found;
  for (const record of records) {
    if (excludeId && record.id === excludeId) continue;
    if (isInactive(record.status) || normalizeSlot(record.time) !== slot) continue;
    const id = record.patientId || record.patientUid;
    if (!found.some((other) => isPatient(other, id, nameOf(record)))) found.push(record);
  }
  return found;
}

// 'duplicate' | 'full' | null
export function slotProblem(records, time, capacity, patient, excludeId) {
  const taken = patientsAt(records, time, excludeId);
  const id = idOf(patient);
  const name = nameOf(patient);
  if ((id || name) && taken.some((record) => isPatient(record, id, name))) return 'duplicate';
  return taken.length >= capacity ? 'full' : null;
}

export function fullTimes(records, capacity, excludeId) {
  const times = new Set(records.map((r) => normalizeSlot(r.time)).filter(Boolean));
  return [...times].filter((time) => patientsAt(records, time, excludeId).length >= capacity);
}
