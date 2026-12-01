import { printToFileAsync } from 'expo-print';
import { getPrescriptionVideoUrl, normalizeVideoUrl } from '../../lib/exerciseService';

const number = new Intl.NumberFormat('ar-EG');
const date = new Intl.DateTimeFormat('ar-EG', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Qatar',
});
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => entities[character]);
}

function field(label, value) {
  if (!value) return '';
  return `<div class="field"><div>${label}</div><strong>${escapeHtml(value)}</strong></div>`;
}

function notes(title, value) {
  if (!value?.trim()) return '';
  return `<section class="notes"><h3>${title}</h3><p>${escapeHtml(value.trim())}</p></section>`;
}

function imageDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function loadPhoto(rawUrl, index) {
  const url = normalizeVideoUrl(rawUrl);
  if (!url) return null;
  const label = index === 0 ? 'وضع البداية' : 'وضع الحركة';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(url, { credentials: 'omit', signal: controller.signal });
    if (response.ok && /^image\/(jpeg|png)\b/i.test(response.headers.get('content-type') || '')) {
      const data = await imageDataUrl(await response.blob());
      if (/^data:image\/(jpeg|png);base64,[a-z0-9+/=]+$/i.test(data)) return { url, label, data };
    }
  } catch {
    // The printed program can still link to a photo that failed to load.
  } finally {
    clearTimeout(timeout);
  }
  return { url, label };
}

function exerciseCard(exercise, photos, index) {
  const video = getPrescriptionVideoUrl(exercise);
  const instructions = exercise.instructions || [];
  const pictures = photos.filter(Boolean).map(({ url, label, data }) => (
    `<figure>${data
      ? `<img src="${escapeHtml(data)}" alt="${label}"><figcaption>${label}</figcaption>`
      : `<a href="${escapeHtml(url)}">صورة ${label}</a>`}</figure>`
  )).join('');

  return `<article>
    <div class="heading"><span>${number.format(index + 1)}</span><h2>${escapeHtml(exercise.name_ar || exercise.name)}</h2></div>
    <div class="fields">
      ${field('المجموعات', exercise.prescribedSets || exercise.defaultSets)}
      ${field('التكرارات', exercise.prescribedReps || exercise.defaultReps)}
      ${field('مدة الثبات', exercise.prescribedHoldTime || exercise.defaultHoldTime)}
      ${field('معدل التمرين', exercise.prescribedFrequency || exercise.defaultFrequency)}
    </div>
    ${pictures ? `<div class="photos">${pictures}</div>` : ''}
    ${instructions.length ? `<section><h3>طريقة الأداء</h3><ol>${instructions.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol></section>` : ''}
    ${notes('ملاحظات التمرين', exercise.prescribedNotes || exercise.clinicalNotes || exercise.notes)}
    ${video ? `<a class="video" href="${escapeHtml(video)}">مشاهدة فيديو التمرين</a>` : ''}
  </article>`;
}

export function buildPrescriptionHtml(program, photos, createdAt = new Date()) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>برنامج التأهيل المنزلي</title>
  <style>
    @page { size: A4; margin: 32pt; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font: 11pt/1.5 Arial, sans-serif; color: #183149; }
    header { background: #12344a; color: white; border-radius: 12px; padding: 16px 20px; margin-bottom: 12px; }
    header p { color: #bdede3; }
    h1, h2, h3, p, ol { margin: 0; }
    h1 { font-size: 25pt; }
    h2 { font-size: 16pt; }
    h3 { font-size: 11pt; color: #0b6b60; margin-top: 6px; }
    p, li, strong, h2 { overflow-wrap: anywhere; }
    .info { background: #eef6f5; border-radius: 10px; padding: 12px; margin-bottom: 15px; }
    .fields, .photos, .heading { display: flex; gap: 8px; }
    .fields .field { flex: 1; min-width: 0; background: #f3f6f8; border-radius: 6px; padding: 5px 8px; }
    .info .field { background: transparent; }
    .field div, figcaption { color: #436175; font-size: 9pt; }
    .heading { align-items: center; margin-bottom: 8px; }
    .heading span { color: white; background: #0b766b; border-radius: 6px; min-width: 25px; text-align: center; padding: 1px 4px; }
    article { padding: 0 0 11px; margin: 0 0 13px; border-bottom: 1px solid #dbe8eb; break-inside: avoid; }
    .photos { margin: 9px 0 4px; break-inside: avoid; }
    figure { flex: 1; min-width: 0; margin: 0; background: #f3f6f8; border-radius: 8px; padding: 6px; text-align: center; }
    img { display: block; width: 100%; height: 115px; object-fit: contain; background: white; }
    ol { padding-inline-start: 1.5rem; }
    .notes p { white-space: pre-wrap; }
    a { color: #075e55; font-weight: bold; }
    .video { display: inline-block; margin-top: 6px; }
  </style>
</head>
<body>
  <header><p>${escapeHtml(program.centerName)}</p><h1>برنامج التأهيل المنزلي</h1></header>
  <section class="info">
    <div class="fields">
      ${field('المريض', program.patientName)}
      ${field('أُعدّ بواسطة', program.doctorName)}
      ${field('التاريخ', date.format(createdAt))}
    </div>
    ${notes('التشخيص', program.diagnosis)}
    ${notes('تعليمات عامة', program.generalNotes)}
  </section>
  ${program.exercises.map((exercise, index) => exerciseCard(exercise, photos[index], index)).join('')}
</body>
</html>`;
}

export async function createExercisePrescriptionPdf(program) {
  const photos = [];
  const batchSize = 4;
  for (let start = 0; start < program.exercises.length; start += batchSize) {
    const batch = program.exercises.slice(start, start + batchSize);
    photos.push(...await Promise.all(batch.map((exercise) => Promise.all((exercise.images || []).slice(0, 2).map(loadPhoto)))));
  }
  const html = buildPrescriptionHtml(program, photos);
  const { uri } = await printToFileAsync({ html, width: 595, height: 842 });
  return uri;
}
