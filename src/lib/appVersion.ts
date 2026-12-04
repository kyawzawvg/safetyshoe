export const APP_VERSION = '2.0.0';
export const VERSION_CHECK_URL = 'https://safetyshoe.onrender.com/version.json';
export const APK_DOWNLOAD_URL = 'https://safetyshoe.onrender.com/download';

function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number(n) || 0);
  const pb = b.split('.').map((n) => Number(n) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

export async function checkForApkUpdate(): Promise<{
  hasUpdate: boolean;
  latestVersion?: string;
  notes?: string;
}> {
  try {
    const res = await fetch(`${VERSION_CHECK_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { hasUpdate: false };
    const data = (await res.json()) as { version?: string; notes?: string };
    if (data.version && compareSemver(data.version, APP_VERSION) > 0) {
      return { hasUpdate: true, latestVersion: data.version, notes: data.notes };
    }
    return { hasUpdate: false };
  } catch {
    return { hasUpdate: false };
  }
}
