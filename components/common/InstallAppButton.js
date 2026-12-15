import React, { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

// Chrome fires this once, often before the sidebar mounts, so it is kept at module level.
// _app imports this file to register the listener early.
let savedPrompt = null;
const listeners = new Set();
const publish = (value) => {
  savedPrompt = value;
  listeners.forEach((listener) => listener(value));
};
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    publish(event);
  });
  window.addEventListener('appinstalled', () => publish(null));
}

// Adds a home-screen shortcut: the native dialog where the browser has one, steps otherwise.
export default function InstallAppButton() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(true);
  const [steps, setSteps] = useState('');

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    Promise.resolve().then(() => {
      setInstalled(standalone);
      setPrompt(savedPrompt);
    });
    listeners.add(setPrompt);
    return () => {
      listeners.delete(setPrompt);
    };
  }, []);

  if (installed) return null;

  const add = async () => {
    if (prompt) {
      prompt.prompt();
      await prompt.userChoice;
      publish(null);
      return;
    }
    const ua = window.navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1);
    setSteps((current) => {
      if (current) return '';
      return ios
        ? 'اضغط زر المشاركة في المتصفح، ثم اختر «إضافة إلى الشاشة الرئيسية».'
        : 'افتح قائمة المتصفح (⋮)، ثم اختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».';
    });
  };

  return (
    <div style={{ padding: '0 12px 8px' }}>
      <button
        type="button"
        onClick={add}
        className="side-item"
        style={{ width: '100%', background: 'none', border: '1px dashed #cbd5e1', fontFamily: 'inherit', cursor: 'pointer' }}
      >
        <Smartphone size={18} />
        <span>إضافة اختصار للموبايل</span>
      </button>
      {steps && (
        <p role="status" style={{ margin: '8px 4px 0', fontSize: '0.76rem', fontWeight: 700, lineHeight: 1.7, color: '#475569' }}>
          {steps}
        </p>
      )}
    </div>
  );
}
