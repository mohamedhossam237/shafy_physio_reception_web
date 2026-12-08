// Turns one free spoken booking description (speech-to-text from the reception web
// or mobile app) into structured booking fields, using Fanar AI. The receptionist
// reviews the filled form before saving.
import { fanarChat, replyText } from '@/lib/fanarAi';
import { MARITAL_STATUSES } from '@/lib/utils';

function extractJsonObject(raw) {
  if (!raw) return null;
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

const str = (v, max = 400) => String(v ?? '').trim().slice(0, max);

// Map spoken/feminine forms to the stored values (أعزب / متزوج / مطلق / أرمل).
function normalizeMarital(value) {
  const v = str(value, 30).replace(/[ةه]$/, '').replace(/^ال/, '');
  if (!v) return '';
  if (/^(أعزب|اعزب|عزباء|عزبا|آنس|انس|سنجل)/.test(v)) return 'أعزب';
  if (/^(متزوج|متجوز|مدام)/.test(v)) return 'متزوج';
  if (/^(مطلق|منفصل)/.test(v)) return 'مطلق';
  if (/^(أرمل|ارمل)/.test(v)) return 'أرمل';
  return MARITAL_STATUSES.includes(v) ? v : '';
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function setCors(res) {
  // The reception mobile app calls this route from the device.
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export default async function handler(req, res) {
  setCors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const transcript = str(req.body?.transcript, 3000);
  const today = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.today || '')) ? req.body.today : new Date().toISOString().slice(0, 10);
  const doctors = (Array.isArray(req.body?.doctors) ? req.body.doctors : [])
    .map((d) => ({ id: str(d?.id, 120), name: str(d?.name, 120) }))
    .filter((d) => d.id && d.name)
    .slice(0, 60);

  if (transcript.length < 4) {
    return res.status(400).json({ error: 'النص المُملى قصير جداً — قل بيانات المريض والحجز بالتفصيل.' });
  }

  const systemPrompt = `أنت مساعد استقبال في مركز علاج طبيعي في مصر. ستستلم نصاً مُملى صوتياً بالعامية المصرية (قد يحتوي أخطاء تعرف على الكلام) يصف مريضاً وحجز جلسة.
مهمتك: استخراج البيانات المذكورة فقط وتوزيعها على الحقول. لا تخترع أي معلومة غير مذكورة؛ اترك الحقل "" أو null إن لم يُذكر.
- patientName: اسم المريض كما قيل (بدون كلمات مثل "اسمه" أو "المريض").
- phone: رقم الهاتف أرقاماً إنجليزية فقط بدون مسافات (حوّل الأرقام المنطوقة بالكلام إلى أرقام).
- age: السن رقم صحيح أو null.
- occupation: الوظيفة.
- maritalStatus: واحدة فقط من: ${MARITAL_STATUSES.join(' / ')} (استخدم صيغة المذكر حتى لو المريضة أنثى) أو "".
- address: العنوان أو المنطقة.
- diagnosis: التشخيص أو الشكوى أو سبب الزيارة.
- doctorIndex: رقم الأخصائي من القائمة المرقمة إن ذُكر اسمه، وإلا 0.
- date: تاريخ الحجز بصيغة YYYY-MM-DD. "النهارده" أو "اليوم" = ${today}، "بكرة" = ${addDays(today, 1)}، "بعد بكرة" = ${addDays(today, 2)}. إن لم يُذكر يوم اترك "".
- time: وقت الحجز بصيغة 24 ساعة HH:MM (في مركز علاج طبيعي "الساعة 5" تعني 17:00 ما لم يُقل "الصبح") أو "".
- notes: أي ملاحظات أخرى عن الحجز لم تدخل في الحقول السابقة، أو "".
أعد JSON فقط بدون أي شرح بهذا الشكل:
{"patientName":"","phone":"","age":null,"occupation":"","maritalStatus":"","address":"","diagnosis":"","doctorIndex":0,"date":"","time":"","notes":""}`;

  const userPrompt = `قائمة الأخصائيين المرقمة:\n${doctors.map((d, i) => `${i + 1}. ${d.name}`).join('\n') || '(لا توجد)'}\n\nالنص المُملى:\n"""${transcript}"""`;

  try {
    const resp = await fanarChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { max_tokens: 700, temperature: 0.1 }
    );
    if (!resp.ok) {
      return res.status(resp.status || 502).json({
        error: resp.data?.error?.message || 'تعذّر الاتصال بمحرك Fanar AI حالياً.',
      });
    }
    const parsed = extractJsonObject(replyText(resp));
    if (!parsed || typeof parsed !== 'object') {
      return res.status(502).json({ error: 'لم يتمكن الذكاء الاصطناعي من تنظيم النص. حاول إعادة الإملاء بوضوح أكثر.' });
    }

    const age = Number(parsed.age);
    const doctorIndex = Number(parsed.doctorIndex);
    const marital = normalizeMarital(parsed.maritalStatus);
    const date = str(parsed.date, 10);
    const time = str(parsed.time, 5);

    return res.status(200).json({
      fields: {
        patientName: str(parsed.patientName, 120),
        phone: str(parsed.phone, 20).replace(/[^\d+]/g, ''),
        age: Number.isFinite(age) && age > 0 && age <= 120 ? Math.round(age) : null,
        occupation: str(parsed.occupation, 120),
        maritalStatus: marital,
        address: str(parsed.address, 300),
        diagnosis: str(parsed.diagnosis, 400),
        doctorId: Number.isInteger(doctorIndex) && doctorIndex >= 1 && doctorIndex <= doctors.length ? doctors[doctorIndex - 1].id : '',
        date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '',
        time: /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '',
        notes: str(parsed.notes, 600),
      },
    });
  } catch (err) {
    console.error('parse-booking error:', err);
    return res.status(500).json({ error: 'حدث خطأ أثناء تحليل النص المُملى.' });
  }
}
