import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { normalizePhoneForWhatsApp } from './exerciseService';
import { CLINICAL_GOALS, MEAL_SLOTS, portionValues, sumNutritionValues } from './nutritionCatalog';

const fmt = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 });

export function getGoalLabel(goalId) {
  return CLINICAL_GOALS.find((g) => g.id === goalId)?.label || 'تغذية علاجية متوازنة';
}

export function computeProgramNutritionSummary(meals = {}) {
  const byMeal = {};
  const allPortions = [];
  let totalItems = 0;

  for (const slot of MEAL_SLOTS) {
    const items = Array.isArray(meals[slot.id]) ? meals[slot.id] : [];
    const slotPortions = items.map((entry) => portionValues(entry.food, Number(entry.amount)));
    byMeal[slot.id] = {
      count: items.length,
      totals: sumNutritionValues(slotPortions),
    };
    allPortions.push(...slotPortions);
    totalItems += items.length;
  }

  return {
    totalItems,
    byMeal,
    dailyTotals: sumNutritionValues(allPortions),
  };
}

export async function saveNutritionPrescription({
  patientId,
  patientName,
  patientPhone,
  doctorUid,
  doctorName,
  centerId,
  centerName,
  diagnosis,
  clinicalGoal,
  targetCalories,
  targetProtein,
  waterTargetLiters,
  meals,
  generalNotes,
  supplementsNotes,
  format,
}) {
  if (!db || !(patientId || centerId)) return;

  const summary = computeProgramNutritionSummary(meals);
  const serializedMeals = {};
  for (const slot of MEAL_SLOTS) {
    const items = Array.isArray(meals?.[slot.id]) ? meals[slot.id] : [];
    serializedMeals[slot.id] = items.map((entry) => ({
      id: entry.food.id,
      name: entry.food.name,
      nameEn: entry.food.nameEn || '',
      category: entry.food.category || '',
      image: entry.food.image || '',
      amount: Number(entry.amount) || 0,
      unit: entry.food.packaged ? 'جم/مل' : 'جم',
      note: (entry.note || '').trim(),
      macros: portionValues(entry.food, Number(entry.amount)),
    }));
  }

  await addDoc(collection(db, 'nutrition_prescriptions'), {
    patientId: patientId || null,
    patientName: (patientName || '').trim(),
    patientPhone: patientPhone || '',
    doctorUid: doctorUid || null,
    doctorName: doctorName || 'أخصائي التغذية والعلاج الطبيعي',
    centerId: centerId || null,
    centerName: centerName || 'مركز شافي للتأهيل والعلاج الطبيعي',
    diagnosis: (diagnosis || '').trim(),
    clinicalGoal: clinicalGoal || 'balanced',
    clinicalGoalLabel: getGoalLabel(clinicalGoal),
    targetCalories: Number(targetCalories) || null,
    targetProtein: Number(targetProtein) || null,
    waterTargetLiters: Number(waterTargetLiters) || 2.5,
    itemsCount: summary.totalItems,
    meals: serializedMeals,
    dailyTotals: summary.dailyTotals,
    generalNotes: (generalNotes || '').trim(),
    supplementsNotes: (supplementsNotes || '').trim(),
    ...(format === 'pdf' ? { format, sentViaWhatsApp: false } : { format: 'whatsapp', sentViaWhatsApp: true }),
    createdAt: serverTimestamp(),
  });
}

export function buildNutritionProgramWhatsAppMessage({
  patientName = 'المريض العزيز',
  doctorName = 'أخصائي التغذية العلاجية والعلاج الطبيعي',
  centerName = 'مركز شافي للعلاج الطبيعي والتأهيل',
  diagnosis = '',
  clinicalGoal = 'balanced',
  targetCalories = '',
  targetProtein = '',
  waterTargetLiters = 2.5,
  meals = {},
  generalNotes = '',
  supplementsNotes = '',
}) {
  const dateStr = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const summary = computeProgramNutritionSummary(meals);
  const daily = summary.dailyTotals;

  let msg =
    `🥗 *برنامج التغذية العلاجية والتأهيل الغذائي* 🌿\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 المريض: *${patientName || 'المريض'}*\n` +
    `🏥 المركز: *${centerName}*\n` +
    `👨‍⚕️ الأخصائي: *${doctorName}*\n` +
    `📅 التاريخ: *${dateStr}*\n` +
    `🎯 الهدف العلاجي: *${getGoalLabel(clinicalGoal)}*\n` +
    (diagnosis ? `🩺 التشخيص / الحالة: *${diagnosis}*\n` : '') +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  msg += `📊 *ملخص القيم الغذائية اليومية:*\n`;
  msg += `• 🔥 السعرات: *${daily.energy != null ? fmt.format(daily.energy) : '—'} سعرة*${targetCalories ? ` (المستهدف: ${targetCalories})` : ''}\n`;
  msg += `• 💪 البروتين: *${daily.protein != null ? fmt.format(daily.protein) : '—'} جم*${targetProtein ? ` (المستهدف: ${targetProtein} جم)` : ''}\n`;
  msg += `• 🌾 الكربوهيدرات: *${daily.carbs != null ? fmt.format(daily.carbs) : '—'} جم* | 🥑 الدهون: *${daily.fat != null ? fmt.format(daily.fat) : '—'} جم*\n`;
  if (daily.fiber != null) {
    msg += `• 🥦 الألياف: *${fmt.format(daily.fiber)} جم*\n`;
  }
  msg += `• 💧 شرب الماء المستهدف: *${waterTargetLiters || 2.5} لتر يومياً*\n\n`;

  msg += `🍽️ *جدول الوجبات اليومية المقترح:*\n\n`;

  MEAL_SLOTS.forEach((slot) => {
    const items = Array.isArray(meals?.[slot.id]) ? meals[slot.id] : [];
    if (!items.length) return;
    const slotTotals = summary.byMeal[slot.id]?.totals;

    msg += `${slot.emoji} *${slot.label}* _(${slot.timeHint})_\n`;
    items.forEach((entry, idx) => {
      const p = portionValues(entry.food, Number(entry.amount));
      const kcal = p.energy != null ? `${fmt.format(p.energy)} سعرة` : '';
      const prot = p.protein != null ? `${fmt.format(p.protein)} جم بروتين` : '';
      const macroSummary = [kcal, prot].filter(Boolean).join(' · ');
      msg += `  ${idx + 1}. *${entry.food.name}* — الكمية: *${entry.amount} ${entry.food.packaged ? 'جم/مل' : 'جم'}*`;
      if (macroSummary) msg += ` (${macroSummary})`;
      msg += `\n`;
      if (entry.note?.trim()) {
        msg += `     💡 _${entry.note.trim()}_\n`;
      } else if (entry.food.preparation) {
        msg += `     📝 _${entry.food.preparation}_\n`;
      }
    });
    if (slotTotals?.energy != null) {
      msg += `  ↳ إجمالي الوجبة: ${fmt.format(slotTotals.energy)} سعرة | ${fmt.format(slotTotals.protein || 0)} جم بروتين\n`;
    }
    msg += `\n─────────────────────────\n\n`;
  });

  if (supplementsNotes?.trim()) {
    msg += `💊 *المكملات والمشروبات الداعمة:*\n${supplementsNotes.trim()}\n\n`;
  }

  if (generalNotes?.trim()) {
    msg += `📌 *تعليمات وإرشادات الأخصائي:*\n${generalNotes.trim()}\n\n`;
  }

  msg +=
    `⚠️ *تذكير هام:*\n` +
    `• الالتزام بالترطيب وشرب الماء بانتظام يعزز مرونة المفاصل والأربطة.\n` +
    `• في حال وجود حساسية تجاه أي صنف، تواصل مع المركز لاستبداله فوراً.\n\n` +
    `مع تمنياتنا لك بدوام الصحة والتعافي الكامل 🌸\n*${centerName}*`;

  return msg;
}

export async function sendOrOpenNutritionProgramWhatsApp({
  phone,
  message,
  openFallbackWindow = true,
}) {
  const cleanPhone = normalizePhoneForWhatsApp(phone);
  if (!cleanPhone || cleanPhone.startsWith('ID-') || cleanPhone.startsWith('000')) {
    return { success: false, error: 'رقم هاتف المريض غير صالح لإرسال واتساب' };
  }

  const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
  if (openFallbackWindow && typeof window !== 'undefined') {
    window.open(waUrl, '_blank');
  }
  return { success: true, waUrl };
}
