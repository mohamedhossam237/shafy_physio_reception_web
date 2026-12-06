import { fanarChat, replyText } from '@/lib/fanarAi';
import { CLINICAL_GOALS, foods, foodsById } from '@/lib/nutritionCatalog';

function extractJsonObject(raw) {
  if (!raw) return null;
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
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

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const {
      patientName = '',
      diagnosis = '',
      clinicalGoal = 'anti_inflammatory',
      targetCalories = 1800,
      targetProtein = 110,
      waterTargetLiters = 2.5,
      notes = '',
    } = req.body || {};

    const goalLabel = CLINICAL_GOALS.find((g) => g.id === clinicalGoal)?.label || 'تغذية علاجية متوازنة';

    // Provide a compact catalog index so Fanar selects real verified food IDs from our library
    const catalogSummary = foods
      .slice(0, 120)
      .map((f) => `${f.id}|${f.name}|${f.category}|${f.values?.energy || 0}kcal|${f.values?.protein || 0}gP|def:${f.defaultAmount || 100}g`)
      .join('\n');

    const systemPrompt = `أنت أخصائي تغذية علاجية وتأهيل طبي معتمد في مركز شافي للعلاج الطبيعي.
مهمتك تصميم خطة وجبات يومية دقيقة (إفطار، غداء، عشاء، وجبة خفيفة) لحالة المريض باستخدام أصناف من القائمة المزوّدة فقط عبر معرفها (foodId).
أجب بكائن JSON صالح فقط بدون أي نص إضافي خارج JSON، بهذا الهيكل بالضبط:
{
  "targetCalories": 1800,
  "targetProtein": 110,
  "waterTargetLiters": 2.6,
  "supplementsNotes": "مكملات ومشروبات داعمة مقترحة للحالة",
  "generalNotes": "3 إلى 4 تعليمات عملية محددة باللغة العربية للنقاط",
  "meals": {
    "breakfast": [{ "foodId": "...", "amount": 150, "note": "ملاحظة تحضير قصيرة" }],
    "lunch": [{ "foodId": "...", "amount": 160, "note": "..." }],
    "dinner": [{ "foodId": "...", "amount": 150, "note": "..." }],
    "snack": [{ "foodId": "...", "amount": 120, "note": "..." }]
  }
}
احرص على اختيار 2–3 أصناف متكاملة لكل وجبة تتوافق مع السعرات والبروتين المستهدف والحالة الطبية.`;

    const userPrompt = `بيانات الحالة:
- المريض: ${patientName || 'مريض تأهيل'}
- التشخيص / الحالة: ${diagnosis || 'تأهيل علاج طبيعي عام'}
- الهدف العلاجي: ${goalLabel}
- السعرات المستهدفة: ${targetCalories} سعرة | البروتين المستهدف: ${targetProtein} جم | الماء: ${waterTargetLiters} لتر
- ملاحظات إضافية / حساسيات / تفضيلات: ${notes || 'لا توجد ملاحظات إضافية'}

قائمة الأصناف المتاحة (foodId|الاسم|الفئة|السعرات|البروتين|الحصة):
${catalogSummary}`;

    const resp = await fanarChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      { max_tokens: 1400, temperature: 0.25 }
    );

    if (!resp.ok) {
      return res.status(resp.status || 502).json({
        error: resp.data?.error?.message || 'تعذّر الاتصال بمحرك Fanar AI حالياً.',
      });
    }

    const raw = replyText(resp);
    const parsed = extractJsonObject(raw);
    if (!parsed || !parsed.meals) {
      return res.status(502).json({ error: 'استجابة الذكاء الاصطناعي لم تكن بالتنسيق المتوقع. حاول مرة أخرى.' });
    }

    // Validate & sanitize foodIds against our verified catalog
    const cleanMeals = { breakfast: [], lunch: [], dinner: [], snack: [] };
    for (const slot of ['breakfast', 'lunch', 'dinner', 'snack']) {
      const items = Array.isArray(parsed.meals?.[slot]) ? parsed.meals[slot] : [];
      cleanMeals[slot] = items
        .filter((entry) => entry && foodsById[entry.foodId])
        .slice(0, 5)
        .map((entry) => ({
          foodId: entry.foodId,
          amount: Number(entry.amount) > 0 ? Number(entry.amount) : foodsById[entry.foodId].defaultAmount || 100,
          note: String(entry.note || '').trim(),
        }));
    }

    return res.status(200).json({
      source: 'fanar_c2_27b',
      targetCalories: Number(parsed.targetCalories) || Number(targetCalories) || 1800,
      targetProtein: Number(parsed.targetProtein) || Number(targetProtein) || 110,
      waterTargetLiters: Number(parsed.waterTargetLiters) || Number(waterTargetLiters) || 2.5,
      supplementsNotes: String(parsed.supplementsNotes || '').trim(),
      generalNotes: String(parsed.generalNotes || '').trim(),
      meals: cleanMeals,
    });
  } catch (err) {
    console.error('Error in /api/nutrition/ai-suggest:', err);
    return res.status(500).json({ error: 'حدث خطأ أثناء توليد الخطة الغذائية بالذكاء الاصطناعي.' });
  }
}
