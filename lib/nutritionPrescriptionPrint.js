import { MEAL_SLOTS, portionValues } from './nutritionCatalog';
import { computeProgramNutritionSummary, getGoalLabel } from './nutritionPrescription';

const fmt = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 });

export function openNutritionPrescriptionPrint(program) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;

  printWindow.opener = null;
  const doc = printWindow.document;
  doc.title = 'روشتة التغذية العلاجية والتأهيل الغذائي';
  doc.documentElement.lang = 'ar';
  doc.documentElement.dir = 'rtl';

  const summary = computeProgramNutritionSummary(program.meals);
  const daily = summary.dailyTotals;

  function add(parent, tag, text, className) {
    const element = doc.createElement(tag);
    if (text != null) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  add(
    doc.head,
    'style',
    `
    @page { size: A4; margin: 14mm; }
    body { max-width: 780px; margin: 20px auto; padding: 0 16px; font: 14px/1.6 'Segoe UI', Tahoma, Arial, sans-serif; color: #13303b; }
    header { padding: 16px 18px; border: 1px solid #cce3df; border-right: 6px solid #0b766b; border-radius: 10px; background: #f4fbfa; margin-bottom: 14px; }
    h1, h2, h3, p { margin: 0 0 6px; }
    h1 { font-size: 22px; color: #0b5c54; }
    h2 { font-size: 16px; color: #0f4c5c; margin-top: 14px; border-bottom: 1px solid #d5e6e4; padding-bottom: 4px; }
    .meta { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 16px; font-size: 13px; margin-top: 8px; }
    .summary { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 12px 0 16px; }
    .stat { border: 1px solid #cfe0df; border-radius: 8px; padding: 8px; text-align: center; background: #fff; }
    .stat small { display: block; color: #47626d; font-size: 11px; }
    .stat strong { font-size: 15px; color: #0b766b; }
    .meal-section { margin-bottom: 14px; break-inside: avoid; }
    .item { display: flex; gap: 10px; align-items: flex-start; padding: 8px 0; border-bottom: 1px dashed #d9e6e5; }
    .item img { width: 52px; height: 52px; border-radius: 8px; object-fit: cover; flex-shrink: 0; border: 1px solid #d9e6e5; }
    .item-body { flex: 1; }
    .item-title { font-weight: 700; font-size: 14px; }
    .item-macros { font-size: 12px; color: #0b766b; font-weight: 600; }
    .item-note { font-size: 12px; color: #475569; margin-top: 2px; }
    .notes-box { padding: 12px; border: 1px solid #cce3df; border-radius: 8px; background: #f8fcfb; margin-top: 12px; white-space: pre-wrap; }
    button { padding: 8px 16px; margin-bottom: 12px; cursor: pointer; background: #0b766b; color: #fff; border: none; border-radius: 8px; font-weight: 700; }
    @media print { body { max-width: none; margin: 0; padding: 0; } button, .screen { display: none; } }
  `
  );

  add(doc.body, 'button', 'طباعة أو حفظ PDF').onclick = () => printWindow.print();
  add(doc.body, 'p', 'اختَر «حفظ بصيغة PDF» من قائمة الطابعات.', 'screen');

  const header = add(doc.body, 'header');
  add(header, 'h1', 'روشتة التغذية العلاجية والتأهيل الغذائي');
  add(header, 'p', [program.centerName, program.doctorName].filter(Boolean).join(' · '));
  const meta = add(header, 'div', null, 'meta');
  add(meta, 'div', `المريض: ${program.patientName || 'المريض العزيز'}`);
  add(meta, 'div', `التاريخ: ${new Date().toLocaleDateString('ar-EG')}`);
  add(meta, 'div', `الهدف العلاجي: ${getGoalLabel(program.clinicalGoal)}`);
  if (program.diagnosis) add(meta, 'div', `التشخيص: ${program.diagnosis}`);

  const summaryGrid = add(doc.body, 'div', null, 'summary');
  const stats = [
    ['السعرات اليومية', daily.energy != null ? `${fmt.format(daily.energy)} سعرة` : '—'],
    ['البروتين', daily.protein != null ? `${fmt.format(daily.protein)} جم` : '—'],
    ['الكربوهيدرات', daily.carbs != null ? `${fmt.format(daily.carbs)} جم` : '—'],
    ['الدهون', daily.fat != null ? `${fmt.format(daily.fat)} جم` : '—'],
    ['الماء المستهدف', `${program.waterTargetLiters || 2.5} لتر`],
  ];
  for (const [label, value] of stats) {
    const box = add(summaryGrid, 'div', null, 'stat');
    add(box, 'small', label);
    add(box, 'strong', value);
  }

  for (const slot of MEAL_SLOTS) {
    const items = Array.isArray(program.meals?.[slot.id]) ? program.meals[slot.id] : [];
    if (!items.length) continue;
    const section = add(doc.body, 'section', null, 'meal-section');
    const slotTotals = summary.byMeal[slot.id]?.totals;
    add(
      section,
      'h2',
      `${slot.label} (${slot.timeHint}) — ${slotTotals?.energy != null ? `${fmt.format(slotTotals.energy)} سعرة` : ''}`
    );

    for (const entry of items) {
      const row = add(section, 'div', null, 'item');
      if (entry.food.image) {
        const img = doc.createElement('img');
        img.src = entry.food.image;
        img.alt = entry.food.name;
        img.referrerPolicy = 'no-referrer';
        img.onerror = () => img.remove();
        row.append(img);
      }
      const body = add(row, 'div', null, 'item-body');
      add(
        body,
        'div',
        `${entry.food.name} — ${entry.amount} ${entry.food.packaged ? 'جم/مل' : 'جم'}`,
        'item-title'
      );
      const p = portionValues(entry.food, Number(entry.amount));
      add(
        body,
        'div',
        `السعرات: ${p.energy != null ? fmt.format(p.energy) : '—'} | بروتين: ${p.protein != null ? fmt.format(p.protein) : '—'} جم | كارب: ${p.carbs != null ? fmt.format(p.carbs) : '—'} جم | دهون: ${p.fat != null ? fmt.format(p.fat) : '—'} جم`,
        'item-macros'
      );
      const noteText = entry.note?.trim() || entry.food.preparation;
      if (noteText) add(body, 'div', `طريقة التحضير / ملاحظة: ${noteText}`, 'item-note');
    }
  }

  if (program.supplementsNotes?.trim()) {
    const box = add(doc.body, 'div', null, 'notes-box');
    add(box, 'strong', 'المكملات والمشروبات الداعمة:\n');
    add(box, 'p', program.supplementsNotes.trim());
  }

  if (program.generalNotes?.trim()) {
    const box = add(doc.body, 'div', null, 'notes-box');
    add(box, 'strong', 'تعليمات وإرشادات الأخصائي:\n');
    add(box, 'p', program.generalNotes.trim());
  }

  return true;
}
