import React, { useEffect, useMemo, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Download, Printer, ShieldCheck, User } from 'lucide-react';
import { PersonBadge, TeamMemberInput } from '../types';

interface PersonBadgeDeckProps {
  teamCode: string;
  teamName: string;
  school: string;
  province?: string;
  robotName: string;
  mentorName: string;
  members: TeamMemberInput[];
}

function buildBadges(props: PersonBadgeDeckProps): PersonBadge[] {
  const list: PersonBadge[] = [];
  const validMembers = (props.members || []).filter((m) => m && m.fullName && m.fullName.trim() !== '');
  validMembers.forEach((m, idx) => {
    const gradePart = m.grade ? `ชั้น ${m.grade}` : 'นักเรียน/นักศึกษา';
    const agePart = m.age ? ` • อายุ ${m.age} ปี` : '';
    list.push({
      badgeCode: `${props.teamCode}-S${idx + 1}`,
      role: 'student',
      personName: m.fullName.trim(),
      subtitle: `${gradePart}${agePart}`,
      teamCode: props.teamCode,
      teamName: props.teamName,
      school: props.school,
      province: props.province,
      robotName: props.robotName,
    });
  });

  if (props.mentorName && props.mentorName.trim()) {
    list.push({
      badgeCode: `${props.teamCode}-T1`,
      role: 'mentor',
      personName: props.mentorName.trim(),
      subtitle: 'อาจารย์ผู้ควบคุมทีม / โค้ช',
      teamCode: props.teamCode,
      teamName: props.teamName,
      school: props.school,
      province: props.province,
      robotName: props.robotName,
    });
  }
  return list;
}

function generateBarcodeDataUrl(code: string): string {
  const canvas = document.createElement('canvas');
  JsBarcode(canvas, code, {
    format: 'CODE128',
    lineColor: '#000000',
    background: '#ffffff',
    width: 2.6,
    height: 82,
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

async function downloadBadgePng(badge: PersonBadge, barcodeDataUrl: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isMentor = badge.role === 'mentor';

  // Background: Black for Mentor/Teacher, White for Student
  const bg = ctx.createLinearGradient(0, 0, 900, 1320);
  if (isMentor) {
    bg.addColorStop(0, '#0f1116');
    bg.addColorStop(0.55, '#171a22');
    bg.addColorStop(1, '#0b0c10');
  } else {
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.7, '#f8fafc');
    bg.addColorStop(1, '#fff1f2');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1320);

  // Top color accent bar
  ctx.fillStyle = isMentor ? '#d4a351' : '#d71920';
  ctx.fillRect(0, 0, 900, 18);

  // Lanyard punch hole guide
  ctx.fillStyle = isMentor ? '#2a2f3c' : '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(380, 48, 140, 22, 11);
  ctx.fill();

  // Header brand
  ctx.fillStyle = isMentor ? '#f5c76b' : '#d71920';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('EDU ZERO ERROR • ภารกิจไร้พลาด', 450, 132);

  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.68)' : '#64748b';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 450, 172);

  // Role Pill
  const pillW = 480;
  const pillH = 62;
  const pillX = (900 - pillW) / 2;
  const pillY = 216;
  ctx.fillStyle = isMentor ? '#ffffff' : '#111318';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 31);
  ctx.fill();

  ctx.fillStyle = isMentor ? '#111318' : '#ffffff';
  ctx.font = '700 25px -apple-system, sans-serif';
  ctx.fillText(
    isMentor ? 'MENTOR • อาจารย์ผู้ควบคุมทีม' : 'COMPETITOR • นักเรียน / นักศึกษา',
    450,
    pillY + 40
  );

  // Person Name
  ctx.fillStyle = isMentor ? '#ffffff' : '#111318';
  ctx.font = '700 50px -apple-system, sans-serif';
  ctx.fillText(badge.personName.slice(0, 28), 450, 372);

  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.72)' : '#475569';
  ctx.font = '500 26px -apple-system, sans-serif';
  ctx.fillText(badge.subtitle, 450, 420);

  // Info Card
  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.06)' : '#ffffff';
  ctx.strokeStyle = isMentor ? 'rgba(255,255,255,0.14)' : 'rgba(17,19,24,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(72, 472, 756, 236, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  const drawRow = (label: string, value: string, y: number, accent = false) => {
    ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.58)' : '#64748b';
    ctx.font = '500 24px -apple-system, sans-serif';
    ctx.fillText(label, 110, y);

    ctx.fillStyle = accent
      ? isMentor
        ? '#f5c76b'
        : '#d71920'
      : isMentor
      ? '#ffffff'
      : '#111318';
    ctx.font = '700 26px -apple-system, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(value.slice(0, 30), 790, y);
    ctx.textAlign = 'left';
  };

  drawRow('ชื่อทีม', badge.teamName, 534, true);
  drawRow('สถานศึกษา', badge.school, 594);
  drawRow('ชื่อหุ่นยนต์', badge.robotName || '-', 654);

  // 1D Barcode Strip (crisp white quiet-zone for instant laser/CCD barcode scanning)
  const barBoxW = 756;
  const barBoxH = 260;
  const barBoxX = 72;
  const barBoxY = 772;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = isMentor ? 'rgba(245,199,107,0.55)' : 'rgba(17,19,24,0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(barBoxX, barBoxY, barBoxW, barBoxH, 22);
  ctx.fill();
  ctx.stroke();

  const barImg = await loadImage(barcodeDataUrl);
  if (barImg) {
    const drawW = Math.min(barBoxW - 60, 660);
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

  // Footer Instructions
  ctx.textAlign = 'center';
  ctx.fillStyle = isMentor ? '#f5c76b' : '#d71920';
  ctx.font = '700 24px -apple-system, sans-serif';
  ctx.fillText('ใช้ยิงบาร์โค้ดเช็คชื่อรายงานตัว ณ จุดลงทะเบียนหน้างาน', 450, 1110);

  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.68)' : '#475569';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('วันพุธที่ 13 มกราคม พ.ศ. 2570 • คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 450, 1152);

  const link = document.createElement('a');
  const roleTag = isMentor ? 'MENTOR_BLACK' : 'STUDENT_WHITE';
  link.download = `${badge.badgeCode}_${roleTag}_${badge.personName.replace(/\s+/g, '_')}.png`;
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

function openPrintableBadges(badges: PersonBadge[], barcodeMap: Record<string, string>) {
  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) return;

  const cardsHtml = badges
    .map((b) => {
      const isMentor = b.role === 'mentor';
      const barUrl = barcodeMap[b.badgeCode] || '';
      return `
        <div class="badge ${isMentor ? 'badge-mentor' : 'badge-student'}">
          <div class="accent"></div>
          <div class="punch"></div>
          <div class="kicker">EDU ZERO ERROR • ภารกิจไร้พลาด</div>
          <div class="role-pill">${isMentor ? 'MENTOR • อาจารย์ผู้ควบคุมทีม' : 'COMPETITOR • นักเรียน / นักศึกษา'}</div>
          <div class="person-name">${escapeHtml(b.personName)}</div>
          <div class="person-sub">${escapeHtml(b.subtitle)}</div>
          <div class="meta-box">
            <div><span>ทีม</span><strong>${escapeHtml(b.teamName)}</strong></div>
            <div><span>สถานศึกษา</span><strong>${escapeHtml(b.school)}</strong></div>
            <div><span>หุ่นยนต์</span><strong>${escapeHtml(b.robotName || '-')}</strong></div>
          </div>
          <div class="barcode-wrap">
            ${barUrl ? `<img src="${barUrl}" alt="${escapeHtml(b.badgeCode)}" />` : ''}
          </div>
          <div class="foot">ยิงบาร์โค้ดเช็คชื่อรายงานตัว • 13 ม.ค. 2570</div>
        </div>
      `;
    })
    .join('');

  win.document.write(`<!doctype html>
  <html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>บัตรประจำตัวบาร์โค้ด EDU ZERO ERROR — ${escapeHtml(badges[0]?.teamCode || '')}</title>
    <style>
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: 'IBM Plex Sans Thai', -apple-system, sans-serif; margin: 0; padding: 20px; background: #f1f5f9; color: #111318; }
      .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
      .toolbar button { padding: 10px 18px; background: #d71920; color: #fff; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
      .grid { display: grid; grid-template-columns: repeat(2, 8.6cm); gap: 16px; justify-content: center; }
      .badge {
        width: 8.6cm; height: 12.6cm; border-radius: 16px; overflow: hidden;
        padding: 16px 14px 14px; position: relative; display: flex; flex-direction: column; align-items: center; text-align: center;
        border: 1px solid rgba(17,19,24,0.14); page-break-inside: avoid;
      }
      .badge-student { background: #ffffff; color: #111318; }
      .badge-mentor { background: #111318; color: #ffffff; border-color: #2c3140; }
      .accent { position: absolute; top: 0; left: 0; right: 0; height: 8px; background: #d71920; }
      .badge-mentor .accent { background: #d4a351; }
      .punch { width: 44px; height: 8px; border-radius: 99px; background: #e2e8f0; margin-top: 6px; margin-bottom: 10px; }
      .badge-mentor .punch { background: #2c3140; }
      .kicker { font-family: monospace; font-size: 10.5px; font-weight: 700; letter-spacing: 0.04em; color: #d71920; }
      .badge-mentor .kicker { color: #f5c76b; }
      .role-pill {
        margin-top: 8px; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700;
        background: #111318; color: #ffffff;
      }
      .badge-mentor .role-pill { background: #ffffff; color: #111318; }
      .person-name { margin-top: 12px; font-size: 18px; font-weight: 700; line-height: 1.2; }
      .person-sub { margin-top: 3px; font-size: 11px; opacity: 0.72; }
      .meta-box {
        width: 100%; margin-top: 12px; padding: 8px 10px; border-radius: 10px; font-size: 11px; text-align: left;
        background: #f8fafc; border: 1px solid rgba(17,19,24,0.08);
      }
      .badge-mentor .meta-box { background: rgba(255,255,255,0.07); border-color: rgba(255,255,255,0.14); }
      .meta-box > div { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
      .meta-box span { opacity: 0.65; }
      .barcode-wrap {
        width: 100%; margin-top: auto; padding: 8px 6px; background: #ffffff; border-radius: 12px;
        border: 1px solid rgba(17,19,24,0.14); display: flex; align-items: center; justify-content: center;
      }
      .barcode-wrap img { width: 100%; max-height: 82px; object-fit: contain; display: block; }
      .foot { margin-top: 8px; font-size: 9.5px; opacity: 0.68; }
      @media print {
        body { background: #ffffff; padding: 0; }
        .toolbar { display: none; }
      }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <div><strong>ชุดบัตรประจำตัวบาร์โค้ดทีม ${escapeHtml(badges[0]?.teamCode || '')}</strong> (นักเรียน/นักศึกษาสีขาว • อาจารย์สีดำ)</div>
      <button onclick="window.print()">พิมพ์บัตรทั้งหมด (A4)</button>
    </div>
    <div class="grid">${cardsHtml}</div>
  </body>
  </html>`);
  win.document.close();
}

export const PersonBadgeDeck: React.FC<PersonBadgeDeckProps> = (props) => {
  const badges = useMemo(() => buildBadges(props), [props]);
  const [barcodeMap, setBarcodeMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    badges.forEach((b) => {
      try {
        next[b.badgeCode] = generateBarcodeDataUrl(b.badgeCode);
      } catch {
        next[b.badgeCode] = '';
      }
    });
    setBarcodeMap(next);
  }, [badges]);

  const studentCount = badges.filter((b) => b.role === 'student').length;
  const mentorCount = badges.filter((b) => b.role === 'mentor').length;
  const [downloadingAll, setDownloadingAll] = useState(false);

  const handleDownloadAllPng = async () => {
    setDownloadingAll(true);
    for (const b of badges) {
      const barUrl = barcodeMap[b.badgeCode];
      if (barUrl) {
        await downloadBadgePng(b, barUrl);
        await new Promise((r) => setTimeout(r, 220));
      }
    }
    setDownloadingAll(false);
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          marginBlockEnd: '1rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <span className="chip" style={{ background: '#ffffff', color: '#111318', border: '1px solid rgba(17,19,24,0.16)' }}>
            <User size={13} aria-hidden="true" />
            บัตรนักเรียน/นักศึกษา (สีขาว) {studentCount} ใบ
          </span>
          <span className="chip" style={{ background: '#111318', color: '#ffffff', border: '1px solid #2b2f3a' }}>
            <ShieldCheck size={13} aria-hidden="true" />
            บัตรอาจารย์ (สีดำ) {mentorCount} ใบ
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleDownloadAllPng}
            disabled={downloadingAll || Object.keys(barcodeMap).length === 0}
          >
            <Download size={15} aria-hidden="true" />
            {downloadingAll ? 'กำลังดาวน์โหลด...' : `ดาวน์โหลดทุกใบ PNG (${badges.length} ใบ)`}
          </button>
          <button
            type="button"
            className="btn btn-dark btn-sm"
            onClick={() => openPrintableBadges(badges, barcodeMap)}
            disabled={Object.keys(barcodeMap).length === 0}
          >
            <Printer size={15} aria-hidden="true" />
            พิมพ์บัตรทั้งหมด (A4)
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gap: '1rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(16.5rem, 1fr))',
        }}
      >
        {badges.map((b) => {
          const isMentor = b.role === 'mentor';
          const barUrl = barcodeMap[b.badgeCode];
          return (
            <div
              key={b.badgeCode}
              style={{
                borderRadius: '22px',
                overflow: 'hidden',
                background: isMentor
                  ? 'linear-gradient(160deg, #111318 0%, #1d212c 60%, #0b0c10 100%)'
                  : 'linear-gradient(160deg, #ffffff 0%, #f8fafc 70%, #fff1f2 100%)',
                color: isMentor ? '#ffffff' : '#111318',
                border: isMentor
                  ? '1px solid rgba(255,255,255,0.14)'
                  : '1px solid rgba(17,19,24,0.12)',
                boxShadow: isMentor
                  ? '0 16px 36px rgba(0,0,0,0.28)'
                  : '0 14px 32px rgba(17,19,24,0.08)',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
              }}
            >
              {/* Top Accent Bar */}
              <div
                style={{
                  height: 6,
                  background: isMentor ? '#d4a351' : '#d71920',
                }}
              />

              <div style={{ padding: '1.1rem 1.15rem 1.15rem', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', flex: 1 }}>
                <div
                  className="mono"
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    color: isMentor ? '#f5c76b' : '#d71920',
                  }}
                >
                  EDU ZERO ERROR • ภารกิจไร้พลาด
                </div>

                <span
                  style={{
                    marginTop: '0.55rem',
                    padding: '0.24rem 0.75rem',
                    borderRadius: '999px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    background: isMentor ? '#ffffff' : '#111318',
                    color: isMentor ? '#111318' : '#ffffff',
                  }}
                >
                  {isMentor ? 'MENTOR • อาจารย์ผู้ควบคุมทีม' : 'COMPETITOR • นักเรียน/นักศึกษา'}
                </span>

                <div
                  style={{
                    marginTop: '0.8rem',
                    fontSize: '1.12rem',
                    fontWeight: 700,
                    lineHeight: 1.25,
                    color: isMentor ? '#ffffff' : '#111318',
                  }}
                >
                  {b.personName}
                </div>
                <div
                  style={{
                    marginTop: '0.2rem',
                    fontSize: '0.78rem',
                    color: isMentor ? 'rgba(255,255,255,0.68)' : '#64748b',
                  }}
                >
                  {b.subtitle}
                </div>

                <div
                  style={{
                    width: '100%',
                    marginTop: '0.85rem',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '12px',
                    background: isMentor ? 'rgba(255,255,255,0.07)' : 'rgba(17,19,24,0.035)',
                    fontSize: '0.76rem',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ opacity: 0.68 }}>ทีม</span>
                    <strong style={{ color: isMentor ? '#f5c76b' : '#d71920' }}>{b.teamName}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ opacity: 0.68 }}>สถานศึกษา</span>
                    <strong style={{ textAlign: 'right' }}>{b.school}</strong>
                  </div>
                </div>

                {/* Scannable 1D Barcode (Code 128) */}
                <div
                  style={{
                    width: '100%',
                    marginTop: '0.9rem',
                    padding: '0.55rem 0.5rem',
                    borderRadius: '14px',
                    background: '#ffffff',
                    border: isMentor ? '2px solid rgba(245,199,107,0.45)' : '1px solid rgba(17,19,24,0.12)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {barUrl ? (
                    <img
                      src={barUrl}
                      alt={`บาร์โค้ดสำหรับยิงเช็คชื่อ ${b.badgeCode}`}
                      style={{ width: '100%', maxHeight: 74, objectFit: 'contain', display: 'block' }}
                    />
                  ) : (
                    <div style={{ height: 74 }} />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => barUrl && downloadBadgePng(b, barUrl)}
                  disabled={!barUrl}
                  style={{
                    marginTop: '0.85rem',
                    width: '100%',
                    padding: '0.55rem 0.85rem',
                    borderRadius: '12px',
                    border: isMentor ? '1px solid rgba(255,255,255,0.22)' : '1px solid rgba(17,19,24,0.14)',
                    background: isMentor ? 'rgba(255,255,255,0.1)' : '#ffffff',
                    color: isMentor ? '#ffffff' : '#111318',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Download size={14} aria-hidden="true" />
                  ดาวน์โหลดบัตร PNG
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
