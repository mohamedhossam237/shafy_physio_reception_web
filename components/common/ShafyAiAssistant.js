// The Shafy Doctor AI helper of the reception desk, web version of mobile/src/assistant.js.
// Questions go to the same reception AI route the mobile app uses.
import { useRef, useState } from 'react';
import { X, Send } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { PATIENT_PORTAL_BASE_URL } from '@/lib/patientPortal';
import DoctorMascot from './DoctorMascot';

const quick = ['طابور النهارده', 'الحجوزات المعلقة', 'تذكير المنتظرين', 'آراء المرضى', 'دخل النهارده'];

export default function ShafyAiAssistant() {
  const { user, profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([]);
  const counter = useRef(0);
  const name = profile?.name_ar || profile?.name || '';

  const add = (message) => setMessages(current => [...current, { id: ++counter.current, ...message }].slice(-40));

  async function askAi(question) {
    const token = await user.getIdToken();
    const response = await fetch(`${PATIENT_PORTAL_BASE_URL}/api/reception/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ question }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.reply) throw new Error(data.error || 'unavailable');
    return data.reply;
  }

  async function send(value) {
    const question = String(value || '').trim();
    if (!question || busy) return;
    setText('');
    add({ mine: true, reply: question });
    setBusy(true);
    try {
      add({ reply: await askAi(question) });
    } catch {
      add({ reply: 'ما قدرتش أفهم الطلب ده. جرّب مثلاً: «طابور النهارده»، «الحجوزات المعلقة»، «آراء المرضى».' });
    } finally {
      setBusy(false);
    }
  }

  const welcome = `أهلاً${name ? ` ${name}` : ''} 👋 أنا Shafy Doctor AI. قولّي محتاج إيه: أحجز لمريض، أدور على ملف، أو أوريك طابور النهارده.`;

  return (
    <>
      <button type="button" className="shafy-ai-fab" aria-label="مساعد شافي الذكي" onClick={() => setOpen(true)}>
        <DoctorMascot size={42} float />
      </button>

      {open && (
        <div className="shafy-ai-panel" dir="rtl" role="dialog" aria-label="Shafy Doctor AI">
          <div className="shafy-ai-header">
            <DoctorMascot size={40} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="shafy-ai-title">Shafy Doctor AI</div>
              <div className="shafy-ai-sub">{busy ? 'بيكتب…' : 'مساعد الاستقبال'}</div>
            </div>
            <button type="button" className="shafy-ai-close" aria-label="إغلاق المساعد" onClick={() => setOpen(false)}>
              <X size={18} />
            </button>
          </div>

          <div className="shafy-ai-thread">
            <div className="shafy-ai-row">
              <DoctorMascot size={30} />
              <div className="shafy-ai-bubble shafy-ai-bot">{welcome}</div>
            </div>
            {messages.map(message => (message.mine ? (
              <div key={message.id} className="shafy-ai-bubble shafy-ai-mine">{message.reply}</div>
            ) : (
              <div key={message.id} className="shafy-ai-row">
                <DoctorMascot size={30} />
                <div className="shafy-ai-bubble shafy-ai-bot">{message.reply}</div>
              </div>
            )))}
            {busy && (
              <div className="shafy-ai-row">
                <DoctorMascot size={30} />
                <div className="shafy-ai-bubble shafy-ai-bot">…</div>
              </div>
            )}
          </div>

          <div className="shafy-ai-quick">
            {quick.map(label => (
              <button key={label} type="button" className="shafy-ai-chip" disabled={busy} onClick={() => send(label)}>{label}</button>
            ))}
          </div>

          <form className="shafy-ai-composer" onSubmit={(event) => { event.preventDefault(); send(text); }}>
            <input
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="اكتب طلبك…"
              aria-label="اكتب طلبك"
            />
            <button type="submit" aria-label="إرسال" disabled={!text.trim() || busy}>
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
