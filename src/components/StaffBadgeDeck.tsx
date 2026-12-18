import React, { useEffect, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Download, Plus, Printer, Shield, Trash2 } from 'lucide-react';
import { StaffMember } from '../types';
import { addStaffMemberAdmin, deleteStaffMemberAdmin } from '../services/competitionService';

interface StaffBadgeDeckProps {
  adminKey: string;
  staffMembers: StaffMember[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

function generateStaffBarcode(code: string): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, code, {
    format: 'CODE128',
    lineColor: '#000000',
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

async function downloadStaffBadgePng(staff: StaffMember, barcodeUrl: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Crimson Red Staff Signature Background
  const bg = ctx.createLinearGradient(0, 0, 900, 1320);
  bg.addColorStop(0, '#b91c1c');
  bg.addColorStop(0.55, '#991b1b');
  bg.addColorStop(1, '#5c0e14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1320);

  // Top White-Gold Stripe
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 900, 18);

  // Lanyard punch hole guide
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.roundRect(380, 48, 140, 22, 11);
  ctx.fill();

  // Header Brand
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EDU ZERO ERROR • ภารกิจไร้พลาด', 450, 134);

  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 450, 174);

  // Staff Pill
  const pillW = 470;
  const pillH = 64;
  const pillX = (900 - pillW) / 2;
  const pillY = 220;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 32);
  ctx.fill();

  ctx.fillStyle = '#991b1b';
  ctx.font = '800 27px -apple-system, sans-serif';
  ctx.fillText('STAFF • คณะกรรมการจัดงาน', 450, pillY + 41);

  // Staff Name & Role
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 52px -apple-system, sans-serif';
  ctx.fillText(staff.fullName.slice(0, 26), 450, 390);

  ctx.fillStyle = '#fde68a';
  ctx.font = '700 32px -apple-system, sans-serif';
  ctx.fillText(staff.roleTitle.slice(0, 32), 450, 448);

  // Info Card
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.strokeStyle = 'rgba(255,255,255,0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(72, 505, 756, 200, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  const drawRow = (label: string, val: string, y: number) => {
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '500 24px -apple-system, sans-serif';
    ctx.fillText(label, 110, y);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 26px -apple-system, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val.slice(0, 30), 790, y);
    ctx.textAlign = 'left';
  };

  drawRow('รหัสสตาฟ (STAFF ID)', staff.staffCode, 568);
  drawRow('สังกัด', 'สาขาวิชาคอมพิวเตอร์ศึกษา ม.นครพนม', 626);
  drawRow('เบอร์ติดต่อ', staff.phone || '-', 682);

  // Barcode Box
  const barBoxW = 756;
  const barBoxH = 250;
  const barBoxX = 72;
  const barBoxY = 768;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(barBoxX, barBoxY, barBoxW, barBoxH, 22);
  ctx.fill();

  const barImg = await loadImage(barcodeUrl);
  if (barImg) {
    const drawW = Math.min(barBoxW - 60, 640);
    const ratio = barImg.height / barImg.width;
    const drawH = Math.min(barBoxH - 44, drawW * ratio);
    const finalW = drawH / ratio;
    ctx.drawImage(
      barImg,
      barBoxX + (barBoxW - finalW) / 2,
      barBoxY + (barBoxH - drawH) / 2,
      finalW,
      drawH
    );
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 24px -apple-system, sans-serif';
  ctx.fillText('OFFICIAL ORGANIZER & STAFF PASS', 450, 1104);

  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('วันพุธที่ 13 มกราคม พ.ศ. 2570 • คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 450, 1146);

  const link = document.createElement('a');
  link.download = `${staff.staffCode}_STAFF_RED_${staff.fullName.replace(/\s+/g, '_')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPrintableStaffBadges(staffList: StaffMember[], barcodeMap: Record<string, string>) {
  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) return;

  const cardsHtml = staffList
    .map((s) => {
      const barUrl = barcodeMap[s.staffCode] || '';
      return `
        <div class="badge">
          <div class="accent"></div>
          <div class="punch"></div>
          <div class="kicker">EDU ZERO ERROR • ภารกิจไร้พลาด</div>
          <div class="role-pill">STAFF • คณะกรรมการจัดงาน</div>
          <div class="person-name">${escapeHtml(s.fullName)}</div>
          <div class="person-role">${escapeHtml(s.roleTitle)}</div>
          <div class="meta-box">
            <div><span>รหัสสตาฟ</span><strong>${escapeHtml(s.staffCode)}</strong></div>
            <div><span>เบอร์ติดต่อ</span><strong>${escapeHtml(s.phone || '-')}</strong></div>
          </div>
          <div class="barcode-wrap">
            ${barUrl ? `<img src="${barUrl}" alt="${escapeHtml(s.staffCode)}" />` : ''}
          </div>
          <div class="foot">OFFICIAL STAFF PASS • 13 ม.ค. 2570</div>
        </div>
      `;
    })
    .join('');

  win.document.write(`<!doctype html>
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
      .badge {
        width: 8.6cm; height: 12.6cm; border-radius: 16px; overflow: hidden;
        padding: 16px 14px 14px; position: relative; display: flex; flex-direction: column; align-items: center; text-align: center;
        background: linear-gradient(160deg, #b91c1c 0%, #991b1b 60%, #5c0e14 100%);
        color: #ffffff; border: 1px solid #7f1d1d; page-break-inside: avoid;
      }
      .accent { position: absolute; top: 0; left: 0; right: 0; height: 8px; background: #ffffff; }
      .punch { width: 44px; height: 8px; border-radius: 99px; background: rgba(255,255,255,0.3); margin-top: 6px; margin-bottom: 10px; }
      .kicker { font-family: monospace; font-size: 10.5px; font-weight: 700; letter-spacing: 0.04em; color: #ffffff; }
      .role-pill { margin-top: 8px; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; background: #ffffff; color: #991b1b; }
      .person-name { margin-top: 14px; font-size: 19px; font-weight: 700; line-height: 1.2; }
      .person-role { margin-top: 4px; font-size: 12.5px; font-weight: 700; color: #fde68a; }
      .meta-box { width: 100%; margin-top: 12px; padding: 8px 10px; border-radius: 10px; font-size: 11px; text-align: left; background: rgba(0,0,0,0.22); border: 1px solid rgba(255,255,255,0.2); }
      .meta-box > div { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
      .meta-box span { opacity: 0.78; }
      .barcode-wrap { width: 100%; margin-top: auto; padding: 8px 6px; background: #ffffff; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
      .barcode-wrap img { width: 100%; max-height: 82px; object-fit: contain; display: block; }
      .foot { margin-top: 8px; font-size: 9.5px; color: #fde68a; font-weight: 700; }
      @media print { body { background: #ffffff; padding: 0; } .toolbar { display: none; } }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <div><strong>ชุดบัตรประจำตัวสตาฟ (${staffList.length} คน)</strong> • บัตรสีแดงคณะกรรมการ</div>
      <button onclick="window.print()">พิมพ์บัตรสตาฟทั้งหมด (A4)</button>
    </div>
    <div class="grid">${cardsHtml}</div>
  </body>
  </html>`);
  win.document.close();
}

export const StaffBadgeDeck: React.FC<StaffBadgeDeckProps> = ({
  adminKey,
  staffMembers,
  onRefresh,
  onNotify,
}) => {
  const [fullName, setFullName] = useState('');
  const [roleTitle, setRoleTitle] = useState('กรรมการสนาม');
  const [phone, setPhone] = useState('');
  const [passcode, setPasscode] = useState('');
  const [saving, setSaving] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [barcodeMap, setBarcodeMap] = useState<Record<string, string>>({});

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
    setSaving(true);
    const res = await addStaffMemberAdmin(adminKey, {
      fullName: fullName.trim(),
      roleTitle: roleTitle.trim() || 'คณะกรรมการ / สตาฟ',
      phone: phone.trim(),
      passcode: passcode.trim(),
    });
    setSaving(false);
    if (res.ok) {
      setFullName('');
      setPhone('');
      setPasscode('');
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
        await downloadStaffBadgePng(s, bar);
        await new Promise((r) => setTimeout(r, 220));
      }
    }
    setDownloadingAll(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.35rem' }}>
      {/* Add Staff Form */}
      <form className="bento-card" onSubmit={handleAddStaff} style={{ padding: '1.45rem' }}>
        <div style={{ marginBlockEnd: '1rem' }}>
          <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.2rem' }}>
            STAFF ROSTER &amp; ID BADGES
          </span>
          <h2 style={{ fontSize: '1.2rem', margin: '0 0 0.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shield size={18} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
            เพิ่มรายชื่อสตาฟ &amp; ออกบัตรประจำตัวสตาฟ (สีแดง)
          </h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
            เพิ่มชื่อสตาฟแต่ละคนเพื่อบันทึกลงชีต <strong>รายชื่อสตาฟ</strong> และออกบัตรประจำตัวสีแดงพร้อมบาร์โค้ดทันที (สามารถตั้งรหัสผ่านส่วนตัวให้ล็อกอินหน้าสตาฟได้ด้วย)
          </p>
        </div>

        <div className="form-grid-2" style={{ marginBlockEnd: '0.85rem' }}>
          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-name" className="field-label">
              ชื่อ-นามสกุล สตาฟ<span className="req-star">*</span>
            </label>
            <input
              id="stf-name"
              type="text"
              className="text-input"
              placeholder="เช่น นายสมชาย พัฒนาการ"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="field-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="stf-role" className="field-label">ตำแหน่ง / ฝ่ายปฏิบัติงาน</label>
            <input
              id="stf-role"
              type="text"
              className="text-input"
              placeholder="เช่น กรรมการสนาม, ฝ่ายลงทะเบียน, ฝ่ายเทคนิค"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
            />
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
            <label htmlFor="stf-pass" className="field-label">รหัสผ่านล็อกอินส่วนตัว (ไม่บังคับ)</label>
            <input
              id="stf-pass"
              type="text"
              className="text-input mono"
              placeholder="เว้นว่างได้หากใช้รหัสกลาง CENPU2570"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !fullName.trim()}>
          <Plus size={15} aria-hidden="true" />
          {saving ? 'กำลังบันทึก...' : 'เพิ่มรายชื่อสตาฟ & สร้างบัตร'}
        </button>
      </form>

      {/* Staff Badges Grid */}
      <div className="bento-card" style={{ padding: '1.45rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1.15rem' }}>
          <div>
            <h3 style={{ fontSize: '1.1rem', margin: '0 0 0.2rem' }}>
              บัตรประจำตัวสตาฟทั้งหมด ({staffMembers.length} คน)
            </h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              แยกสีชัดทั้งงาน: นักเรียน/นักศึกษา (ขาว) • อาจารย์ (ดำ) • สตาฟ/กรรมการ (แดง)
            </p>
          </div>
          {staffMembers.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleDownloadAll}
                disabled={downloadingAll}
              >
                <Download size={14} aria-hidden="true" />
                {downloadingAll ? 'กำลังโหลด...' : `ดาวน์โหลดทุกใบ PNG (${staffMembers.length})`}
              </button>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => openPrintableStaffBadges(staffMembers, barcodeMap)}
              >
                <Printer size={14} aria-hidden="true" />
                พิมพ์บัตรสตาฟ (A4)
              </button>
            </div>
          )}
        </div>

        {staffMembers.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.25rem 1rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            ยังไม่มีรายชื่อสตาฟ — กรอกฟอร์มด้านบนเพื่อเพิ่มรายชื่อและออกบัตรสตาฟได้เลยครับ
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gap: '1rem',
              gridTemplateColumns: 'repeat(auto-fit, minmax(16.5rem, 1fr))',
            }}
          >
            {staffMembers.map((s) => {
              const barUrl = barcodeMap[s.staffCode];
              return (
                <div
                  key={s.staffCode}
                  style={{
                    borderRadius: '22px',
                    overflow: 'hidden',
                    background: 'linear-gradient(160deg, #b91c1c 0%, #991b1b 58%, #5c0e14 100%)',
                    color: '#ffffff',
                    border: '1px solid rgba(255,255,255,0.2)',
                    boxShadow: '0 16px 34px rgba(153,27,27,0.28)',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div style={{ height: 6, background: '#ffffff' }} />
                  <div style={{ padding: '1.1rem 1.15rem 1.15rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', flex: 1 }}>
                    <div className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.04em' }}>
                      EDU ZERO ERROR • ภารกิจไร้พลาด
                    </div>
                    <span
                      style={{
                        marginTop: '0.55rem',
                        padding: '0.24rem 0.75rem',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        background: '#ffffff',
                        color: '#991b1b',
                      }}
                    >
                      STAFF • คณะกรรมการจัดงาน
                    </span>
                    <div style={{ marginTop: '0.8rem', fontSize: '1.14rem', fontWeight: 700, lineHeight: 1.25 }}>
                      {s.fullName}
                    </div>
                    <div style={{ marginTop: '0.2rem', fontSize: '0.82rem', fontWeight: 700, color: '#fde68a' }}>
                      {s.roleTitle}
                    </div>
                    {s.phone && (
                      <div className="mono" style={{ marginTop: '0.25rem', fontSize: '0.74rem', opacity: 0.8 }}>
                        {s.phone}
                      </div>
                    )}

                    <div
                      style={{
                        width: '100%',
                        marginTop: '0.9rem',
                        padding: '0.5rem',
                        borderRadius: '14px',
                        background: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {barUrl ? (
                        <img
                          src={barUrl}
                          alt={`บาร์โค้ดสตาฟ ${s.staffCode}`}
                          style={{ width: '100%', maxHeight: 72, objectFit: 'contain', display: 'block' }}
                        />
                      ) : (
                        <div style={{ height: 72 }} />
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '0.45rem', width: '100%', marginTop: '0.85rem' }}>
                      <button
                        type="button"
                        onClick={() => barUrl && downloadStaffBadgePng(s, barUrl)}
                        disabled={!barUrl}
                        style={{
                          flex: 1,
                          padding: '0.55rem 0.75rem',
                          borderRadius: '12px',
                          border: '1px solid rgba(255,255,255,0.35)',
                          background: 'rgba(255,255,255,0.14)',
                          color: '#ffffff',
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
                      <button
                        type="button"
                        onClick={() => handleDeleteStaff(s)}
                        title={`ลบสตาฟ ${s.staffCode}`}
                        style={{
                          padding: '0.55rem 0.65rem',
                          borderRadius: '12px',
                          border: '1px solid rgba(255,255,255,0.28)',
                          background: 'rgba(0,0,0,0.22)',
                          color: '#fecaca',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
