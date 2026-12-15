import QRCode from 'qrcode';

// Single source of truth for the patient home-portal link and its QR code.
// Web and mobile must produce the exact same URL, so never derive it from
// window.location (that gives localhost / preview hosts).
export const PATIENT_PORTAL_BASE_URL = 'https://shafyphysioreceptionweb.vercel.app';

export function getPatientPortalUrl(patientId) {
  if (!patientId) return '';
  return `${PATIENT_PORTAL_BASE_URL}/patient-portal/${encodeURIComponent(String(patientId))}`;
}

// Boolean module grid for rendering the QR with plain views (works on native).
export function getQrMatrix(text) {
  const { modules } = QRCode.create(String(text), { errorCorrectionLevel: 'M' });
  const size = modules.size;
  const rows = [];
  for (let r = 0; r < size; r += 1) {
    const row = [];
    for (let c = 0; c < size; c += 1) row.push(Boolean(modules.get(r, c)));
    rows.push(row);
  }
  return rows;
}

// Inline SVG markup (pure JS, works on native and web). Resolves to a string.
export function getQrSvg(text) {
  return QRCode.toString(String(text), { type: 'svg', errorCorrectionLevel: 'M', margin: 1 });
}

// PNG data URL for <img src> on the web. Resolves to a string.
export function getQrDataUrl(text) {
  return QRCode.toDataURL(String(text), { errorCorrectionLevel: 'M', margin: 1, width: 280 });
}
