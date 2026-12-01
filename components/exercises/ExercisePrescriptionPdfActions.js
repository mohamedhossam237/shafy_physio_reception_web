import { useEffect, useRef, useState } from 'react';
import { getMissingPrescriptionVideo, normalizePhoneForWhatsApp } from '@/lib/exerciseService';
import { openExercisePrescriptionPrint } from '@/lib/exercisePrescriptionPrint';
import styles from './ExercisePrescriptionPdfActions.module.css';

const fileName = 'shafy-exercise-prescription.pdf';
const caption = 'برنامج التأهيل المنزلي';

export default function ExercisePrescriptionPdfActions({ program, patientId, patientPhone, onSave }) {
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const activeDraft = useRef(null);

  useEffect(() => {
    const draft = { url: '', saveStatus: 'idle' };
    activeDraft.current = draft;
    setFile(null);
    setFileUrl('');
    setError('');
    setBusy(false);
    setSaveStatus('idle');
    return () => {
      activeDraft.current = null;
      if (draft.url) URL.revokeObjectURL(draft.url);
    };
  }, [program, patientId, patientPhone]);

  async function saveHistory() {
    const draft = activeDraft.current;
    if (!draft || draft.saveStatus === 'saving' || draft.saveStatus === 'saved') return;
    draft.saveStatus = 'saving';
    setSaveStatus('saving');
    try {
      await onSave();
      draft.saveStatus = 'saved';
    } catch {
      draft.saveStatus = 'failed';
    }
    if (activeDraft.current === draft) setSaveStatus(draft.saveStatus);
  }

  function validateProgram() {
    if (!program.exercises.length) return false;
    const exercise = getMissingPrescriptionVideo(program.exercises);
    setError(exercise ? `أضف رابط فيديو صالح للتمرين «${exercise.name_ar || exercise.name}».` : '');
    return !exercise;
  }

  async function prepare() {
    const draft = activeDraft.current;
    if (busy || !draft || !validateProgram()) return;
    setBusy(true);
    let timeout;
    try {
      const generate = import('@/lib/exercisePrescriptionPdf')
        .then(({ buildExercisePrescriptionPdf }) => buildExercisePrescriptionPdf(program));
      const limit = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('PDF generation timed out')), 25000);
      });
      const blob = await Promise.race([generate, limit]);
      if (activeDraft.current !== draft) return;
      if (!blob.size) throw new Error('Empty PDF');
      const readyFile = new File([blob], fileName, { type: 'application/pdf' });
      draft.url = URL.createObjectURL(readyFile);
      setFile(readyFile);
      setFileUrl(draft.url);
      void saveHistory();

      const download = document.createElement('a');
      download.href = draft.url;
      download.download = fileName;
      document.body.append(download);
      download.click();
      download.remove();
    } catch (err) {
      console.error('Could not generate exercise prescription PDF:', err);
      if (activeDraft.current === draft) setError('تعذّر تجهيز التنزيل. جرّب «طباعة أو حفظ PDF».');
    } finally {
      clearTimeout(timeout);
      if (activeDraft.current === draft) setBusy(false);
    }
  }

  function print() {
    if (!validateProgram()) return;
    if (openExercisePrescriptionPrint(program)) void saveHistory();
    else setError('اسمح بفتح النوافذ المنبثقة لهذا الموقع لفتح نسخة الطباعة.');
  }

  const fileShareSupported = Boolean(file && navigator.share && navigator.canShare?.({ files: [file] }));

  async function share() {
    setError('');
    try {
      await navigator.share({ files: [file], title: caption, text: 'برنامج التأهيل المنزلي مرفق بصيغة PDF.' });
    } catch (err) {
      if (err.name !== 'AbortError') setError('تعذّرت المشاركة من المتصفح. نزّل الملف وأرفقه في واتساب.');
    }
  }

  const params = new URLSearchParams({ text: caption });
  const phone = normalizePhoneForWhatsApp(patientPhone);
  if (/^[1-9]\d{9,14}$/.test(phone)) params.set('phone', phone);

  return (
    <section dir="rtl" className={styles.panel} aria-label="روشتة بصيغة PDF">
      <div className={styles.actions}>
        {fileUrl ? (
          <>
            {fileShareSupported && <button type="button" className={styles.primary} onClick={share}>مشاركة ملف PDF</button>}
            <a className={styles.secondary} href={fileUrl} target="_blank" rel="noreferrer">عرض PDF</a>
            <a className={styles.primary} href={fileUrl} download={fileName}>تنزيل PDF</a>
          </>
        ) : (
          <button type="button" className={styles.primary} onClick={prepare} disabled={busy || !program.exercises.length}>
            {busy ? 'جاري تجهيز PDF…' : 'إنشاء وتنزيل روشتة PDF'}
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={print} disabled={!program.exercises.length}>طباعة أو حفظ PDF</button>
        {(fileUrl || saveStatus !== 'idle') && (
          <a className={styles.secondary} href={`https://api.whatsapp.com/send?${params}`} target="_blank" rel="noreferrer">فتح واتساب للإرفاق</a>
        )}
      </div>
      {fileUrl && (
        <p className={styles.hint}>
          {fileShareSupported
            ? 'اختَر واتساب من قائمة المشاركة، أو أرفق الملف من داخل المحادثة.'
            : 'افتح محادثة المريض وأرفق ملف PDF من قائمة المرفقات.'}
        </p>
      )}
      {saveStatus === 'saving' && <p role="status" className={styles.hint}>جاري حفظ الروشتة في السجل…</p>}
      {saveStatus === 'failed' && (
        <div>
          <p role="alert" className={styles.error}>تعذّر حفظ الروشتة في السجل.</p>
          <button type="button" className={styles.secondary} onClick={saveHistory}>إعادة محاولة الحفظ</button>
        </div>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}
