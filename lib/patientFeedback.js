// What patients send from the QR home portal is stored on their file (homeAdherenceLogs).
// This listens to the files of a center and/or a set of therapists and returns the
// entries newest first, so every app shows the same feed.
import { collection, onSnapshot, query, where, limit } from 'firebase/firestore';

export const HIGH_PAIN = 7;

export function feedbackFromPatient(id, data) {
  const logs = Array.isArray(data?.homeAdherenceLogs) ? data.homeAdherenceLogs : [];
  return logs.map((log, index) => ({
    key: `${id}:${log.id || index}`,
    patientId: id,
    name: data.name || data.name_ar || data.patientName || 'مريض',
    phone: data.phone || data.phoneNumber || data.mobile || '',
    pain: Number.isFinite(Number(log.homePain)) ? Number(log.homePain) : null,
    note: String(log.note || '').trim(),
    at: Date.parse(log.createdAt || log.date || '') || 0,
  }));
}

export function subscribePatientFeedback(db, { centerId, doctorIds = [] }, onData) {
  const ids = doctorIds.filter(Boolean).slice(0, 30);
  const patients = collection(db, 'patients');
  const sources = [];
  if (centerId) {
    sources.push(query(patients, where('centerId', '==', centerId), limit(500)));
    sources.push(query(patients, where('center_id', '==', centerId), limit(500)));
  }
  if (ids.length) {
    sources.push(query(patients, where('registeredBy', 'in', ids), limit(300)));
    sources.push(query(patients, where('associatedDoctors', 'array-contains-any', ids), limit(300)));
  }
  const byPatient = new Map();
  const emit = () => onData([...byPatient.values()].flat().sort((a, b) => b.at - a.at));
  const stops = sources.map(source => onSnapshot(source, snapshot => {
    snapshot.docChanges().forEach(change => {
      const data = change.doc.data();
      const owner = data.centerId || data.center_id;
      if (change.type === 'removed' || (centerId && owner && owner !== centerId)) byPatient.delete(change.doc.id);
      else byPatient.set(change.doc.id, feedbackFromPatient(change.doc.id, data));
    });
    emit();
  }, error => console.warn('Feedback listener:', error?.message)));
  return () => stops.forEach(stop => stop());
}
