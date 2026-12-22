/**
 * Security utilities for CE-NPU Robotics Competition Web App
 * - HTML & CSV formula injection neutralization
 * - Strict URL allowlisting (Apps Script / Google Drive / Data images)
 * - Client-side file upload allowlist + magic-byte signature verification
 * - Safe popup printing without reverse tabnabbing or inline JS handlers
 */

export const MAX_UPLOAD_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file
export const MAX_UPLOAD_TOTAL_BYTES = 15 * 1024 * 1024; // 15 MB per submission
export const MAX_UPLOAD_FILES = 10;

export const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_UPLOAD_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf']);

/**
 * Escapes HTML special characters including single quotes.
 */
export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Neutralizes Spreadsheet / CSV Formula Injection (DDE / Excel / Google Sheets).
 * Cells beginning with =, +, -, @, Tab, or CR are prefixed with a single quote.
 */
export function sanitizeCsvCell(v: unknown): string {
  let s = String(v ?? '');
  if (/^[\t\r\n]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

/**
 * Validates that a Google Apps Script Web App URL points strictly to script.google.com over HTTPS.
 * Prevents SSRF and admin credential exfiltration via tampered localStorage or form inputs.
 */
export function isAllowedScriptUrl(rawUrl: string): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.hostname !== 'script.google.com') return false;
    return /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

/**
 * Validates that an external Google Drive / Docs link is strictly HTTPS on trusted Google hosts.
 * Blocks javascript:, data:, and arbitrary redirect URLs.
 */
export function isSafeDriveUrl(rawUrl: string | undefined | null): boolean {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'drive.google.com' ||
      parsed.hostname === 'docs.google.com'
    );
  } catch {
    return false;
  }
}

/**
 * Validates a generated canvas/barcode data URI before embedding into printable HTML.
 */
export function isSafeDataImageUrl(rawUrl: string | undefined | null): boolean {
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(String(rawUrl || ''));
}

/**
 * Verifies actual file magic bytes (JPEG, PNG, WebP, PDF) so renamed scripts/HTML/SVG cannot pass.
 */
async function verifyFileMagicBytes(file: File): Promise<'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | null> {
  try {
    const slice = file.slice(0, 16);
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 4) return null;

    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return 'image/png';
    }
    // PDF: 25 50 44 46 (%PDF)
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return 'application/pdf';
    }
    // WebP: RIFF....WEBP
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
    return null;
  } catch {
    return null;
  }
}

export async function validateUploadFile(
  file: File,
  currentCount: number,
  currentTotalBytes: number
): Promise<{ ok: true; verifiedMime: string; safeName: string } | { ok: false; error: string }> {
  if (currentCount >= MAX_UPLOAD_FILES) {
    return { ok: false, error: `อัปโหลดได้สูงสุด ${MAX_UPLOAD_FILES} ไฟล์ต่อครั้ง` };
  }
  if (file.size <= 0) {
    return { ok: false, error: `ไฟล์ ${file.name} ว่างเปล่าหรือไม่ถูกต้อง` };
  }
  if (file.size > MAX_UPLOAD_FILE_BYTES) {
    return {
      ok: false,
      error: `ไฟล์ ${file.name} มีขนาดเกิน 5 MB กรุณาย่อขนาดไฟล์ก่อนอัปโหลด`,
    };
  }
  if (currentTotalBytes + file.size > MAX_UPLOAD_TOTAL_BYTES) {
    return {
      ok: false,
      error: 'ขนาดไฟล์รวมทั้งหมดเกิน 15 MB กรุณาลดขนาดไฟล์ก่อนอัปโหลด',
    };
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error: `ไม่อนุญาตไฟล์ชนิด .${ext || 'unknown'} (รองรับเฉพาะ JPG, PNG, WebP และ PDF เท่านั้น)`,
    };
  }

  if (file.type && !ALLOWED_UPLOAD_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      ok: false,
      error: `ชนิดไฟล์ไม่รองรับ (${file.type}) — รองรับเฉพาะรูปภาพ JPG/PNG/WebP และไฟล์ PDF`,
    };
  }

  const verifiedMime = await verifyFileMagicBytes(file);
  if (!verifiedMime) {
    return {
      ok: false,
      error: `เนื้อหาไฟล์ ${file.name} ไม่ตรงกับรูปแบบ JPG, PNG, WebP หรือ PDF ที่ปลอดภัย`,
    };
  }

  const baseName = file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9ก-๙ _-]/g, '-')
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'document';
  const normalizedExt =
    verifiedMime === 'application/pdf'
      ? 'pdf'
      : verifiedMime === 'image/png'
      ? 'png'
      : verifiedMime === 'image/webp'
      ? 'webp'
      : 'jpg';

  return {
    ok: true,
    verifiedMime,
    safeName: `${baseName}.${normalizedExt}`,
  };
}

/**
 * Safely opens a print preview popup without reverse-tabnabbing or inline onclick handlers
 * (strict CSP compatible).
 */
export function openSafePrintWindow(html: string, width = 1024, height = 780): void {
  const win = window.open('', '_blank', `width=${width},height=${height}`);
  if (!win) return;
  try {
    win.opener = null;
  } catch {
    // ignore if browser locks opener
  }
  win.document.open();
  win.document.write(html);
  win.document.close();

  const bindPrintButtons = () => {
    const buttons = win.document.querySelectorAll('[data-print-trigger]');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => win.print());
    });
  };

  if (win.document.readyState === 'loading') {
    win.document.addEventListener('DOMContentLoaded', bindPrintButtons, { once: true });
  } else {
    bindPrintButtons();
  }
}
