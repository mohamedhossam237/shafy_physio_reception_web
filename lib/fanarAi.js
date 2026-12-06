// Server-side chat call to Fanar AI (matching Shafy_doctor/lib/askShafy/aiChat.js).
export const GROUNDED_FANAR_MODEL = 'Fanar-C-2-27B';
const FANAR_URL = 'https://api.fanar.qa/v1/chat/completions';

export async function fanarChat(
  messages,
  { max_tokens = 1200, temperature = 0.2, response_format, timeoutMs = 50000, apiKey } = {}
) {
  const key = (apiKey || process.env.FANAR_API_KEY || '').trim();
  if (!key) {
    return { ok: false, status: 500, data: { error: { message: 'Missing FANAR_API_KEY' } } };
  }
  const headers = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
  const org = (process.env.FANAR_ORG || '').trim();
  if (org) headers['X-Organization'] = org;

  const body = {
    model: GROUNDED_FANAR_MODEL,
    messages,
    max_tokens,
    temperature,
  };
  if (response_format) body.response_format = response_format;

  try {
    const response = await fetch(FANAR_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch (err) {
    return {
      ok: false,
      status: err?.name === 'TimeoutError' ? 504 : 503,
      data: { error: { message: 'AI provider did not respond in time' } },
    };
  }
}

export const replyText = (resp) =>
  String(resp?.data?.choices?.[0]?.message?.content || '').trim();
