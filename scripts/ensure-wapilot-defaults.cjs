// lib/wapilotDefaults.js holds the fallback WAPilot account and is kept out of git.
// A clean checkout (CI, Vercel) has no copy, so write one from the environment.
// Without WAPILOT_DEFAULT_TOKEN the token is empty: centers must set their own in Firestore.
const fs = require('node:fs');
const path = require('node:path');

const target = path.join(__dirname, '..', 'lib', 'wapilotDefaults.js');

if (!fs.existsSync(target)) {
  const instanceId = process.env.WAPILOT_DEFAULT_INSTANCE_ID || 'instance5236';
  const token = process.env.WAPILOT_DEFAULT_TOKEN || '';
  fs.writeFileSync(
    target,
    `export const WAPILOT_DEFAULT_INSTANCE_ID = ${JSON.stringify(instanceId)};\n` +
      `export const WAPILOT_DEFAULT_TOKEN = ${JSON.stringify(token)};\n`
  );
  if (!token) console.warn('WAPILOT_DEFAULT_TOKEN is not set: building without a default WhatsApp token.');
}
