import { useEffect, useRef, useState } from 'react';
import { normalizePhoneForWhatsApp } from '@/lib/exerciseService';
import styles from './ExercisePrescriptionPdfActions.module.css';

const fileName = 'shafy-exercise-prescription.pdf';
const caption = 'برنامج التأهيل المنزلي';

export default function ExercisePrescriptionPdfActions({ program, patientPhone, onSave }) {
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFileUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function saveHistory() {
    setSaveStatus('saving');
    try {
      await onSave();
      if (mounted.current) setSaveStatus('saved');
    } catch {
      if (mounted.current) setSaveStatus('failed');
    }
  }

  async function prepare() {
    setBusy(true);
    setError('');
    try {
      const { buildExercisePrescriptionPdf } = await import('@/lib/exercisePrescriptionPdf');
      const blob = await buildExercisePrescriptionPdf(program);
      if (!mounted.current) return;
      setFile(new File([blob], fileName, { type: 'application/pdf' }));
      void saveHistory();
    } catch (err) {
      console.error('Could not generate exercise prescription PDF:', err);
      if (mounted.current) setError('تعذّر إنشاء ملف PDF. حدّث الصفحة وحاول مرة أخرى.');
    } finally {
      if (mounted.current) setBusy(false);
    }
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
      {!fileUrl ? (
        <button type="button" className={styles.primary} onClick={prepare} disabled={busy}>
          {busy ? 'جاري تجهيز PDF…' : 'تجهيز PDF'}
        </button>
      ) : (
        <>
          <div className={styles.actions}>
            {fileShareSupported && <button type="button" className={styles.primary} onClick={share}>مشاركة ملف PDF</button>}
            <a className={styles.secondary} href={fileUrl} target="_blank" rel="noreferrer">عرض PDF</a>
            <a className={styles.secondary} href={fileUrl} download={fileName}>تنزيل PDF</a>
            <a className={styles.secondary} href={`https://api.whatsapp.com/send?${params}`} target="_blank" rel="noreferrer">فتح واتساب للإرفاق</a>
          </div>
          <p className={styles.hint}>
            {fileShareSupported
              ? 'اختَر واتساب من قائمة المشاركة، أو نزّل الملف وأرفقه في المحادثة.'
              : 'نزّل الملف، وافتح المحادثة، وأرفقه من قائمة المرفقات في واتساب.'}
          </p>
          {saveStatus === 'saving' && <p role="status" className={styles.hint}>الملف جاهز. جاري حفظ الروشتة في السجل…</p>}
          {saveStatus === 'failed' && (
            <div>
              <p role="alert" className={styles.error}>الملف جاهز للتنزيل والمشاركة. تعذّر حفظ الروشتة في السجل.</p>
              <button type="button" className={styles.secondary} onClick={saveHistory}>إعادة محاولة الحفظ</button>
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}
