import appConfig from '../app.json';

// The APK is published as a GitHub release whose tag is the version (e.g. v1.0.1).
const RELEASES_API = 'https://api.github.com/repos/mohamedhossam237/shafy_physio_reception_web/releases/latest';

export const APP_VERSION = appConfig.expo.version;

function parseVersion(value) {
  return String(value || '')
    .replace(/^v/i, '')
    .split('.')
    .map(part => parseInt(part, 10) || 0);
}

export function isNewerVersion(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

// Resolves to { version, url, notes } when a newer release with an APK exists, otherwise null.
export async function checkForAppUpdate() {
  const response = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } });
  if (!response.ok) return null;
  const release = await response.json();
  if (!release?.tag_name || !isNewerVersion(release.tag_name, APP_VERSION)) return null;
  const apk = (release.assets || []).find(asset => /\.apk$/i.test(asset.name || ''));
  if (!apk?.browser_download_url) return null;
  return {
    version: String(release.tag_name).replace(/^v/i, ''),
    url: apk.browser_download_url,
    notes: release.body || '',
  };
}
