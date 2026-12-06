import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebase';

const FOODS_COLLECTION = 'center_custom_foods';
const PROTOCOLS_COLLECTION = 'center_custom_protocols';

function parseNum(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function normalizeCustomFoodDoc(docSnap) {
  const data = docSnap.data() || {};
  return {
    id: `custom-${docSnap.id}`,
    docId: docSnap.id,
    isCenterCustom: true,
    name: data.name || 'صنف خاص بالمركز',
    nameEn: data.nameEn || 'Center Custom Meal',
    search: `${data.name || ''} ${data.nameEn || ''} ${(data.ingredients || []).join(' ')}`,
    category: data.category || 'ready_meals',
    image: data.image || '',
    values: {
      energy: parseNum(data.values?.energy),
      protein: parseNum(data.values?.protein),
      carbs: parseNum(data.values?.carbs),
      fat: parseNum(data.values?.fat),
      fiber: parseNum(data.values?.fiber),
    },
    defaultAmount: Number(data.defaultAmount) > 0 ? Number(data.defaultAmount) : 150,
    servingDesc: data.servingDesc || `حصة المركز (${Number(data.defaultAmount) || 150} جم)`,
    microHighlights: Array.isArray(data.microHighlights) && data.microHighlights.length
      ? data.microHighlights
      : ['وصفة خاصة بالمركز'],
    ingredients: Array.isArray(data.ingredients) ? data.ingredients : [],
    preparation: data.preparation || '',
    benefits: data.benefits || '',
    precautions: data.precautions || '',
    clinicalTags: Array.isArray(data.clinicalTags) ? data.clinicalTags : [],
    source: data.createdByName ? `المركز · ${data.createdByName}` : 'مكتبة المركز الخاصة',
    sourceUrl: '',
  };
}

function normalizeCustomProtocolDoc(docSnap) {
  const data = docSnap.data() || {};
  return {
    id: `custom-proto-${docSnap.id}`,
    docId: docSnap.id,
    isCenterCustom: true,
    title: data.title || 'بروتوكول خاص بالمركز',
    subtitle: data.subtitle || 'بروتوكول تغذية علاجية معتمد من إدارة المركز',
    goalId: data.goalId || 'balanced',
    badge: data.badge || 'بروتوكول المركز ⭐',
    color: data.color || '#0f766e',
    targetCalories: Number(data.targetCalories) || 1800,
    targetProtein: Number(data.targetProtein) || 110,
    waterTargetLiters: Number(data.waterTargetLiters) || 2.5,
    generalNotes: data.generalNotes || '',
    supplementsNotes: data.supplementsNotes || '',
    meals: data.meals || { breakfast: [], lunch: [], dinner: [], snack: [] },
  };
}

export function subscribeCenterCustomFoods(centerId, onUpdate) {
  if (!db || !centerId) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, FOODS_COLLECTION), where('centerId', '==', centerId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map(normalizeCustomFoodDoc)
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      onUpdate(list);
    },
    (err) => {
      console.warn('Could not subscribe to center_custom_foods:', err);
      onUpdate([]);
    }
  );
}

export function subscribeCenterCustomProtocols(centerId, onUpdate) {
  if (!db || !centerId) {
    onUpdate([]);
    return () => {};
  }
  const q = query(collection(db, PROTOCOLS_COLLECTION), where('centerId', '==', centerId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map(normalizeCustomProtocolDoc);
      onUpdate(list);
    },
    (err) => {
      console.warn('Could not subscribe to center_custom_protocols:', err);
      onUpdate([]);
    }
  );
}

export async function saveCenterCustomFood({ centerId, userUid, userName, docId = null, payload }) {
  if (!db || !centerId) throw new Error('Missing centerId');
  const record = {
    centerId,
    name: String(payload.name || '').trim(),
    nameEn: String(payload.nameEn || '').trim(),
    category: payload.category || 'ready_meals',
    image: String(payload.image || '').trim(),
    values: {
      energy: parseNum(payload.energy),
      protein: parseNum(payload.protein),
      carbs: parseNum(payload.carbs),
      fat: parseNum(payload.fat),
      fiber: parseNum(payload.fiber),
    },
    defaultAmount: Number(payload.defaultAmount) > 0 ? Number(payload.defaultAmount) : 150,
    servingDesc: String(payload.servingDesc || '').trim(),
    ingredients: String(payload.ingredientsText || '')
      .split(/[\n,،]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    microHighlights: String(payload.highlightsText || '')
      .split(/[\n,،]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    preparation: String(payload.preparation || '').trim(),
    benefits: String(payload.benefits || '').trim(),
    precautions: String(payload.precautions || '').trim(),
    clinicalTags: Array.isArray(payload.clinicalTags) ? payload.clinicalTags : [],
    updatedAt: serverTimestamp(),
  };

  if (docId) {
    await updateDoc(doc(db, FOODS_COLLECTION, docId), record);
    return docId;
  }

  const created = await addDoc(collection(db, FOODS_COLLECTION), {
    ...record,
    createdBy: userUid || null,
    createdByName: userName || 'إدارة المركز',
    createdAt: serverTimestamp(),
  });
  return created.id;
}

export async function deleteCenterCustomFood(docId) {
  if (!db || !docId) return;
  await deleteDoc(doc(db, FOODS_COLLECTION, docId));
}

export async function saveCenterCustomProtocol({ centerId, userUid, userName, docId = null, protocol }) {
  if (!db || !centerId) throw new Error('Missing centerId');
  const serializedMeals = {};
  for (const key of ['breakfast', 'lunch', 'dinner', 'snack']) {
    serializedMeals[key] = (protocol.meals?.[key] || []).map((entry) => ({
      foodId: entry.food.id,
      amount: Number(entry.amount) || 100,
      note: (entry.note || '').trim(),
      // Store inline snapshot so custom or barcode foods also hydrate cleanly
      foodSnapshot: {
        id: entry.food.id,
        name: entry.food.name,
        nameEn: entry.food.nameEn || '',
        category: entry.food.category || 'ready_meals',
        image: entry.food.image || '',
        values: entry.food.values || {},
        defaultAmount: entry.food.defaultAmount || 100,
        servingDesc: entry.food.servingDesc || '',
        ingredients: entry.food.ingredients || [],
        preparation: entry.food.preparation || '',
        benefits: entry.food.benefits || '',
        precautions: entry.food.precautions || '',
        clinicalTags: entry.food.clinicalTags || [],
        packaged: Boolean(entry.food.packaged),
        isCenterCustom: Boolean(entry.food.isCenterCustom),
      },
    }));
  }

  const record = {
    centerId,
    title: String(protocol.title || '').trim(),
    subtitle: String(protocol.subtitle || '').trim(),
    badge: String(protocol.badge || 'بروتوكول المركز ⭐').trim(),
    goalId: protocol.goalId || 'balanced',
    color: protocol.color || '#0f766e',
    targetCalories: Number(protocol.targetCalories) || 1800,
    targetProtein: Number(protocol.targetProtein) || 110,
    waterTargetLiters: Number(protocol.waterTargetLiters) || 2.5,
    generalNotes: String(protocol.generalNotes || '').trim(),
    supplementsNotes: String(protocol.supplementsNotes || '').trim(),
    meals: serializedMeals,
    updatedAt: serverTimestamp(),
  };

  if (docId) {
    await updateDoc(doc(db, PROTOCOLS_COLLECTION, docId), record);
    return docId;
  }

  const created = await addDoc(collection(db, PROTOCOLS_COLLECTION), {
    ...record,
    createdBy: userUid || null,
    createdByName: userName || 'إدارة المركز',
    createdAt: serverTimestamp(),
  });
  return created.id;
}

export async function deleteCenterCustomProtocol(docId) {
  if (!db || !docId) return;
  await deleteDoc(doc(db, PROTOCOLS_COLLECTION, docId));
}
