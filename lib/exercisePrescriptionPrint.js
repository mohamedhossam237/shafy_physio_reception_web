import { getPrescriptionVideoUrl, normalizeVideoUrl } from './exerciseService';

export function openExercisePrescriptionPrint(program) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return false;

  printWindow.opener = null;
  const doc = printWindow.document;
  doc.title = 'برنامج التأهيل المنزلي';
  doc.documentElement.lang = 'ar';
  doc.documentElement.dir = 'rtl';

  function add(parent, tag, text) {
    const element = doc.createElement(tag);
    if (text != null) element.textContent = text;
    parent.append(element);
    return element;
  }

  function addLink(parent, label, url) {
    const link = add(parent, 'a', label);
    link.href = url;
    link.rel = 'noreferrer';
  }

  add(doc.head, 'style', `
    @page { size: A4; margin: 15mm; }
    body { max-width: 760px; margin: 24px auto; padding: 0 16px; font: 15px/1.6 Arial, sans-serif; color: #183149; }
    header { padding: 16px; border: 1px solid #cce3df; border-right: 5px solid #0b766b; }
    h1, h2, p { margin: 0 0 6px; }
    h1 { font-size: 25px; }
    h2 { font-size: 19px; }
    p, li { white-space: pre-wrap; overflow-wrap: anywhere; }
    article { border-bottom: 1px solid #cce3df; padding: 14px 0; break-inside: avoid; }
    a { color: #075e55; font-weight: bold; }
    .photos figure { display: inline-block; width: 46%; margin: 6px 0 6px 12px; vertical-align: top; }
    .photos img { display: block; width: 100%; height: 120px; object-fit: contain; }
    button { padding: 8px 14px; margin-bottom: 12px; cursor: pointer; }
    @media print { body { max-width: none; margin: 0; padding: 0; } button, .screen { display: none; } }
  `);
  add(doc.body, 'button', 'طباعة أو حفظ PDF').onclick = () => printWindow.print();
  add(doc.body, 'p', 'اختَر «حفظ بصيغة PDF» من قائمة الطابعات.').className = 'screen';

  const header = add(doc.body, 'header');
  add(header, 'h1', doc.title);
  add(header, 'p', [program.centerName, program.doctorName].filter(Boolean).join(' · '));
  if (program.patientName) add(header, 'p', `المريض: ${program.patientName}`);
  if (program.diagnosis) add(header, 'p', `التشخيص: ${program.diagnosis}`);
  if (program.generalNotes) add(header, 'p', program.generalNotes);

  for (const exercise of program.exercises) {
    const card = add(doc.body, 'article');
    add(card, 'h2', exercise.name_ar || exercise.name);
    const dosage = [
      exercise.prescribedSets || exercise.defaultSets,
      exercise.prescribedReps || exercise.defaultReps,
      exercise.prescribedHoldTime || exercise.defaultHoldTime,
      exercise.prescribedFrequency || exercise.defaultFrequency,
    ].filter(Boolean);
    if (dosage.length) add(card, 'p', dosage.join(' · '));

    const photos = add(card, 'div');
    photos.className = 'photos';
    for (const [index, rawUrl] of (exercise.images || []).slice(0, 2).entries()) {
      const src = normalizeVideoUrl(rawUrl);
      if (!src) continue;
      const figure = add(photos, 'figure');
      const image = add(figure, 'img');
      image.alt = index === 0 ? 'وضع البداية' : 'وضع الحركة';
      image.referrerPolicy = 'no-referrer';
      image.onerror = () => image.remove();
      image.src = src;
      addLink(figure, `صورة ${image.alt}`, src);
    }

    if (exercise.instructions?.length) {
      const list = add(card, 'ol');
      for (const step of exercise.instructions) add(list, 'li', step);
    }
    const notes = exercise.prescribedNotes || exercise.clinicalNotes || exercise.notes;
    if (notes) add(card, 'p', notes);
    const video = getPrescriptionVideoUrl(exercise);
    if (video) addLink(card, 'مشاهدة فيديو التمرين', video);
  }

  return true;
}
