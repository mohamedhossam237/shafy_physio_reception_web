import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

export const VOICE_LANGS = [
  { id: 'ar-EG', label: 'عربي (مصر)' },
  { id: 'ar-SA', label: 'عربي (فصحى)' },
  { id: 'en-US', label: 'English' },
];

export function isSpeechSupported() {
  return typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

/**
 * Browser speech-to-text (Web Speech API). Final chunks go to onFinalText; the
 * in-progress phrase is exposed as `interim`. Only one recognizer runs at a time.
 */
let activeStop = null;

export function useSpeechToText({ lang = 'ar-EG', onFinalText, onError } = {}) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const recognitionRef = useRef(null);
  const onFinalRef = useRef(onFinalText);
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onFinalRef.current = onFinalText;
    onErrorRef.current = onError;
  }, [onFinalText, onError]);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // noop
    }
    recognitionRef.current = null;
    setListening(false);
    setInterim('');
  }, []);

  const start = useCallback(() => {
    const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      onErrorRef.current?.('المتصفح لا يدعم الإملاء الصوتي — استخدم Google Chrome أو Microsoft Edge.');
      return;
    }
    if (activeStop) activeStop();

    const recognition = new SR();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interimText = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalChunk += `${transcript} `;
        else interimText += transcript;
      }
      setInterim(interimText);
      if (finalChunk.trim()) onFinalRef.current?.(finalChunk.trim());
    };
    recognition.onerror = (e) => {
      if (e?.error === 'no-speech' || e?.error === 'aborted') return;
      onErrorRef.current?.(
        e?.error === 'not-allowed'
          ? 'لم يتم السماح بالمايكروفون — فعّل صلاحية المايكروفون من إعدادات المتصفح.'
          : 'تعذر تشغيل الإملاء الصوتي، حاول مرة أخرى.'
      );
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
        setListening(false);
        setInterim('');
      }
    };

    recognitionRef.current = recognition;
    activeStop = stop;
    try {
      recognition.start();
      setListening(true);
    } catch {
      onErrorRef.current?.('تعذر تشغيل المايكروفون.');
    }
  }, [lang, stop]);

  useEffect(() => () => {
    if (activeStop === stop) activeStop = null;
    try {
      recognitionRef.current?.stop();
    } catch {
      // noop
    }
  }, [stop]);

  return { listening, interim, start, stop, toggle: listening ? stop : start };
}

/** Small mic button that appends dictated text into a field via onAppend(text). */
export function MicButton({ lang = 'ar-EG', onAppend, onError, title = 'إملاء صوتي', size = 15 }) {
  const { listening, interim, toggle } = useSpeechToText({ lang, onFinalText: onAppend, onError });
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <button
        type="button"
        onClick={toggle}
        title={listening ? 'إيقاف الإملاء' : title}
        aria-pressed={listening}
        style={{
          width: '30px',
          height: '30px',
          borderRadius: '9px',
          border: listening ? '1.5px solid #dc2626' : '1px solid #cbd5e1',
          background: listening ? '#fee2e2' : '#ffffff',
          color: listening ? '#dc2626' : '#0f766e',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          animation: listening ? 'pulse 1.2s ease-in-out infinite' : 'none',
          flexShrink: 0,
        }}
      >
        {listening ? <Square size={size - 3} /> : <Mic size={size} />}
      </button>
      {listening && interim && (
        <span style={{ fontSize: '0.72rem', color: '#64748b', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {interim}…
        </span>
      )}
    </span>
  );
}

export const appendText = (prev, chunk) => {
  const base = String(prev || '').trimEnd();
  return base ? `${base} ${chunk}` : chunk;
};

/**
 * Form label with a mic button: dictated Arabic text is appended to `value`
 * through `onChange(nextValue)`.
 */
export function DictationLabel({ children, value, onChange, lang = 'ar-EG' }) {
  const [error, setError] = useState('');
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '6px' }}>
      <label className="form-label" style={{ margin: 0 }}>{children}</label>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        {error && <span style={{ fontSize: '0.7rem', color: '#dc2626', fontWeight: 700 }}>{error}</span>}
        <MicButton
          lang={lang}
          onAppend={(chunk) => {
            setError('');
            onChange(appendText(value, chunk));
          }}
          onError={setError}
        />
      </span>
    </div>
  );
}
