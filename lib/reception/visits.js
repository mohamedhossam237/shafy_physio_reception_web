import { collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

export function mergeLinkedVisits(records) {
  const visits = new Map();
  for (const record of records) {
    const id = record.appointmentId || record.id;
    const previous = visits.get(id);
    if (!previous) {
      visits.set(id, record);
    } else if (previous.appointmentId && !record.appointmentId) {
      visits.set(id, { ...record, sessionId: record.sessionId || previous.id });
    } else if (record.appointmentId && !previous.appointmentId) {
      visits.set(id, { ...previous, sessionId: previous.sessionId || record.id });
    }
  }
  return [...visits.values()];
}

export async function findLinkedSessionId(appointment) {
  if (appointment.sessionId) return appointment.sessionId;
  const found = await getDocs(query(collection(db, 'sessions'), where('appointmentId', '==', appointment.id)))
    .catch(() => null);
  if (found?.docs.length) return found.docs[0].id;
  const matchingId = await getDoc(doc(db, 'sessions', appointment.id)).catch(() => null);
  return matchingId?.exists() ? matchingId.id : null;
}

export async function updateVisitRecords(visit, updates) {
  const batch = writeBatch(db);
  if (visit.recordCollection === 'sessions') {
    batch.update(doc(db, 'sessions', visit.id), updates);
    if (visit.appointmentId) {
      const linked = await getDoc(doc(db, 'appointments', visit.appointmentId)).catch(() => null);
      if (linked?.exists()) batch.update(linked.ref, updates);
    }
  } else {
    batch.update(doc(db, 'appointments', visit.id), updates);
    const sessionId = await findLinkedSessionId(visit);
    if (sessionId) batch.update(doc(db, 'sessions', sessionId), updates);
  }
  await batch.commit();
}
