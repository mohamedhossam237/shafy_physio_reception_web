import React, { useState, useSyncExternalStore } from 'react';
import { Mic, Square, Sparkles } from 'lucide-react';
import { appendText, isSpeechSupported, useSpeechToText } from '@/components/common/VoiceDictation';

/**
 * One-shot booking dictation: the receptionist says everything at once
 * ("اسمه محمد علي، 35 سنة، مدرس، متزوج، رقمه ...، عنده خشونة ركبة، بكرة الساعة 5 مع د. أحمد")
 * and `onApply(transcript)` distributes it over the booking form fields.
 */
const noopSubscribe = () => () => {};

export default function BookingDictationCard({ onApply, parsing, error }) {
  // Server render assumes support; the browser checks for the Web Speech API.
  const supported = useSyncExternalStore(noopSubscribe, isSpeechSupported, () => true);
  const [transcript, setTranscript] = useState('');
  const [micError, setMicError] = useState('');
  const [filledCount, setFilledCount] = useState(null);
  const { listening, interim, toggle, stop } = useSpeechToText({
    lang: 'ar-EG',
    onFinalText: (chunk) => setTranscript((prev) => appendText(prev, chunk)),
    onError: setMicError,
  });

  const handleApply = async () => {
    if (listening) stop();
    setFilledCount(null);
    const count = await onApply(transcript);
    setFilledCount(count);
  };

  return (
    <div
      className="glass-panel"
      style={{ padding: '20px 24px', border: '1.5px solid #ddd6fe', background: 'linear-gradient(135deg, #faf5ff, #ffffff)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginBottom: '10px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: '#4c1d95' }}>🎙️ سجّل الحجز كله بالصوت</h3>
          <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: '#64748b', fontWeight: 700 }}>
            قل بيانات المريض والحجز مرة واحدة، مثال: «محمد علي، 35 سنة، مدرس، متزوج، رقمه 01012345678، ساكن في الهرم، عنده خشونة ركبة، بكرة الساعة 5 مع دكتور أحمد».
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setMicError('');
            toggle();
          }}
          disabled={!supported && !listening}
          className="btn"
          style={{
            background: listening ? '#dc2626' : '#7c3aed',
            color: '#ffffff',
            padding: '10px 18px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 900,
          }}
        >
          {listening ? <Square size={16} /> : <Mic size={16} />}
          {listening ? 'إيقاف التسجيل' : 'ابدأ التسجيل'}
        </button>
      </div>

      <textarea
        className="form-input"
        rows={3}
        placeholder="النص المُملى سيظهر هنا ويمكنك تعديله قبل التوزيع على الحقول..."
        value={listening && interim ? appendText(transcript, interim) : transcript}
        onChange={(e) => setTranscript(e.target.value)}
        style={{ width: '100%', resize: 'vertical' }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '10px' }}>
        <button
          type="button"
          onClick={handleApply}
          disabled={parsing || !transcript.trim()}
          className="btn btn-primary"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Sparkles size={15} />
          {parsing ? 'جاري توزيع البيانات...' : 'وزّع البيانات على الحقول'}
        </button>
        {transcript && !parsing && (
          <button type="button" className="btn btn-outline" onClick={() => { setTranscript(''); setFilledCount(null); }}>
            مسح النص
          </button>
        )}
        {!supported && (
          <span style={{ fontSize: '0.76rem', color: '#b45309', fontWeight: 800 }}>
            الإملاء الصوتي يحتاج Google Chrome أو Microsoft Edge — يمكنك كتابة النص يدوياً.
          </span>
        )}
        {(micError || error) && (
          <span style={{ fontSize: '0.78rem', color: '#dc2626', fontWeight: 800 }}>{micError || error}</span>
        )}
        {filledCount > 0 && !error && (
          <span style={{ fontSize: '0.78rem', color: '#15803d', fontWeight: 800 }}>
            ✅ تم ملء {filledCount} حقل — راجع البيانات قبل الحفظ.
          </span>
        )}
      </div>
    </div>
  );
}
