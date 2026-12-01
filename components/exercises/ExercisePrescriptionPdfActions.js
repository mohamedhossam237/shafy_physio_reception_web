import { useEffect, useRef, useState } from 'react';
import { normalizePhoneForWhatsApp } from '@/lib/exerciseService';
import styles from './ExercisePrescriptionPdfActions.module.css';

const fileName = 'shafy-exercise-prescription.pdf';
const caption = 'برنامج التأهيل المنزلي مرفق بصيغة PDF.';

export default function ExercisePrescriptionPdfActions({ program, patientPhone, onSave }) {
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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

  async function prepare() {
    setBusy(true);
    setError('');
    try {
      const { buildExercisePrescriptionPdf } = await import('@/lib/exercisePrescriptionPdf');
      const blob = await buildExercisePrescriptionPdf(program);
      if (!mounted.current) return;
      await onSave();
      if (mounted.current) setFile(new File([blob], fileName, { type: 'application/pdf' }));
    } catch (err) {
      if (mounted.current) setError(err.userMessage || 'تعذّر تجهيز ملف PDF. حاول مرة أخرى.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  const fileShareSupported = Boolean(file && navigator.share && navigator.canShare?.({ files: [file] }));

  async function share() {
    setError('');
    try {
      await navigator.share({ files: [file], title: 'برنامج التأهيل المنزلي', text: caption });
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
          {busy ? 'جاري تجهيز PDF…' : 'حفظ وتجهيز PDF'}
        </button>
      ) : (
        <>
          <div className={styles.actions}>
            {fileShareSupported && <button type="button" className={styles.primary} onClick={share}>مشاركة ملف PDF</button>}
            <a className={styles.secondary} href={fileUrl} target="_blank" rel="noreferrer">عرض PDF</a>
            <a className={styles.secondary} href={fileUrl} download={fileName}>تنزيل PDF</a>
            <a className={styles.secondary} href={`https://api.whatsapp.com/send?${params}`} target="_blank" rel="noreferrer">فتح واتساب</a>
          </div>
          <p className={styles.hint}>
            {fileShareSupported
              ? 'اختَر واتساب من قائمة المشاركة، أو نزّل الملف وأرفقه في المحادثة.'
              : 'نزّل الملف، ثم أرفقه في محادثة المريض على واتساب.'}
          </p>
        </>
      )}
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </section>
  );
}
