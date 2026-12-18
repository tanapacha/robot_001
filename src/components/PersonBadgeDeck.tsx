import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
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
    list.push({
      badgeCode: `${props.teamCode}-S${idx + 1}`,
      role: 'student',
      personName: m.fullName.trim(),
      subtitle: m.grade ? `นักเรียนระดับชั้น ${m.grade}` : 'นักเรียนผู้เข้าแข่งขัน',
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

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function downloadBadgePng(badge: PersonBadge, qrDataUrl: string) {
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
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CE • NPU ROBOTICS OPEN HOUSE 2570', 450, 130);

  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.68)' : '#64748b';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 450, 168);

  // Role Pill
  const pillW = 460;
  const pillH = 62;
  const pillX = (900 - pillW) / 2;
  const pillY = 212;
  ctx.fillStyle = isMentor ? '#ffffff' : '#111318';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 31);
  ctx.fill();

  ctx.fillStyle = isMentor ? '#111318' : '#ffffff';
  ctx.font = '700 26px -apple-system, sans-serif';
  ctx.fillText(
    isMentor ? 'MENTOR • อาจารย์ผู้ควบคุมทีม' : 'COMPETITOR • นักเรียนผู้เข้าแข่งขัน',
    450,
    pillY + 40
  );

  // Person Name
  ctx.fillStyle = isMentor ? '#ffffff' : '#111318';
  ctx.font = '700 50px -apple-system, sans-serif';
  ctx.fillText(badge.personName.slice(0, 28), 450, 365);

  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.72)' : '#475569';
  ctx.font = '500 26px -apple-system, sans-serif';
  ctx.fillText(badge.subtitle, 450, 412);

  // Info Card
  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.06)' : '#ffffff';
  ctx.strokeStyle = isMentor ? 'rgba(255,255,255,0.14)' : 'rgba(17,19,24,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(72, 462, 756, 230, 24);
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

  drawRow('ชื่อทีม', badge.teamName, 522, true);
  drawRow('สถานศึกษา', badge.school, 582);
  drawRow('หุ่นยนต์', badge.robotName || '-', 642);

  // QR Code Box (always crisp white background for 100% reliable scanning)
  const qrBoxSize = 340;
  const qrBoxX = (900 - qrBoxSize) / 2;
  const qrBoxY = 748;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = isMentor ? 'rgba(245,199,107,0.5)' : 'rgba(17,19,24,0.12)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 24);
  ctx.fill();
  ctx.stroke();

  const qrImg = await loadImage(qrDataUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, qrBoxX + 24, qrBoxY + 24, qrBoxSize - 48, qrBoxSize - 48);
  }

  // Badge Code & Instructions
  ctx.textAlign = 'center';
  ctx.fillStyle = isMentor ? '#f5c76b' : '#d71920';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(badge.badgeCode, 450, 1148);

  ctx.fillStyle = isMentor ? 'rgba(255,255,255,0.7)' : '#475569';
  ctx.font = '500 22px -apple-system, sans-serif';
  ctx.fillText('สแกน QR Code เพื่อเช็คชื่อรายงานตัวหน้าสนามแข่งขัน', 450, 1196);
  ctx.fillText('วันพุธที่ 13 มกราคม 2570 • คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 450, 1234);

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

function openPrintableBadges(badges: PersonBadge[], qrMap: Record<string, string>) {
  const win = window.open('', '_blank', 'width=1024,height=780');
  if (!win) return;

  const cardsHtml = badges
    .map((b) => {
      const isMentor = b.role === 'mentor';
      const qr = qrMap[b.badgeCode] || '';
      return `
        <div class="badge ${isMentor ? 'badge-mentor' : 'badge-student'}">
          <div class="accent"></div>
          <div class="punch"></div>
          <div class="kicker">CE • NPU ROBOTICS 2570</div>
          <div class="role-pill">${isMentor ? 'MENTOR • อาจารย์ผู้ควบคุมทีม' : 'COMPETITOR • นักเรียนผู้เข้าแข่งขัน'}</div>
          <div class="person-name">${escapeHtml(b.personName)}</div>
          <div class="person-sub">${escapeHtml(b.subtitle)}</div>
          <div class="meta-box">
            <div><span>ทีม</span><strong>${escapeHtml(b.teamName)}</strong></div>
            <div><span>โรงเรียน</span><strong>${escapeHtml(b.school)}</strong></div>
            <div><span>หุ่นยนต์</span><strong>${escapeHtml(b.robotName || '-')}</strong></div>
          </div>
          <div class="qr-wrap">
            ${qr ? `<img src="${qr}" alt="${escapeHtml(b.badgeCode)}" />` : ''}
          </div>
          <div class="code">${escapeHtml(b.badgeCode)}</div>
          <div class="foot">สแกน QR เพื่อเช็คชื่อรายงานตัว • 13 ม.ค. 2570</div>
        </div>
      `;
    })
    .join('');

  win.document.write(`<!doctype html>
  <html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>บัตรประจำตัวผู้เข้าแข่งขันและอาจารย์ — ${escapeHtml(badges[0]?.teamCode || '')}</title>
    <style>
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: 'IBM Plex Sans Thai', -apple-system, sans-serif; margin: 0; padding: 20px; background: #f1f5f9; color: #111318; }
      .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
      .toolbar button { padding: 10px 18px; background: #d71920; color: #fff; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
      .grid { display: grid; grid-template-columns: repeat(2, 8.6cm); gap: 16px; justify-content: center; }
      .badge {
        width: 8.6cm; height: 12.6cm; border-radius: 16px; overflow: hidden;
        padding: 16px 16px 14px; position: relative; display: flex; flex-direction: column; align-items: center; text-align: center;
        border: 1px solid rgba(17,19,24,0.14); page-break-inside: avoid;
      }
      .badge-student { background: #ffffff; color: #111318; }
      .badge-mentor { background: #111318; color: #ffffff; border-color: #2c3140; }
      .accent { position: absolute; top: 0; left: 0; right: 0; height: 8px; background: #d71920; }
      .badge-mentor .accent { background: #d4a351; }
      .punch { width: 44px; height: 8px; border-radius: 99px; background: #e2e8f0; margin-top: 6px; margin-bottom: 10px; }
      .badge-mentor .punch { background: #2c3140; }
      .kicker { font-family: monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; color: #d71920; }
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
      .qr-wrap {
        margin-top: 12px; padding: 8px; background: #ffffff; border-radius: 12px;
        border: 1px solid rgba(17,19,24,0.12);
      }
      .qr-wrap img { width: 124px; height: 124px; display: block; }
      .code { margin-top: 8px; font-family: monospace; font-size: 14px; font-weight: 700; color: #d71920; }
      .badge-mentor .code { color: #f5c76b; }
      .foot { margin-top: 2px; font-size: 9.5px; opacity: 0.68; }
      @media print {
        body { background: #ffffff; padding: 0; }
        .toolbar { display: none; }
      }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <div><strong>ชุดบัตรประจำตัวทีม ${escapeHtml(badges[0]?.teamCode || '')}</strong> (นักเรียนสีขาว • อาจารย์สีดำ)</div>
      <button onclick="window.print()">พิมพ์บัตรทั้งหมด (A4)</button>
    </div>
    <div class="grid">${cardsHtml}</div>
  </body>
  </html>`);
  win.document.close();
}

export const PersonBadgeDeck: React.FC<PersonBadgeDeckProps> = (props) => {
  const badges = useMemo(() => buildBadges(props), [props]);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      badges.map(async (b) => {
        const url = await QRCode.toDataURL(b.badgeCode, {
          width: 280,
          margin: 1,
          errorCorrectionLevel: 'M',
          color: { dark: '#111318', light: '#ffffff' },
        });
        return [b.badgeCode, url] as const;
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      entries.forEach(([k, v]) => {
        next[k] = v;
      });
      setQrMap(next);
    });
    return () => {
      active = false;
    };
  }, [badges]);

  const studentCount = badges.filter((b) => b.role === 'student').length;
  const mentorCount = badges.filter((b) => b.role === 'mentor').length;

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
            บัตรนักเรียน (สีขาว) {studentCount} ใบ
          </span>
          <span className="chip" style={{ background: '#111318', color: '#ffffff', border: '1px solid #2b2f3a' }}>
            <ShieldCheck size={13} aria-hidden="true" />
            บัตรอาจารย์ (สีดำ) {mentorCount} ใบ
          </span>
        </div>

        <button
          type="button"
          className="btn btn-dark btn-sm"
          onClick={() => openPrintableBadges(badges, qrMap)}
          disabled={Object.keys(qrMap).length === 0}
        >
          <Printer size={15} aria-hidden="true" />
          พิมพ์บัตรทั้งหมด ({badges.length} ใบ)
        </button>
      </div>

      <div
        style={{
          display: 'grid',
          gap: '1rem',
          gridTemplateColumns: 'repeat(auto-fit, minmax(15.5rem, 1fr))',
        }}
      >
        {badges.map((b) => {
          const isMentor = b.role === 'mentor';
          const qr = qrMap[b.badgeCode];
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
                    letterSpacing: '0.06em',
                    color: isMentor ? '#f5c76b' : '#d71920',
                  }}
                >
                  CE • NPU ROBOTICS 2570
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
                  {isMentor ? 'MENTOR • อาจารย์ผู้ควบคุมทีม' : 'COMPETITOR • นักเรียน'}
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
                    <span style={{ opacity: 0.68 }}>โรงเรียน</span>
                    <strong style={{ textAlign: 'right' }}>{b.school}</strong>
                  </div>
                </div>

                {/* Scannable QR Code */}
                <div
                  style={{
                    marginTop: '0.9rem',
                    padding: '0.55rem',
                    borderRadius: '14px',
                    background: '#ffffff',
                    border: isMentor ? '2px solid rgba(245,199,107,0.45)' : '1px solid rgba(17,19,24,0.1)',
                  }}
                >
                  {qr ? (
                    <img
                      src={qr}
                      alt={`QR Code สำหรับเช็คชื่อ ${b.badgeCode}`}
                      style={{ width: 126, height: 126, display: 'block' }}
                    />
                  ) : (
                    <div style={{ width: 126, height: 126 }} />
                  )}
                </div>

                <div
                  className="mono"
                  style={{
                    marginTop: '0.55rem',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    color: isMentor ? '#f5c76b' : '#d71920',
                  }}
                >
                  {b.badgeCode}
                </div>

                <button
                  type="button"
                  onClick={() => qr && downloadBadgePng(b, qr)}
                  disabled={!qr}
                  style={{
                    marginTop: '0.8rem',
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
