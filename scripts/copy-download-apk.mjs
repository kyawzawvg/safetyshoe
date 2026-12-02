import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const src = path.join(root, 'download-assets', 'Safety.apk');
const dest = path.join(root, 'dist', 'Safety.apk');

if (fs.existsSync(src)) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  console.log('[copy-download-apk] Copied download-assets/Safety.apk -> dist/Safety.apk');
} else {
  console.warn('[copy-download-apk] download-assets/Safety.apk not found; skipping copy.');
}
