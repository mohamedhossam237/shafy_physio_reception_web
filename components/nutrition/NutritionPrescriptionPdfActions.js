import { useEffect, useMemo, useRef, useState } from 'react';
import { normalizePhoneForWhatsApp } from '@/lib/exerciseService';
import { openNutritionPrescriptionPrint } from '@/lib/nutritionPrescriptionPrint';
import styles from '@/components/exercises/ExercisePrescriptionPdfActions.module.css';

const fileName = 'shafy-nutrition-prescription.pdf';
const caption = 'روشتة التغذية العلاجية والتأهيل الغذائي';

const INITIAL_STATE = {
  file: null,
  fileUrl: '',
  error: '',
  busy: false,
  saveStatus: 'idle',
};

export default function NutritionPrescriptionPdfActions({ program, totalItems, patientId, patientPhone, onSave }) {
  const draftKey = useMemo(
    () => JSON.stringify([patientId || '', patientPhone || '', program]),
    [patientId, patientPhone, program]
  );

  const [state, setState] = useState({ key: draftKey, ...INITIAL_STATE });
  const activeDraft = useRef({ key: draftKey, url: '', saveStatus: 'idle' });

  const current = state.key === draftKey ? state : { key: draftKey, ...INITIAL_STATE };
  const { file, fileUrl, error, busy, saveStatus } = current;

  useEffect(() => {
    const draft = { key: draftKey, url: '', saveStatus: 'idle' };
    activeDraft.current = draft;
    return () => {
      if (draft.url) URL.revokeObjectURL(draft.url);
    };
  }, [draftKey]);

  function patchState(patch) {
    setState((prev) => ({
      ...(prev.key === draftKey ? prev : { key: draftKey, ...INITIAL_STATE }),
      ...patch,
    }));
  }

  async function saveHistory() {
    const draft = activeDraft.current;
    if (!draft || draft.key !== draftKey || draft.saveStatus === 'saving' || draft.saveStatus === 'saved') return;
    draft.saveStatus = 'saving';
    patchState({ saveStatus: 'saving' });
    try {
      await onSave();
      draft.saveStatus = 'saved';
    } catch {
      draft.saveStatus = 'failed';
    }
    if (activeDraft.current === draft) patchState({ saveStatus: draft.saveStatus });
  }

  async function prepare() {
    const draft = activeDraft.current;
    if (busy || !draft || draft.key !== draftKey || totalItems === 0) return;
    patchState({ busy: true, error: '' });
    let timeout;
    try {
      const generate = import('@/lib/nutritionPrescriptionPdf').then(({ buildNutritionPrescriptionPdf }) =>
        buildNutritionPrescriptionPdf(program)
      );
      const limit = new Promise((_, reject) => {
        timeout = setTimeout(() => reject(new Error('PDF generation timed out')), 25000);
      });
      const blob = await Promise.race([generate, limit]);
      if (activeDraft.current !== draft) return;
      if (!blob.size) throw new Error('Empty PDF');
      const readyFile = new File([blob], fileName, { type: 'application/pdf' });
      draft.url = URL.createObjectURL(readyFile);
      patchState({ file: readyFile, fileUrl: draft.url });
      void saveHistory();

      const download = document.createElement('a');
      download.href = draft.url;
      download.download = fileName;
      document.body.append(download);
      download.click();
      download.remove();
    } catch (err) {
      console.error('Could not generate nutrition prescription PDF:', err);
      if (activeDraft.current === draft) patchState({ error: 'تعذّر تجهيز التنزيل. جرّب «طباعة أو حفظ PDF».' });
    } finally {
      clearTimeout(timeout);
      if (activeDraft.current === draft) patchState({ busy: false });
    }
  }

  function print() {
    if (totalItems === 0) return;
    patchState({ error: '' });
    if (openNutritionPrescriptionPrint(program)) void saveHistory();
    else patchState({ error: 'اسمح بفتح النوافذ المنبثقة لهذا الموقع لفتح نسخة الطباعة.' });
  }

  const fileShareSupported = Boolean(file && navigator.share && navigator.canShare?.({ files: [file] }));

  async function share() {
    patchState({ error: '' });
    try {
      await navigator.share({
        files: [file],
        title: caption,
        text: 'برنامج التغذية العلاجية مرفق بصيغة PDF.',
      });
    } catch (err) {
      if (err.name !== 'AbortError') patchState({ error: 'تعذّرت المشاركة من المتصفح. نزّل الملف وأرفقه في واتساب.' });
    }
  }

  const params = new URLSearchParams({ text: caption });
  const phone = normalizePhoneForWhatsApp(patientPhone);
  if (/^[1-9]\d{9,14}$/.test(phone)) params.set('phone', phone);

  return (
    <section dir="rtl" className={styles.panel} aria-label="روشتة التغذية بصيغة PDF">
      <div className={styles.actions}>
        {fileUrl ? (
          <>
            {fileShareSupported && (
              <button type="button" className={styles.primary} onClick={share}>
                مشاركة ملف PDF
              </button>
            )}
            <a className={styles.secondary} href={fileUrl} target="_blank" rel="noreferrer">
              عرض PDF
            </a>
            <a className={styles.primary} href={fileUrl} download={fileName}>
              تنزيل PDF
            </a>
          </>
        ) : (
          <button type="button" className={styles.primary} onClick={prepare} disabled={busy || totalItems === 0}>
            {busy ? 'جاري تجهيز PDF…' : 'إنشاء وتنزيل روشتة PDF'}
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={print} disabled={totalItems === 0}>
          طباعة أو حفظ PDF
        </button>
        {(fileUrl || saveStatus !== 'idle') && (
          <a
            className={styles.secondary}
            href={`https://api.whatsapp.com/send?${params}`}
            target="_blank"
            rel="noreferrer"
          >
            فتح واتساب للإرفاق
          </a>
        )}
      </div>
      {fileUrl && (
        <p className={styles.hint}>
          {fileShareSupported
            ? 'اختَر واتساب من قائمة المشاركة، أو أرفق الملف من داخل المحادثة.'
            : 'افتح محادثة المريض وأرفق ملف PDF من قائمة المرفقات.'}
        </p>
      )}
      {saveStatus === 'saving' && (
        <p role="status" className={styles.hint}>
          جاري حفظ الروشتة في السجل…
        </p>
      )}
      {saveStatus === 'saved' && (
        <p role="status" className={styles.hint}>
          تم حفظ الروشتة في سجل المركز بنجاح ✓
        </p>
      )}
      {saveStatus === 'failed' && (
        <div>
          <p role="alert" className={styles.error}>
            تعذّر حفظ الروشتة في السجل.
          </p>
          <button type="button" className={styles.secondary} onClick={saveHistory}>
            إعادة محاولة الحفظ
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  );
}
