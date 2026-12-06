import { printToFileAsync } from 'expo-print';
import { MEAL_SLOTS, portionValues } from '../../lib/nutritionCatalog';
import { computeProgramNutritionSummary, getGoalLabel } from '../../lib/nutritionPrescription';

const fmt = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => entities[ch]);
}

function field(label, value) {
  if (!value) return '';
  return `<div class="field"><div>${label}</div><strong>${escapeHtml(value)}</strong></div>`;
}

export function buildNutritionPrescriptionHtml(program, createdAt = new Date()) {
  const summary = computeProgramNutritionSummary(program.meals);
  const daily = summary.dailyTotals;

  const mealsHtml = MEAL_SLOTS.map((slot) => {
    const items = Array.isArray(program.meals?.[slot.id]) ? program.meals[slot.id] : [];
    if (!items.length) return '';
    const slotTotals = summary.byMeal[slot.id]?.totals;

    const rowsHtml = items
      .map((entry, idx) => {
        const p = portionValues(entry.food, Number(entry.amount));
        const note = entry.note?.trim() || entry.food.preparation || '';
        return `<div class="item">
          <div class="item-head">
            <strong>${idx + 1}. ${escapeHtml(entry.food.name)}</strong>
            <span class="amount">${escapeHtml(entry.amount)} ${entry.food.packaged ? 'جم/مل' : 'جم'}</span>
          </div>
          <div class="macros">
            السعرات: ${p.energy != null ? fmt.format(p.energy) : '—'} |
            بروتين: ${p.protein != null ? fmt.format(p.protein) : '—'} جم |
            كارب: ${p.carbs != null ? fmt.format(p.carbs) : '—'} جم |
            دهون: ${p.fat != null ? fmt.format(p.fat) : '—'} جم
          </div>
          ${note ? `<div class="note">💡 ${escapeHtml(note)}</div>` : ''}
        </div>`;
      })
      .join('');

    return `<section class="meal">
      <div class="meal-head">
        <h2>${escapeHtml(slot.label)} (${escapeHtml(slot.timeHint)})</h2>
        <span>${slotTotals?.energy != null ? `${fmt.format(slotTotals.energy)} سعرة · ${fmt.format(slotTotals.protein || 0)} جم بروتين` : ''}</span>
      </div>
      ${rowsHtml}
    </section>`;
  }).join('');

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>روشتة التغذية العلاجية والتأهيل الغذائي</title>
  <style>
    @page { size: A4; margin: 28pt; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font: 11pt/1.55 Arial, sans-serif; color: #183149; }
    header { background: #0f3d3e; color: #fff; border-radius: 12px; padding: 15px 18px; margin-bottom: 12px; }
    header p { margin: 0 0 4px; color: #a7f3d0; font-size: 10pt; }
    h1 { margin: 0; font-size: 20pt; }
    .info { background: #eef6f5; border-radius: 10px; padding: 11px; margin-bottom: 12px; }
    .fields { display: flex; gap: 10px; flex-wrap: wrap; }
    .field { flex: 1; min-width: 120px; }
    .field div { font-size: 8.5pt; color: #436175; }
    .summary { display: flex; gap: 6px; margin-bottom: 14px; }
    .stat { flex: 1; border: 1px solid #cfe0df; border-radius: 8px; padding: 7px 5px; text-align: center; background: #f8fafc; }
    .stat small { display: block; font-size: 8pt; color: #47626d; }
    .stat strong { font-size: 11pt; color: #0b766b; }
    .meal { border: 1px solid #d5e6e4; border-radius: 10px; padding: 10px 12px; margin-bottom: 11px; break-inside: avoid; }
    .meal-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2efed; padding-bottom: 5px; margin-bottom: 6px; }
    .meal-head h2 { margin: 0; font-size: 13pt; color: #0b5c54; }
    .meal-head span { font-size: 9pt; color: #47626d; font-weight: bold; }
    .item { padding: 5px 0; border-bottom: 1px dashed #e2e8f0; }
    .item:last-child { border-bottom: none; }
    .item-head { display: flex; justify-content: space-between; font-size: 10.5pt; }
    .amount { color: #0b766b; font-weight: bold; }
    .macros { font-size: 9pt; color: #475569; margin-top: 2px; }
    .note { font-size: 9pt; color: #334155; margin-top: 2px; }
    .notes { background: #f8fcfb; border: 1px solid #cfe0df; border-radius: 10px; padding: 10px 12px; margin-top: 10px; break-inside: avoid; }
    .notes h3 { margin: 0 0 4px; font-size: 10.5pt; color: #0b6b60; }
    .notes p { margin: 0; white-space: pre-wrap; font-size: 9.5pt; }
  </style>
</head>
<body>
  <header>
    <p>${escapeHtml(program.centerName || 'مركز شافي للعلاج الطبيعي والتأهيل')}</p>
    <h1>روشتة التغذية العلاجية والتأهيل الغذائي</h1>
  </header>
  <section class="info">
    <div class="fields">
      ${field('المريض', program.patientName || 'المريض العزيز')}
      ${field('أُعدّ بواسطة', program.doctorName || 'فريق شافي')}
      ${field('التاريخ', dateFmt.format(createdAt))}
      ${field('الهدف العلاجي', getGoalLabel(program.clinicalGoal))}
      ${field('التشخيص', program.diagnosis)}
    </div>
  </section>
  <section class="summary">
    <div class="stat"><small>السعرات</small><strong>${daily.energy != null ? `${fmt.format(daily.energy)} سعرة` : '—'}</strong></div>
    <div class="stat"><small>البروتين</small><strong>${daily.protein != null ? `${fmt.format(daily.protein)} جم` : '—'}</strong></div>
    <div class="stat"><small>الكربوهيدرات</small><strong>${daily.carbs != null ? `${fmt.format(daily.carbs)} جم` : '—'}</strong></div>
    <div class="stat"><small>الدهون</small><strong>${daily.fat != null ? `${fmt.format(daily.fat)} جم` : '—'}</strong></div>
    <div class="stat"><small>الماء المستهدف</small><strong>${escapeHtml(program.waterTargetLiters || 2.5)} لتر</strong></div>
  </section>
  ${mealsHtml}
  ${program.supplementsNotes?.trim() ? `<section class="notes"><h3>المكملات والمشروبات الداعمة</h3><p>${escapeHtml(program.supplementsNotes.trim())}</p></section>` : ''}
  ${program.generalNotes?.trim() ? `<section class="notes"><h3>تعليمات وإرشادات الأخصائي</h3><p>${escapeHtml(program.generalNotes.trim())}</p></section>` : ''}
</body>
</html>`;
}

export async function createNutritionPrescriptionPdf(program) {
  const html = buildNutritionPrescriptionHtml(program);
  const { uri } = await printToFileAsync({ html, width: 595, height: 842 });
  return uri;
}
