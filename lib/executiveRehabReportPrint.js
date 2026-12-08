// Branded Executive Rehab & Nutrition PDF Report Generator
// Produces a clean RTL A4 printable PDF with center logo, diagnosis, VAS progress,
// InBody/Weight metrics, Clinical Outcome Measures, latest HEP, and latest Nutrition Plan.

import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from './firebase';

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function openExecutiveRehabPdfReport({
  patient,
  centerName = 'مركز شافي للعلاج الطبيعي والتأهيل',
  centerLogo = '/shafy-logo.png',
  doctorName = 'الأخصائي المعالج',
  sessions = null,
  exercisePrescriptions = null,
  nutritionPrescriptions = null,
}) {
  if (typeof window === 'undefined' || !patient) return;

  const pName = patient.name || patient.name_ar || 'المريض';
  const pId = patient.id;

  // Fetch missing collections automatically so this works from Admin, Reception, and Doctor Web
  let sessList = Array.isArray(sessions) ? sessions : [];
  let exList = Array.isArray(exercisePrescriptions) ? exercisePrescriptions : [];
  let nutList = Array.isArray(nutritionPrescriptions) ? nutritionPrescriptions : [];

  if (db && pId && (!sessions || !exercisePrescriptions || !nutritionPrescriptions)) {
    const [sSnap, eSnap, nSnap] = await Promise.all([
      !sessions
        ? getDocs(query(collection(db, 'sessions'), where('patientId', '==', pId), limit(30))).catch(() => ({ docs: [] }))
        : Promise.resolve(null),
      !exercisePrescriptions
        ? getDocs(query(collection(db, 'exercise_prescriptions'), where('patientId', '==', pId), limit(5))).catch(() => ({ docs: [] }))
        : Promise.resolve(null),
      !nutritionPrescriptions
        ? getDocs(query(collection(db, 'nutrition_prescriptions'), where('patientId', '==', pId), limit(5))).catch(() => ({ docs: [] }))
        : Promise.resolve(null),
    ]);
    if (sSnap) sessList = sSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (eSnap) exList = eSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (nSnap) nutList = nSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  // VAS Progression
  const vasValues = sessList
    .map((s) => Number(s.painAfter ?? s.painLevel ?? s.vasScore ?? s.vas))
    .filter((v) => !Number.isNaN(v) && v >= 0 && v <= 10);
  const firstVas = vasValues.length ? vasValues[vasValues.length - 1] : null;
  const latestVas = vasValues.length ? vasValues[0] : null;

  // InBody Progression
  const inbodyList = Array.isArray(patient.inbodyMeasurements) ? patient.inbodyMeasurements : [];
  const firstInBody = inbodyList[0] || null;
  const latestInBody = inbodyList[inbodyList.length - 1] || null;
  const weightDelta =
    firstInBody?.weightKg && latestInBody?.weightKg && inbodyList.length > 1
      ? (Number(latestInBody.weightKg) - Number(firstInBody.weightKg)).toFixed(1)
      : null;

  const latestEx = exList[0] || null;
  const latestNut = nutList[0] || null;
  const latestOutcome =
    Array.isArray(patient.outcomeMeasures) && patient.outcomeMeasures.length > 0
      ? patient.outcomeMeasures[patient.outcomeMeasures.length - 1]
      : null;

  const diagText = Array.isArray(patient.diagnoses)
    ? patient.diagnoses.join(' ، ')
    : patient.diagnosis || 'تأهيل علاج طبيعي';

  const dateStr = new Date().toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>تقرير طبي وتغذوي موحد - ${esc(pName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; color: #0f172a; margin: 0; padding: 0; line-height: 1.6; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #0d9488; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { display: flex; align-items: center; gap: 12px; }
    .brand img { width: 58px; height: 58px; object-fit: contain; border-radius: 12px; border: 1px solid #ccfbf1; padding: 4px; }
    .brand h1 { margin: 0; font-size: 20px; color: #0f766e; }
    .brand p { margin: 2px 0 0; font-size: 12px; color: #475569; }
    .meta { text-align: left; font-size: 12px; color: #475569; }
    .section { margin-bottom: 16px; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px 16px; page-break-inside: avoid; }
    .section h2 { margin: 0 0 10px; font-size: 15px; color: #0f766e; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .tile { background: #f8fafc; border-radius: 8px; padding: 8px 10px; font-size: 12px; }
    .tile strong { display: block; font-size: 14px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #e2e8f0; padding: 7px 8px; text-align: right; }
    th { background: #f0fdfa; color: #0f766e; }
    .footer { margin-top: 24px; display: flex; justify-content: space-between; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 12px; color: #475569; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <img src="${esc(centerLogo || '/shafy-logo.png')}" alt="Logo" onerror="this.style.display='none'" />
      <div>
        <h1>${esc(centerName)}</h1>
        <p>التقرير السريري والتغذوي التنفيذي الموحد (Executive Rehab Report)</p>
      </div>
    </div>
    <div class="meta">
      <div><strong>التاريخ:</strong> ${esc(dateStr)}</div>
      <div><strong>الأخصائي:</strong> ${esc(doctorName)}</div>
      ${patient.referringDoctor ? `<div><strong>الطبيب المحوّل:</strong> ${esc(patient.referringDoctor)}</div>` : ''}
    </div>
  </div>

  <div class="section">
    <h2>1. بيانات المريض والتشخيص الإكلينيكي</h2>
    <div class="grid">
      <div class="tile">اسم المريض<strong>${esc(pName)}</strong></div>
      <div class="tile">رقم الهاتف<strong>${esc(patient.phone || patient.mobile || '—')}</strong></div>
      <div class="tile">رقم الملف<strong>${esc(patient.serialNumber || patient.fileNumber || patient.id?.slice(0, 8))}</strong></div>
      <div class="tile" style="grid-column: span 2;">التشخيص الرئيسي<strong>${esc(diagText)}</strong></div>
      <div class="tile">الجلسات المنفذة / المتبقية<strong>${sessList.length} منفذة • ${esc(patient.remainingSessions ?? '—')} متبقية</strong></div>
    </div>
  </div>

  <div class="section">
    <h2>2. تطور الألم (VAS) والمقاييس الوظيفية وقياسات الـ InBody</h2>
    <div class="grid">
      <div class="tile">تطور مقياس الألم (VAS)<strong>${firstVas !== null && latestVas !== null ? `من ${firstVas}/10 إلى ${latestVas}/10` : 'قيد المتابعة'}</strong></div>
      <div class="tile">الوزن الحالي / التغير<strong>${latestInBody?.weightKg ? `${latestInBody.weightKg} كجم${weightDelta ? ` (${Number(weightDelta) > 0 ? '+' : ''}${weightDelta})` : ''}` : '—'}</strong></div>
      <div class="tile">الدهون / الكتلة العضلية<strong>${latestInBody ? `${latestInBody.bodyFatPct ?? '—'}% دهون • ${latestInBody.muscleMassKg ?? '—'} كجم عضل` : '—'}</strong></div>
      ${latestOutcome ? `<div class="tile" style="grid-column: span 3;">آخر مقياس إكلينيكي (${esc(latestOutcome.code)})<strong>نسبة العجز: ${esc(latestOutcome.percent)}% — ${esc(latestOutcome.severity)} (${esc(latestOutcome.date)})</strong></div>` : ''}
    </div>
  </div>

  ${
    latestEx && Array.isArray(latestEx.exercises) && latestEx.exercises.length > 0
      ? `<div class="section">
          <h2>3. أحدث روشتة تمارين منزلية (HEP — ${latestEx.exercises.length} تمارين)</h2>
          <table>
            <thead><tr><th>#</th><th>التمرين</th><th>المجموعات</th><th>التكرارات</th><th>الثبات</th><th>التكرار اليومي</th></tr></thead>
            <tbody>
              ${latestEx.exercises
                .slice(0, 10)
                .map(
                  (ex, i) =>
                    `<tr><td>${i + 1}</td><td>${esc(ex.name_ar || ex.name)}</td><td>${esc(ex.sets || '—')}</td><td>${esc(ex.reps || '—')}</td><td>${esc(ex.holdTime || '—')}</td><td>${esc(ex.frequency || '—')}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>`
      : ''
  }

  ${
    latestNut
      ? `<div class="section">
          <h2>4. ملخص برنامج التغذية العلاجية</h2>
          <div class="grid">
            <div class="tile">الهدف العلاجي<strong>${esc(latestNut.clinicalGoalLabel || 'تغذية علاجية متوازنة')}</strong></div>
            <div class="tile">السعرات اليومية<strong>${latestNut.dailyTotals?.energy ? Math.round(latestNut.dailyTotals.energy) + ' سعرة' : '—'}</strong></div>
            <div class="tile">البروتين اليومي<strong>${latestNut.dailyTotals?.protein ? Math.round(latestNut.dailyTotals.protein) + ' جم' : '—'}</strong></div>
          </div>
          ${latestNut.generalNotes ? `<p style="font-size:12px;margin:8px 0 0;"><strong>تعليمات الأخصائي:</strong> ${esc(latestNut.generalNotes)}</p>` : ''}
        </div>`
      : ''
  }

  <div class="footer">
    <div>توقيع الأخصائي المعالج: _______________________</div>
    <div>ختم ${esc(centerName)}</div>
  </div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    alert('يرجى السماح بفتح النوافذ المنبثقة (Pop-ups) لطباعة التقرير الموحد PDF.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
