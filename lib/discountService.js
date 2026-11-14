import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  arrayUnion,
  increment,
  serverTimestamp,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from './firebase';

export const PATIENT_DISCOUNT_REASONS = [
  'خصم إنساني / حالة غير قادرة',
  'خصم كادر المركز والأقارب',
  'عرض ترويجي / باقة علاجية',
  'تعاقد نقابة / خصم جهات وشركات',
  'موافقة وتوجيه استثنائي من الإدارة',
  'خصم استمرارية ومتابعة علاجية',
  'خصم تسوية / تعويض مريض',
  'بند مخصص آخر',
];

/**
 * Calculates discount amount and final price from original amount, type, and value
 */
export function calculateDiscountValues(originalAmount, discountType = 'fixed', discountValue = 0) {
  const orig = Math.max(0, Number(originalAmount) || 0);
  const val = Math.max(0, Number(discountValue) || 0);
  let discountAmount = 0;
  let ratePercent = 0;

  if (discountType === 'percentage') {
    ratePercent = Math.min(100, Math.max(0, val));
    discountAmount = Math.round((orig * ratePercent) / 100);
  } else {
    // fixed
    discountAmount = Math.min(orig, val);
    ratePercent = orig > 0 ? Math.round((discountAmount / orig) * 100) : 0;
  }

  const finalAmount = Math.max(0, orig - discountAmount);

  return {
    originalAmount: orig,
    discountAmount,
    ratePercent,
    finalAmount,
  };
}

/**
 * Records a patient discount across patient_discounts, appointment/session, and patient profile
 */
export async function applyPatientDiscount({
  centerId,
  appointmentId,
  sessionId,
  patientId,
  patientName,
  patientPhone,
  doctorId,
  doctorName,
  serviceName,
  originalAmount,
  discountType = 'fixed',
  discountValue = 0,
  discountReason,
  discountNotes = '',
  authorizedBy = '',
  receptionistName = 'موظف الاستقبال',
  receptionistUid = '',
}) {
  const { orig, discountAmount, ratePercent, finalAmount } = calculateDiscountValues(
    originalAmount,
    discountType,
    discountValue
  );

  const nowIso = new Date().toISOString();

  const discountRecord = {
    centerId: centerId || null,
    center_id: centerId || null,
    appointmentId: appointmentId || null,
    sessionId: sessionId || null,
    patientId: patientId || null,
    patientName: patientName || 'مريض غير محدد',
    patientPhone: patientPhone || '',
    doctorId: doctorId || null,
    doctorName: doctorName || 'أخصائي المركز',
    serviceName: serviceName || 'جلسة علاج طبيعي',
    originalAmount: Number(originalAmount) || 0,
    discountType,
    discountValue: Number(discountValue) || 0,
    discountAmount,
    ratePercent,
    finalAmount,
    discountReason: discountReason || 'خصم تقديري من الاستقبال',
    discountNotes: (discountNotes || '').trim(),
    authorizedBy: (authorizedBy || '').trim() || receptionistName,
    receptionistName,
    receptionistUid,
    date: nowIso.split('T')[0],
    createdAt: nowIso,
    status: 'applied',
  };

  // 1. Add to patient_discounts collection
  let discountId = null;
  try {
    const dRef = await addDoc(collection(db, 'patient_discounts'), {
      ...discountRecord,
      createdTimestamp: serverTimestamp(),
    });
    discountId = dRef.id;
    discountRecord.discountId = discountId;
  } catch (errAdd) {
    console.warn('Error adding to patient_discounts:', errAdd);
  }

  // 2. Update Appointment document if appointmentId exists
  if (appointmentId) {
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), {
        hasDiscount: discountAmount > 0,
        discountId,
        discountType,
        discountValue: Number(discountValue) || 0,
        discountAmount,
        discountRate: ratePercent,
        discountReason: discountRecord.discountReason,
        discountNotes: discountRecord.discountNotes,
        discountAuthorizedBy: discountRecord.authorizedBy,
        discountAppliedBy: receptionistName,
        discountAppliedByUid: receptionistUid,
        discountAppliedAt: nowIso,
        originalAmount: Number(originalAmount) || 0,
        fees: finalAmount,
        totalCost: finalAmount,
        paidAmount: finalAmount,
        updatedAt: serverTimestamp(),
      });
    } catch (errAppt) {
      console.warn('Update appointment discount error:', errAppt);
    }
  }

  // 3. Update Session document if sessionId or appointmentId exists
  if (sessionId) {
    try {
      await updateDoc(doc(db, 'sessions', sessionId), {
        hasDiscount: discountAmount > 0,
        discountId,
        discountType,
        discountValue: Number(discountValue) || 0,
        discountAmount,
        discountRate: ratePercent,
        discountReason: discountRecord.discountReason,
        discountNotes: discountRecord.discountNotes,
        discountAuthorizedBy: discountRecord.authorizedBy,
        discountAppliedBy: receptionistName,
        discountAppliedByUid: receptionistUid,
        discountAppliedAt: nowIso,
        originalAmount: Number(originalAmount) || 0,
        fees: finalAmount,
        totalCost: finalAmount,
        paidAmount: finalAmount,
        updatedAt: serverTimestamp(),
      });
    } catch (errSess) {
      console.warn('Update session discount error:', errSess);
    }
  }

  // 4. Update Patient document with discountsHistory and totalDiscountsReceived
  if (patientId) {
    try {
      await updateDoc(doc(db, 'patients', patientId), {
        totalDiscountsReceived: increment(discountAmount),
        discountsHistory: arrayUnion(discountRecord),
        lastDiscountDate: nowIso,
        updatedAt: serverTimestamp(),
      });
    } catch (errPat) {
      console.warn('Update patient discount history error:', errPat);
    }
  }

  return { success: true, discountId, discountRecord };
}

/**
 * Fetches patient discounts for a center with optional limit and date filtering
 */
export async function fetchPatientDiscounts(centerId, maxCount = 200) {
  try {
    let q;
    if (centerId) {
      q = query(
        collection(db, 'patient_discounts'),
        where('centerId', '==', centerId),
        limit(maxCount)
      );
    } else {
      q = query(collection(db, 'patient_discounts'), limit(maxCount));
    }

    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({ discountId: d.id, ...d.data() }));

    // Sort descending by date/createdAt
    return list.sort((a, b) => String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date)));
  } catch (err) {
    console.warn('fetchPatientDiscounts notice:', err);
    return [];
  }
}

