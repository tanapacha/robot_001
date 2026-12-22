import React, { useEffect, useMemo, useState } from 'react';
import JsBarcode from 'jsbarcode';
import {
  CreditCard,
  Download,
  Plus,
  Printer,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { StaffMember } from '../types';
import { addStaffMemberAdmin, deleteStaffMemberAdmin } from '../services/competitionService';
import { escapeHtml, isSafeDataImageUrl, openSafePrintWindow } from '../utils/security';

interface StaffBadgeDeckProps {
  adminKey: string;
  isAdmin?: boolean;
  staffMembers: StaffMember[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

type StaffBadgeTheme = 'crimson_gold' | 'titanium_neon' | 'ceramic_pearl';

const THEME_OPTIONS: { id: StaffBadgeTheme; label: string }[] = [
  { id: 'crimson_gold', label: 'A: Crimson & Gold Foil' },
  { id: 'titanium_neon', label: 'B: Titanium Neon' },
  { id: 'ceramic_pearl', label: 'C: Ceramic Pearl' },
];

function generateStaffBarcode(code: string): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, code, {
    format: 'CODE128',
    lineColor: '#111111',
    background: '#ffffff',
    width: 2.6,
    height: 76,
    margin: 14,
    displayValue: true,
    font: 'monospace',
    fontSize: 18,
    fontOptions: 'bold',
    textMargin: 6,
  });
  return canvas.toDataURL('image/png');
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function downloadStaffBadgePng(
  staff: StaffMember,
  barcodeUrl: string,
  theme: StaffBadgeTheme
) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1380;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isLight = theme === 'ceramic_pearl';
  const isTitanium = theme === 'titanium_neon';

  // Background
  const bg = ctx.createLinearGradient(0, 0, 900, 1380);
  if (theme === 'crimson_gold') {
    bg.addColorStop(0, '#b91c1c');
    bg.addColorStop(0.52, '#7f1218');
    bg.addColorStop(1, '#3a060a');
  } else if (theme === 'titanium_neon') {
    bg.addColorStop(0, '#171920');
    bg.addColorStop(0.55, '#0d0f14');
    bg.addColorStop(1, '#07080b');
  } else {
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.6, '#f8fafc');
    bg.addColorStop(1, '#f1f5f9');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1380);

  if (theme === 'crimson_gold') {
    // Left vertical dark-gold ribbon
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(0, 0, 110, 1380);
    ctx.strokeStyle = 'rgba(253,224,71,0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.lineTo(110, 1380);
    ctx.stroke();

    // Vertical ribbon text
    ctx.save();
    ctx.translate(56, 260);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ALL ACCESS', 0, 8);
    ctx.restore();

    ctx.save();
    ctx.translate(56, 1140);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CE • NPU 2570', 0, 8);
    ctx.restore();

    // Top metallic gold bar
    const goldBar = ctx.createLinearGradient(0, 0, 900, 0);
    goldBar.addColorStop(0, '#b45309');
    goldBar.addColorStop(0.35, '#fef08a');
    goldBar.addColorStop(0.65, '#ffffff');
    goldBar.addColorStop(1, '#f59e0b');
    ctx.fillStyle = goldBar;
    ctx.fillRect(0, 0, 900, 18);

    // Circuit ornament circles
    ctx.strokeStyle = 'rgba(253,224,71,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(780, 260, 180, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(780, 260, 120, 0, Math.PI * 2);
    ctx.stroke();
  } else if (theme === 'titanium_neon') {
    // Neon crimson laser right edge
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(884, 0, 16, 1380);
    // Radar circles
    ctx.strokeStyle = 'rgba(239,68,68,0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(790, 200, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(790, 200, 120, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Ceramic Pearl sculpted crimson header
    const hdr = ctx.createLinearGradient(0, 0, 900, 420);
    hdr.addColorStop(0, '#e11d25');
    hdr.addColorStop(1, '#9f1219');
    ctx.fillStyle = hdr;
    ctx.beginPath();
    ctx.roundRect(0, 0, 900, 420, [0, 0, 64, 64]);
    ctx.fill();
  }

  // Lanyard punch hole
  ctx.fillStyle = isTitanium ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.roundRect(theme === 'crimson_gold' ? 430 : 375, 52, 150, 24, 12);
  ctx.fill();

  const contentX = theme === 'crimson_gold' ? 160 : 76;
  const contentW = theme === 'crimson_gold' ? 680 : 748;

  // Header brand
  ctx.textAlign = 'left';
  ctx.fillStyle = theme === 'crimson_gold' ? '#fde68a' : isTitanium ? '#f87171' : '#ffffff';
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText('EDU ZERO ERROR • 2570', contentX, 154);

  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.78)';
  ctx.font = '500 24px -apple-system, sans-serif';
  ctx.fillText('ภารกิจไร้พลาด • คณะครุศาสตร์ มหาวิทยาลัยนครพนม', contentX, 198);

  if (theme === 'ceramic_pearl') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 76px -apple-system, sans-serif';
    ctx.fillText('STAFF', contentX, 310);
    ctx.fillStyle = '#fee2e2';
    ctx.font = '500 26px -apple-system, sans-serif';
    ctx.fillText('คณะกรรมการจัดการแข่งขัน', contentX, 360);
  } else {
    // STAFF Pill
    ctx.fillStyle = isTitanium ? '#dc2626' : '#ffffff';
    ctx.beginPath();
    ctx.roundRect(contentX, 245, 220, 60, 30);
    ctx.fill();

    ctx.fillStyle = isTitanium ? '#ffffff' : '#7f1218';
    ctx.font = '900 28px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STAFF', contentX + 110, 285);

    ctx.textAlign = 'left';
    ctx.fillStyle = isTitanium ? '#f87171' : '#fde68a';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(isTitanium ? 'AUTHORIZED CREW' : 'VIP ORGANIZER', contentX + 245, 284);
  }

  // Name & Position Block
  const nameY = isLight ? 520 : 410;
  ctx.fillStyle = isLight ? '#dc2626' : 'rgba(255,255,255,0.58)';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('NAME & POSITION', contentX, nameY);

  ctx.fillStyle = isLight ? '#111318' : '#ffffff';
  ctx.font = '800 54px -apple-system, sans-serif';
  ctx.fillText(staff.fullName.slice(0, 24), contentX, nameY + 70);

  ctx.fillStyle = theme === 'crimson_gold' ? '#fde68a' : isTitanium ? '#fca5a5' : '#b91c1c';
  ctx.font = '700 32px -apple-system, sans-serif';
  ctx.fillText(staff.roleTitle.slice(0, 30), contentX, nameY + 124);

  // Spec Row
  const specY = nameY + 190;
  ctx.strokeStyle = isLight ? 'rgba(17,19,24,0.14)' : 'rgba(253,224,71,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(contentX, specY);
  ctx.lineTo(contentX + contentW, specY);
  ctx.stroke();

  ctx.fillStyle = isLight ? '#64748b' : 'rgba(255,255,255,0.55)';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('วันแข่งขัน', contentX, specY + 46);
  ctx.fillText('โซนปฏิบัติงาน / สิทธิ์', contentX + 320, specY + 46);

  ctx.fillStyle = isLight ? '#111318' : '#ffffff';
  ctx.font = '700 26px -apple-system, sans-serif';
  ctx.fillText('18 มกราคม 2570', contentX, specY + 86);
  ctx.fillStyle = theme === 'crimson_gold' ? '#fde68a' : '#dc2626';
  ctx.fillText('ARENA + HQ (ALL ACCESS)', contentX + 320, specY + 86);

  // Barcode Box
  const barBoxY = 950;
  const barBoxH = 260;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle =
    theme === 'crimson_gold'
      ? 'rgba(253,224,71,0.7)'
      : isTitanium
      ? 'rgba(239,68,68,0.55)'
      : 'rgba(17,19,24,0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(contentX, barBoxY, contentW, barBoxH, 24);
  ctx.fill();
  ctx.stroke();

  const barImg = await loadImage(barcodeUrl);
  if (barImg) {
    const drawW = Math.min(contentW - 60, 600);
    const ratio = barImg.height / barImg.width;
    const drawH = Math.min(barBoxH - 44, drawW * ratio);
    const finalW = drawH / ratio;
    ctx.drawImage(
      barImg,
      contentX + (contentW - finalW) / 2,
      barBoxY + (barBoxH - drawH) / 2,
      finalW,
      drawH
    );
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = isLight ? '#64748b' : 'rgba(255,255,255,0.68)';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('OFFICIAL STAFF PASS • kharusatworkflow.me', contentX + contentW / 2, 1290);

  const link = document.createElement('a');
  link.download = `${staff.staffCode}_STAFF_${theme.toUpperCase()}_${staff.fullName.replace(/\s+/g, '_')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function openPrintableStaffBadges(
  staffList: StaffMember[],
  barcodeMap: Record<string, string>,
  theme: StaffBadgeTheme
) {
  const cardsHtml = staffList
    .map((s) => {
      const rawBarUrl = barcodeMap[s.staffCode] || '';
      const barUrl = isSafeDataImageUrl(rawBarUrl) ? rawBarUrl : '';
      if (theme === 'crimson_gold') {
        return `
          <div class="badge badge-crimson">
            <div class="gold-top"></div>
            <div class="v-ribbon"><span>ALL ACCESS</span><span>CE • NPU 2570</span></div>
            <div class="inner-crimson">
              <div class="punch"></div>
              <div class="kicker-gold">EDU ZERO ERROR</div>
              <div class="sub">ภารกิจไร้พลาด • คณะครุศาสตร์ มนพ.</div>
              <div class="pill-row"><span class="pill-white">STAFF</span><span class="vip">VIP ORGANIZER</span></div>
              <div class="label">NAME &amp; POSITION</div>
              <div class="name">${escapeHtml(s.fullName)}</div>
              <div class="role-gold">${escapeHtml(s.roleTitle)}</div>
              <div class="spec-grid">
                <div><small>วันแข่งขัน</small><strong>18 ม.ค. 2570</strong></div>
                <div><small>โซนปฏิบัติงาน</small><strong style="color:#fde68a">ARENA + HQ</strong></div>
              </div>
              <div class="barcode-wrap gold-border">${barUrl ? `<img src="${barUrl}" alt="${escapeHtml(s.staffCode)}" />` : ''}</div>
            </div>
          </div>`;
      }
      if (theme === 'titanium_neon') {
        return `
          <div class="badge badge-titanium">
            <div class="neon-edge"></div>
            <div class="inner-full">
              <div class="punch punch-dark"></div>
              <div class="top-row">
                <div><div class="kicker-red">CE • NPU 2570</div><div class="title-sm">EDU ZERO ERROR</div></div>
                <span class="pill-red">STAFF</span>
              </div>
              <div class="crew-box">
                <div class="kicker-red">● AUTHORIZED CREW</div>
                <div class="name">${escapeHtml(s.fullName)}</div>
                <div class="role-pink">${escapeHtml(s.roleTitle)}</div>
              </div>
              <div class="spec-grid dark-spec">
                <div><small>ภารกิจ</small><strong>ภารกิจไร้พลาด</strong></div>
                <div><small>ระดับสิทธิ์</small><strong style="color:#f87171">LEVEL 01</strong></div>
              </div>
              <div class="barcode-wrap">${barUrl ? `<img src="${barUrl}" alt="${escapeHtml(s.staffCode)}" />` : ''}</div>
            </div>
          </div>`;
      }
      return `
        <div class="badge badge-ceramic">
          <div class="ceramic-hdr">
            <div class="punch"></div>
            <div class="top-row" style="margin-top:8px"><span style="font-family:monospace;font-size:10px;font-weight:700">EDU ZERO ERROR</span><span style="font-family:monospace;font-size:10px">2570</span></div>
            <div style="font-size:26px;font-weight:900;line-height:1;margin-top:6px">STAFF</div>
            <div style="font-size:10.5px;opacity:0.9;margin-top:3px">คณะกรรมการจัดการแข่งขัน</div>
          </div>
          <div class="ceramic-body">
            <div class="kicker-red">COMMITTEE MEMBER</div>
            <div class="name" style="color:#111318">${escapeHtml(s.fullName)}</div>
            <div class="role-chip">${escapeHtml(s.roleTitle)}</div>
            <div class="spec-grid light-spec">
              <div><small>หน่วยงาน</small><strong>คณะครุศาสตร์ มนพ.</strong></div>
              <div><small>วันที่</small><strong>18 ม.ค. 2570</strong></div>
            </div>
            <div class="barcode-wrap light-border">${barUrl ? `<img src="${barUrl}" alt="${escapeHtml(s.staffCode)}" />` : ''}</div>
          </div>
        </div>`;
    })
    .join('');

  openSafePrintWindow(`<!doctype html>
  <html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>ชุดบัตรประจำตัวสตาฟ — EDU ZERO ERROR ภารกิจไร้พลาด</title>
    <style>
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: 'IBM Plex Sans Thai', -apple-system, sans-serif; margin: 0; padding: 20px; background: #f1f5f9; color: #111318; }
      .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
      .toolbar button { padding: 10px 18px; background: #b91c1c; color: #fff; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
      .grid { display: grid; grid-template-columns: repeat(2, 8.6cm); gap: 16px; justify-content: center; }
      .badge { width: 8.6cm; height: 13.2cm; border-radius: 18px; overflow: hidden; position: relative; page-break-inside: avoid; }
      .badge-crimson { background: linear-gradient(155deg, #b91c1c 0%, #7f1218 52%, #3a060a 100%); color: #fff; border: 1.5px solid rgba(253,224,71,0.45); }
      .badge-titanium { background: linear-gradient(160deg, #171920 0%, #0d0f14 55%, #07080b 100%); color: #fff; border: 1.5px solid rgba(239,68,68,0.55); }
      .badge-ceramic { background: linear-gradient(160deg, #ffffff 0%, #f8fafc 60%, #f1f5f9 100%); color: #111318; border: 1.5px solid rgba(215,25,32,0.25); }
      .gold-top { position: absolute; top: 0; left: 0; right: 0; height: 6px; background: linear-gradient(90deg, #b45309, #fef08a, #fff, #f59e0b); }
      .v-ribbon { position: absolute; top: 0; bottom: 0; left: 0; width: 32px; background: rgba(0,0,0,0.34); border-right: 1px solid rgba(253,224,71,0.3); display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 18px 0; }
      .v-ribbon span { writing-mode: vertical-rl; font-family: monospace; font-size: 9px; font-weight: 700; letter-spacing: 0.1em; color: #fde68a; }
      .inner-crimson { height: 100%; display: flex; flex-direction: column; padding: 16px 16px 14px 44px; }
      .inner-full { height: 100%; display: flex; flex-direction: column; padding: 16px 18px 14px; }
      .neon-edge { position: absolute; top: 0; bottom: 0; right: 0; width: 6px; background: #ef4444; }
      .punch { width: 46px; height: 8px; border-radius: 99px; background: rgba(0,0,0,0.35); margin: 0 auto 10px; }
      .punch-dark { background: rgba(255,255,255,0.16); }
      .kicker-gold { font-family: monospace; font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; color: #fde68a; }
      .kicker-red { font-family: monospace; font-size: 10px; font-weight: 800; letter-spacing: 0.08em; color: #f87171; }
      .badge-ceramic .kicker-red { color: #dc2626; }
      .sub { font-size: 10px; opacity: 0.8; margin-top: 2px; }
      .pill-row, .top-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .pill-row { justify-content: flex-start; margin-top: 14px; }
      .pill-white { padding: 3px 12px; border-radius: 99px; background: #fff; color: #7f1218; font-size: 11px; font-weight: 900; }
      .pill-red { padding: 4px 10px; border-radius: 8px; background: #dc2626; color: #fff; font-family: monospace; font-size: 11px; font-weight: 900; }
      .vip { font-family: monospace; font-size: 10px; font-weight: 700; color: #fde68a; }
      .label { margin-top: 14px; font-family: monospace; font-size: 9px; opacity: 0.6; letter-spacing: 0.1em; }
      .name { margin-top: 4px; font-size: 19px; font-weight: 800; line-height: 1.2; }
      .role-gold { margin-top: 4px; font-size: 12.5px; font-weight: 700; color: #fde68a; }
      .role-pink { margin-top: 4px; font-size: 12px; font-weight: 700; color: #fecaca; }
      .role-chip { display: inline-block; margin-top: 6px; padding: 3px 10px; border-radius: 99px; background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; font-size: 11px; font-weight: 700; }
      .title-sm { font-size: 14px; font-weight: 900; }
      .crew-box { margin-top: 16px; padding: 12px; border-radius: 14px; background: rgba(220,38,38,0.18); border: 1px solid rgba(239,68,68,0.35); }
      .spec-grid { margin-top: 14px; padding-top: 10px; border-top: 1px solid rgba(253,224,71,0.22); display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 10.5px; }
      .spec-grid small { display: block; opacity: 0.62; font-size: 9.5px; }
      .dark-spec { border-top: 0; }
      .dark-spec > div { padding: 8px; border-radius: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); }
      .light-spec { border-top-color: #e2e8f0; }
      .ceramic-hdr { padding: 16px 18px 18px; color: #fff; background: linear-gradient(145deg, #e11d25, #9f1219); border-bottom-left-radius: 22px; border-bottom-right-radius: 22px; }
      .ceramic-body { padding: 16px 18px 14px; display: flex; flex-direction: column; height: calc(13.2cm - 134px); }
      .barcode-wrap { margin-top: auto; background: #fff; border-radius: 12px; padding: 7px 6px; text-align: center; }
      .gold-border { border: 2px solid rgba(253,224,71,0.65); }
      .light-border { border: 1px solid #e2e8f0; }
      .barcode-wrap img { width: 100%; max-height: 76px; object-fit: contain; display: block; }
      @media print { body { background: #fff; padding: 0; } .toolbar { display: none; } }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <div><strong>ชุดบัตรประจำตัวสตาฟ (${staffList.length} คน)</strong> • Championship Edition</div>
      <button type="button" data-print-trigger>พิมพ์บัตรสตาฟทั้งหมด (A4)</button>
    </div>
    <div class="grid">${cardsHtml}</div>
  </body>
  </html>`, 1024, 780);
}

export const StaffBadgeDeck: React.FC<StaffBadgeDeckProps> = ({
  adminKey,
  isAdmin = false,
  staffMembers,
  onRefresh,
  onNotify,
}) => {
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [roleTitle, setRoleTitle] = useState('ทีมงาน / สตาฟ');
  const [accessRole, setAccessRole] = useState<'staff' | 'admin'>('staff');
  const [phone, setPhone] = useState('');
  const [passcode, setPasscode] = useState('');
  const [saving, setSaving] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [theme, setTheme] = useState<StaffBadgeTheme>('crimson_gold');
  const [barcodeMap, setBarcodeMap] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<'roster' | 'badges'>('roster');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'staff'>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  const adminCount = useMemo(
    () => staffMembers.filter((s) => s.accessRole === 'admin').length,
    [staffMembers]
  );

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffMembers.filter((s) => {
      if (roleFilter === 'admin' && s.accessRole !== 'admin') return false;
      if (roleFilter === 'staff' && s.accessRole === 'admin') return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.staffCode.toLowerCase().includes(q) ||
        (s.username || '').toLowerCase().includes(q) ||
        s.roleTitle.toLowerCase().includes(q)
      );
    });
  }, [staffMembers, searchQuery, roleFilter]);

  useEffect(() => {
    const next: Record<string, string> = {};
    staffMembers.forEach((s) => {
      try {
        next[s.staffCode] = generateStaffBarcode(s.staffCode);
      } catch {
        next[s.staffCode] = '';
      }
    });
    setBarcodeMap(next);
  }, [staffMembers]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    if (passcode.trim() && passcode.trim().length < 8) {
      onNotify('รหัสผ่านสตาฟต้องมีความยาวอย่างน้อย 8 ตัวอักษรเพื่อความปลอดภัย');
      return;
    }
    setSaving(true);
    const res = await addStaffMemberAdmin(adminKey, {
      fullName: fullName.trim(),
      username: username.trim().toLowerCase(),
      roleTitle: roleTitle.trim() || 'คณะกรรมการ / สตาฟ',
      accessRole,
      phone: phone.trim(),
      passcode: passcode.trim(),
    });
    setSaving(false);
    if (res.ok) {
      setFullName('');
      setUsername('');
      setPhone('');
      setPasscode('');
      setAccessRole('staff');
      setShowAddForm(false);
      onRefresh();
      onNotify(`เพิ่มสตาฟ ${res.staff?.staffCode || ''} (${fullName.trim()}) เรียบร้อยแล้ว`);
    } else {
      onNotify(res.error || 'เพิ่มรายชื่อสตาฟไม่สำเร็จ');
    }
  };

  const handleDeleteStaff = async (s: StaffMember) => {
    if (!window.confirm(`ยืนยันการลบสตาฟ ${s.staffCode} (${s.fullName})?`)) return;
    const res = await deleteStaffMemberAdmin(adminKey, s.staffCode);
    if (res.ok) {
      onRefresh();
      onNotify(`ลบสตาฟ ${s.staffCode} แล้ว`);
    } else {
      onNotify(res.error || 'ลบสตาฟไม่สำเร็จ');
    }
  };

  const handleDownloadAll = async () => {
    setDownloadingAll(true);
    for (const s of staffMembers) {
      const bar = barcodeMap[s.staffCode];
      if (bar) {
        await downloadStaffBadgePng(s, bar, theme);
        await new Promise((r) => setTimeout(r, 220));
      }
    }
    setDownloadingAll(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Clean Top Control Bar */}
      <div className="bento-card" style={{ padding: '1.25rem 1.35rem' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.85rem',
          }}
        >
          <div>
            <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.15rem' }}>
              TEAM &amp; STAFF DIRECTORY
            </span>
            <h2 style={{ fontSize: '1.2rem', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Users size={19} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
              รายชื่อทีมงานและบัตรประจำตัว ({staffMembers.length} คน)
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                padding: '0.2rem',
                borderRadius: '999px',
                background: 'var(--lg-glass-recessed)',
                border: '1px solid var(--lg-border-subtle)',
              }}
            >
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'roster' ? 'btn-dark' : 'btn-ghost'}`}
                style={{ borderRadius: '999px', minBlockSize: '2rem', paddingInline: '0.85rem' }}
                onClick={() => setViewMode('roster')}
              >
                <Users size={14} aria-hidden="true" /> ตารางรายชื่อ
              </button>
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'badges' ? 'btn-dark' : 'btn-ghost'}`}
                style={{ borderRadius: '999px', minBlockSize: '2rem', paddingInline: '0.85rem' }}
                onClick={() => setViewMode('badges')}
              >
                <CreditCard size={14} aria-hidden="true" /> ดู/พิมพ์บัตร
              </button>
            </div>

            {isAdmin && (
              <button
                type="button"
                className={`btn btn-sm ${showAddForm ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => setShowAddForm((v) => !v)}
              >
                {showAddForm ? <X size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />}
                {showAddForm ? 'ปิดฟอร์ม' : 'เพิ่มทีมงาน'}
              </button>
            )}
          </div>
        </div>

        {/* Search & Filter Strip */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
            marginTop: '1rem',
            paddingTop: '0.95rem',
            borderTop: '1px solid var(--lg-border-subtle)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', flex: '1 1 18rem' }}>
            <div style={{ position: 'relative', minWidth: '13rem', flex: '1 1 14rem', maxWidth: '22rem' }}>
              <Search
                size={14}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  insetInlineStart: '0.8rem',
                  insetBlockStart: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                type="search"
                className="text-input"
                style={{
                  minBlockSize: '2.25rem',
                  paddingBlock: '0.3rem',
                  paddingInlineStart: '2.15rem',
                  fontSize: '0.84rem',
                  borderRadius: '999px',
                }}
                placeholder="ค้นหาชื่อ, ชื่อผู้ใช้, รหัสบัตร..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="กรองตามระดับสิทธิ์"
              className="select-input"
              style={{
                minBlockSize: '2.25rem',
                padding: '0.3rem 0.85rem',
                width: 'auto',
                fontSize: '0.84rem',
                borderRadius: '999px',
              }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | 'admin' | 'staff')}
            >
              <option value="all">ทั้งหมด ({staffMembers.length})</option>
              <option value="admin">แอดมิน ({adminCount})</option>
              <option value="staff">ทีมงาน / สตาฟ ({staffMembers.length - adminCount})</option>
            </select>
          </div>

          {staffMembers.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleDownloadAll}
                disabled={downloadingAll}
              >
                <Download size={14} aria-hidden="true" />
                {downloadingAll ? 'กำลังโหลด...' : `โหลดบัตรทั้งหมด (${staffMembers.length})`}
              </button>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => openPrintableStaffBadges(filteredStaff, barcodeMap, theme)}
              >
                <Printer size={14} aria-hidden="true" />
                พิมพ์บัตร (A4)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Collapsible Add Staff Form (Admin Only) */}
      {isAdmin && showAddForm && (
      <form className="bento-card" onSubmit={handleAddStaff} style={{ padding: '1.35rem' }}>
        <div style={{ marginBlockEnd: '1rem' }}>
          <h3 style={{ fontSize: '1.08rem', margin: '0 0 0.2rem', display: 'flex', alignItems: 'center', gap: 7 }}>
            <Shield size={17} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
            เพิ่มรายชื่อทีมงานใหม่
          </h3>
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
            ระบบจะออกรหัสบาร์โค้ดและบันทึกลง Google Sheets อัตโนมัติ
          </p>
        </div>

        <div className="form-grid-2" style={{ marginBlockEnd: '0.85rem' }}>
          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-name" className="field-label">
              ชื่อ-นามสกุล<span className="req-star">*</span>
            </label>
            <input
              id="stf-name"
              type="text"
              className="text-input"
              placeholder="กรอกชื่อ-นามสกุล"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-user" className="field-label">ชื่อผู้ใช้ (Username)</label>
            <input
              id="stf-user"
              type="text"
              className="text-input mono"
              placeholder="ภาษาอังกฤษตัวเล็ก"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
        </div>

        <div className="form-grid-2" style={{ marginBlockEnd: '0.85rem' }}>
          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-role" className="field-label">ตำแหน่ง / ฝ่ายปฏิบัติงาน</label>
            <input
              id="stf-role"
              type="text"
              className="text-input"
              placeholder="เช่น ทีมงาน / สตาฟ, กรรมการสนาม"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
            />
          </div>

          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-access" className="field-label">ระดับสิทธิ์ในระบบ</label>
            <select
              id="stf-access"
              className="select-input"
              value={accessRole}
              onChange={(e) => setAccessRole(e.target.value as 'staff' | 'admin')}
            >
              <option value="staff">ทีมงาน / สตาฟทั่วไป</option>
              <option value="admin">แอดมิน (สิทธิ์เช็คชื่อ &amp; ยิงบาร์โค้ดทุกคน)</option>
            </select>
          </div>
        </div>

        <div className="form-grid-2" style={{ marginBlockEnd: '1rem' }}>
          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-phone" className="field-label">เบอร์ติดต่อ (ถ้ามี)</label>
            <input
              id="stf-phone"
              type="tel"
              className="text-input"
              placeholder="08X-XXX-XXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-pass" className="field-label">รหัสผ่านล็อกอิน (อย่างน้อย 8 ตัวอักษร • เข้ารหัส SHA-256)</label>
            <input
              id="stf-pass"
              type="password"
              className="text-input mono"
              placeholder="กำหนดรหัสผ่านส่วนตัว ≥ 8 ตัวอักษร"
              minLength={8}
              maxLength={80}
              autoComplete="new-password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !fullName.trim()}>
            <Plus size={15} aria-hidden="true" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกรายชื่อ'}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddForm(false)}>
            ยกเลิก
          </button>
        </div>
      </form>
      )}

      {/* VIEW 1: CLEAN ROSTER TABLE */}
      {viewMode === 'roster' && (
        <div className="bento-card" style={{ padding: '1.25rem 1.35rem' }}>
          {filteredStaff.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.25rem 1rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              ไม่พบรายชื่อทีมงานที่ค้นหา
            </div>
          ) : (
            <div className="table-scroll">
              <table className="standings-table">
                <thead>
                  <tr>
                    <th>รหัสบัตร</th>
                    <th>ชื่อ - นามสกุล</th>
                    <th>ชื่อผู้ใช้</th>
                    <th>ระดับสิทธิ์</th>
                    <th>ตำแหน่ง</th>
                    <th style={{ textAlign: 'right' }}>จัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((s) => {
                    const barUrl = barcodeMap[s.staffCode];
                    const isStaffAdmin = s.accessRole === 'admin';
                    return (
                      <tr key={s.staffCode}>
                        <td className="mono" style={{ fontWeight: 700, color: 'var(--brand-red)' }}>
                          {s.staffCode}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{s.fullName}</div>
                          {s.phone && (
                            <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {s.phone}
                            </div>
                          )}
                        </td>
                        <td className="mono" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                          {s.username ? `@${s.username}` : '-'}
                        </td>
                        <td>
                          {isStaffAdmin ? (
                            <span
                              className="chip"
                              style={{
                                background: 'var(--brand-red)',
                                color: '#ffffff',
                                border: 'none',
                                fontWeight: 700,
                              }}
                            >
                              <ShieldCheck size={13} aria-hidden="true" />
                              แอดมิน (เช็คชื่อทุกคน)
                            </span>
                          ) : (
                            <span className="chip">
                              <Shield size={13} aria-hidden="true" />
                              ทีมงาน / สตาฟ
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                          {s.roleTitle}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={!barUrl}
                              onClick={() => barUrl && downloadStaffBadgePng(s, barUrl, theme)}
                            >
                              <Download size={13} aria-hidden="true" /> บัตร PNG
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--status-danger)' }}
                                title={`ลบ ${s.fullName}`}
                                onClick={() => handleDeleteStaff(s)}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: LUXURY BADGE GALLERY */}
      {viewMode === 'badges' && (
      <div className="bento-card" style={{ padding: '1.35rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1.15rem' }}>
          <div>
            <h3 style={{ fontSize: '1.08rem', margin: '0 0 0.35rem' }}>
              เลือกสไตล์บัตรประจำตัว ({filteredStaff.length} ใบ)
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-sm ${theme === opt.id ? 'btn-dark' : 'btn-secondary'}`}
                  onClick={() => setTheme(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.25rem 1rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            ไม่พบรายชื่อทีมงานที่ค้นหา
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gap: '1.15rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(17.5rem, 1fr))',
            }}
          >
            {filteredStaff.map((s) => {
              const barUrl = barcodeMap[s.staffCode];
              const isCrimson = theme === 'crimson_gold';
              const isTitanium = theme === 'titanium_neon';
              const isCeramic = theme === 'ceramic_pearl';

              return (
                <div
                  key={s.staffCode}
                  style={{
                    borderRadius: '24px',
                    overflow: 'hidden',
                    position: 'relative',
                    background: isCrimson
                      ? 'radial-gradient(circle at 20% 10%, rgba(251,191,36,0.22), transparent 40%), linear-gradient(155deg, #b91c1c 0%, #7f1218 52%, #3a060a 100%)'
                      : isTitanium
                      ? 'radial-gradient(circle at 85% 15%, rgba(220,38,38,0.28), transparent 45%), linear-gradient(160deg, #171920 0%, #0d0f14 55%, #07080b 100%)'
                      : 'linear-gradient(160deg, #ffffff 0%, #f8fafc 60%, #f1f5f9 100%)',
                    color: isCeramic ? '#111318' : '#ffffff',
                    border: isCrimson
                      ? '1.5px solid rgba(253,224,71,0.38)'
                      : isTitanium
                      ? '1.5px solid rgba(239,68,68,0.55)'
                      : '1.5px solid rgba(215,25,32,0.25)',
                    boxShadow: isCrimson
                      ? '0 20px 42px rgba(127,18,24,0.34)'
                      : isTitanium
                      ? '0 20px 42px rgba(0,0,0,0.42)'
                      : '0 16px 36px rgba(17,19,24,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: '28rem',
                  }}
                >
                  {/* Top Bar / Vertical Ribbons */}
                  {isCrimson && (
                    <>
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          height: 6,
                          background: 'linear-gradient(90deg, #b45309, #fef08a, #ffffff, #f59e0b)',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: 0,
                          width: 34,
                          background: 'rgba(0,0,0,0.32)',
                          borderRight: '1px solid rgba(253,224,71,0.28)',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingBlock: '1.25rem',
                        }}
                      >
                        <span
                          className="mono"
                          style={{
                            writingMode: 'vertical-rl',
                            fontSize: '0.62rem',
                            fontWeight: 800,
                            letterSpacing: '0.12em',
                            color: '#fde68a',
                          }}
                        >
                          ALL ACCESS
                        </span>
                        <span
                          className="mono"
                          style={{
                            writingMode: 'vertical-rl',
                            fontSize: '0.6rem',
                            fontWeight: 700,
                            letterSpacing: '0.1em',
                            color: 'rgba(255,255,255,0.72)',
                          }}
                        >
                          CE • NPU 2570
                        </span>
                      </div>
                    </>
                  )}

                  {isTitanium && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        right: 0,
                        width: 6,
                        background: 'linear-gradient(180deg, #ff2a38, #991b1b, #ff2a38)',
                        boxShadow: '-3px 0 14px rgba(239,68,68,0.8)',
                      }}
                    />
                  )}

                  {isCeramic && (
                    <div
                      style={{
                        padding: '1.05rem 1.2rem 1.15rem',
                        background: 'linear-gradient(145deg, #e11d25 0%, #9f1219 100%)',
                        color: '#ffffff',
                        borderBottomLeftRadius: 24,
                        borderBottomRightRadius: 24,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: 700, opacity: 0.9 }} className="mono">
                        <span>EDU ZERO ERROR</span>
                        <span>2570</span>
                      </div>
                      <div style={{ fontSize: '1.65rem', fontWeight: 900, lineHeight: 1.05, marginTop: 6 }}>
                        STAFF
                      </div>
                      <div style={{ fontSize: '0.72rem', opacity: 0.9 }}>คณะกรรมการจัดการแข่งขัน</div>
                    </div>
                  )}

                  {/* Card Body */}
                  <div
                    style={{
                      position: 'relative',
                      padding: isCrimson
                        ? '1.2rem 1.15rem 1.15rem 2.95rem'
                        : '1.15rem 1.2rem 1.15rem',
                      display: 'flex',
                      flexDirection: 'column',
                      flex: 1,
                    }}
                  >
                    {!isCeramic && (
                      <>
                        <div
                          style={{
                            width: 48,
                            height: 8,
                            borderRadius: 99,
                            background: isTitanium ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.4)',
                            margin: '0 auto 0.85rem',
                          }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div>
                            <div
                              className="mono"
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                letterSpacing: '0.07em',
                                color: isCrimson ? '#fde68a' : '#f87171',
                              }}
                            >
                              EDU ZERO ERROR
                            </div>
                            <div style={{ fontSize: '0.7rem', opacity: 0.78 }}>
                              ภารกิจไร้พลาด • คณะครุศาสตร์ มนพ.
                            </div>
                          </div>
                          {isTitanium && (
                            <span
                              className="mono"
                              style={{
                                padding: '0.2rem 0.55rem',
                                borderRadius: 8,
                                fontSize: '0.68rem',
                                fontWeight: 900,
                                background: '#dc2626',
                                color: '#ffffff',
                              }}
                            >
                              STAFF
                            </span>
                          )}
                        </div>
                      </>
                    )}

                    {isCrimson && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: '0.9rem' }}>
                        <span
                          style={{
                            padding: '0.2rem 0.75rem',
                            borderRadius: 999,
                            fontSize: '0.7rem',
                            fontWeight: 900,
                            background: '#ffffff',
                            color: '#7f1218',
                          }}
                        >
                          STAFF
                        </span>
                        <span className="mono" style={{ fontSize: '0.66rem', fontWeight: 700, color: '#fde68a' }}>
                          VIP ORGANIZER
                        </span>
                      </div>
                    )}

                    <div
                      style={{
                        marginTop: isTitanium ? '1rem' : '0.85rem',
                        padding: isTitanium ? '0.75rem 0.85rem' : 0,
                        borderRadius: isTitanium ? 14 : 0,
                        background: isTitanium ? 'rgba(220,38,38,0.18)' : 'transparent',
                        border: isTitanium ? '1px solid rgba(239,68,68,0.35)' : 'none',
                      }}
                    >
                      <div
                        className="mono"
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 700,
                          letterSpacing: '0.08em',
                          color: isCeramic ? '#dc2626' : isTitanium ? '#f87171' : 'rgba(255,255,255,0.58)',
                        }}
                      >
                        {isTitanium ? '● AUTHORIZED CREW' : 'NAME & POSITION'}
                      </div>
                      <div style={{ fontSize: '1.18rem', fontWeight: 800, lineHeight: 1.25, marginTop: 4 }}>
                        {s.fullName}
                      </div>
                      <div
                        style={{
                          marginTop: 4,
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: isCrimson ? '#fde68a' : isTitanium ? '#fecaca' : '#b91c1c',
                        }}
                      >
                        {s.roleTitle}
                      </div>
                    </div>

                    <div
                      style={{
                        marginTop: '0.8rem',
                        paddingTop: '0.65rem',
                        borderTop: isCeramic
                          ? '1px solid rgba(17,19,24,0.1)'
                          : '1px solid rgba(253,224,71,0.2)',
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: 8,
                        fontSize: '0.72rem',
                      }}
                    >
                      <div>
                        <div style={{ opacity: 0.62 }}>ชื่อผู้ใช้</div>
                        <div className="mono" style={{ fontWeight: 700 }}>
                          {s.username ? `@${s.username}` : s.staffCode}
                        </div>
                      </div>
                      <div>
                        <div style={{ opacity: 0.62 }}>ระดับสิทธิ์</div>
                        <div
                          className="mono"
                          style={{
                            fontWeight: 800,
                            color:
                              s.accessRole === 'admin'
                                ? '#fde68a'
                                : isCrimson
                                ? '#fde68a'
                                : isTitanium
                                ? '#f87171'
                                : '#dc2626',
                          }}
                        >
                          {s.accessRole === 'admin' ? 'ADMIN • CHECK-IN ALL' : 'STAFF ACCESS'}
                        </div>
                      </div>
                    </div>

                    {/* Barcode Dock */}
                    <div
                      style={{
                        width: '100%',
                        marginTop: 'auto',
                        paddingTop: '0.85rem',
                      }}
                    >
                      <div
                        style={{
                          padding: '0.45rem 0.45rem',
                          borderRadius: '14px',
                          background: '#ffffff',
                          border: isCrimson
                            ? '2px solid rgba(253,224,71,0.65)'
                            : isCeramic
                            ? '1px solid rgba(17,19,24,0.12)'
                            : 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {barUrl ? (
                          <img
                            src={barUrl}
                            alt={`บาร์โค้ดสตาฟ ${s.staffCode}`}
                            style={{ width: '100%', maxHeight: 68, objectFit: 'contain', display: 'block' }}
                          />
                        ) : (
                          <div style={{ height: 68 }} />
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.7rem' }}>
                        <button
                          type="button"
                          onClick={() => barUrl && downloadStaffBadgePng(s, barUrl, theme)}
                          disabled={!barUrl}
                          style={{
                            flex: 1,
                            padding: '0.52rem 0.7rem',
                            borderRadius: '12px',
                            border: isCeramic
                              ? '1px solid rgba(17,19,24,0.15)'
                              : '1px solid rgba(255,255,255,0.28)',
                            background: isCeramic ? '#ffffff' : 'rgba(255,255,255,0.12)',
                            color: isCeramic ? '#111318' : '#ffffff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <Download size={14} aria-hidden="true" />
                          โหลด PNG
                        </button>
                        {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteStaff(s)}
                          title={`ลบสตาฟ ${s.staffCode}`}
                          style={{
                            padding: '0.52rem 0.65rem',
                            borderRadius: '12px',
                            border: isCeramic
                              ? '1px solid rgba(220,38,38,0.25)'
                              : '1px solid rgba(255,255,255,0.22)',
                            background: isCeramic ? '#fef2f2' : 'rgba(0,0,0,0.25)',
                            color: isCeramic ? '#dc2626' : '#fecaca',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
