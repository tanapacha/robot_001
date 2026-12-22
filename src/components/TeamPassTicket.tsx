import React, { useCallback, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';

interface TeamPassTicketProps {
  teamCode?: string;
  teamName: string;
  school: string;
  province?: string;
  robotName: string;
  memberCount: number;
  mentorName: string;
  readinessPct?: number;
  isIssued?: boolean;
}

function buildMatrixBits(seedStr: string): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 9;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setCorner = (ox: number, oy: number) => {
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        grid[oy + y][ox + x] = !(x === 1 && y === 1) || (ox === 0 && oy === 0);
      }
    }
  };
  setCorner(0, 0);
  setCorner(6, 0);
  setCorner(0, 6);

  let s = Math.abs(hash) || 1234567;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inCorner =
        (x < 3 && y < 3) || (x >= 6 && y < 3) || (x < 3 && y >= 6);
      if (inCorner) continue;
      s = (s * 1664525 + 1013904223) >>> 0;
      grid[y][x] = (s & 3) !== 0;
    }
  }
  return grid;
}

export const TeamPassTicket: React.FC<TeamPassTicketProps> = ({
  teamCode,
  teamName,
  school,
  province,
  robotName,
  memberCount,
  mentorName,
  readinessPct = 100,
  isIssued = false,
}) => {
  const displayCode = teamCode || 'CE70-PENDING';
  const displayTeam = teamName.trim() || 'ชื่อทีมของคุณ';
  const displaySchool = school.trim() || 'สถานศึกษา / โรงเรียน';
  const displayRobot = robotName.trim() || '—';
  const displayMentor = mentorName.trim() || '—';

  const cardRef = useRef<HTMLDivElement>(null);
  const [holo, setHolo] = useState<{ rx: number; ry: number; px: number; py: number }>({
    rx: 0,
    ry: 0,
    px: 50,
    py: 50,
  });

  const handlePointerMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const rx = -((py / 100) - 0.5) * 9;
    const ry = ((px / 100) - 0.5) * 11;
    setHolo({ rx, ry, px, py });
  }, []);

  const handlePointerLeave = useCallback(() => {
    setHolo({ rx: 0, ry: 0, px: 50, py: 50 });
  }, []);

  const matrix = useMemo(
    () => buildMatrixBits(`${displayCode}|${displayTeam}|${displaySchool}`),
    [displayCode, displayTeam, displaySchool]
  );

  const handleDownloadPassPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Luminous Pearl & Soft Rose Ceramic Pass Background
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.65, '#f8fafc');
    grad.addColorStop(1, '#fff1f2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle crimson top accent bar
    ctx.fillStyle = '#d71920';
    ctx.fillRect(84, 72, 140, 8);

    ctx.fillStyle = '#d71920';
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText('CE • NPU ROBOTICS OPEN HOUSE 2570', 84, 132);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 24px -apple-system, sans-serif';
    ctx.fillText('สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 84, 174);

    ctx.strokeStyle = 'rgba(30,41,59,0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, 224);
    ctx.lineTo(996, 224);
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('OFFICIAL TEAM PASS', 84, 290);

    ctx.fillStyle = '#1e2430';
    ctx.font = '700 64px -apple-system, sans-serif';
    ctx.fillText(displayTeam.slice(0, 26), 84, 370);

    ctx.fillStyle = '#475569';
    ctx.font = '500 30px -apple-system, sans-serif';
    ctx.fillText(
      `${displaySchool}${province ? ` • ${province}` : ''}`.slice(0, 42),
      84,
      425
    );

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(84, 490, 912, 360);
    ctx.strokeStyle = 'rgba(30,41,59,0.1)';
    ctx.strokeRect(84, 490, 912, 360);

    const drawRow = (label: string, val: string, y: number, highlight = false) => {
      ctx.fillStyle = '#64748b';
      ctx.font = '500 26px -apple-system, sans-serif';
      ctx.fillText(label, 128, y);

      ctx.fillStyle = highlight ? '#d71920' : '#1e2430';
      ctx.font = '700 28px "JetBrains Mono", -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(val, 952, y);
      ctx.textAlign = 'left';
    };

    drawRow('รหัสอ้างอิงทีม (TEAM ID)', displayCode, 565, true);
    drawRow('ชื่อหุ่นยนต์ (ROBOT)', displayRobot, 640);
    drawRow('จำนวนผู้เข้าแข่งขัน', `${memberCount} คน (รุ่น ม.ปลาย)`, 715);
    drawRow('อาจารย์ผู้ควบคุมทีม', displayMentor.slice(0, 28), 790);

    ctx.setLineDash([12, 12]);
    ctx.strokeStyle = 'rgba(30,41,59,0.16)';
    ctx.beginPath();
    ctx.moveTo(84, 930);
    ctx.lineTo(996, 930);
    ctx.stroke();
    ctx.setLineDash([]);

    const boxX = 796;
    const boxY = 990;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(boxX, boxY, 200, 200);
    ctx.strokeStyle = 'rgba(30,41,59,0.14)';
    ctx.strokeRect(boxX, boxY, 200, 200);
    const cell = 18;
    const pad = 19;
    ctx.fillStyle = '#d71920';
    matrix.forEach((row, ry) => {
      row.forEach((bit, rx) => {
        if (bit) {
          ctx.fillRect(boxX + pad + rx * cell, boxY + pad + ry * cell, cell - 2, cell - 2);
        }
      });
    });

    ctx.fillStyle = '#1e2430';
    ctx.font = '700 32px -apple-system, sans-serif';
    ctx.fillText('วันจันทร์ที่ 18 มกราคม พ.ศ. 2570', 84, 1055);

    ctx.fillStyle = '#64748b';
    ctx.font = '500 25px -apple-system, sans-serif';
    ctx.fillText('งาน Open House คณะครุศาสตร์ มหาวิทยาลัยนครพนม', 84, 1105);
    ctx.fillText('กรุณาแสดงบัตรนี้ ณ จุดลงทะเบียนรายงานตัวหน้าสนามแข่งขัน', 84, 1150);

    const link = document.createElement('a');
    link.download = `${displayCode}_${displayTeam.replace(/\s+/g, '_')}_Pass.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="team-pass-holo-wrap">
      <div
        ref={cardRef}
        className="luxury-pass-card team-pass-ticket"
        onMouseMove={handlePointerMove}
        onMouseLeave={handlePointerLeave}
        style={{
          transform: `rotateX(${holo.rx}deg) rotateY(${holo.ry}deg)`,
          ['--px' as string]: `${holo.px}%`,
          ['--py' as string]: `${holo.py}%`,
        }}
      >
        <div className="team-pass-holo-foil" aria-hidden="true" />
      {/* Top Header */}
      <div className="luxury-pass-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <img src="./logos/edu-npu-logo.png" alt="" style={{ height: 28, width: 'auto' }} />
          <span style={{ width: 1, height: 18, background: 'var(--hairline-strong)' }} aria-hidden="true" />
          <img src="./logos/ce-npu-logo.png" alt="" style={{ height: 28, width: 'auto' }} />
        </div>
        {isIssued ? (
          <span className="status-pill status-verified" style={{ fontSize: '0.74rem', padding: '0.22rem 0.65rem' }}>
            <CheckCircle2 size={13} aria-hidden="true" />
            REGISTERED
          </span>
        ) : (
          <span className="chip chip-red mono" style={{ fontSize: '0.68rem', padding: '0.2rem 0.6rem' }}>
            TEAM PASS
          </span>
        )}
      </div>

      {/* Team Identity */}
      <div style={{ marginBlock: '1.15rem 1.25rem' }}>
        <div className="mono" style={{ fontSize: '0.7rem', letterSpacing: '0.06em', color: 'var(--brand-red)', fontWeight: 700 }}>
          {displayCode}
        </div>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: isIssued ? '1.65rem' : '1.4rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
            letterSpacing: '-0.025em',
            lineHeight: 1.2,
            marginTop: 4,
          }}
        >
          {displayTeam}
        </div>
        <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 4 }}>
          {displaySchool}
          {province?.trim() ? ` • ${province.trim()}` : ''}
        </div>
      </div>

      {/* Spec Table */}
      <div className="luxury-pass-specs">
        <div className="luxury-pass-row">
          <span>หุ่นยนต์ประจำทีม</span>
          <strong className="mono">{displayRobot}</strong>
        </div>
        <div className="luxury-pass-row">
          <span>สมาชิกผู้เข้าแข่งขัน</span>
          <strong className="mono">{memberCount} คน</strong>
        </div>
        <div className="luxury-pass-row">
          <span>ผู้ควบคุมทีม</span>
          <span>{displayMentor}</span>
        </div>
        <div className="luxury-pass-row">
          <span>กำหนดการแข่งขัน</span>
          <strong className="mono" style={{ color: 'var(--brand-red)' }}>18 ม.ค. 2570</strong>
        </div>
      </div>

      {/* Perforated Divider */}
      <div className="luxury-pass-perforation" aria-hidden="true" />

      {/* Bottom Stub */}
      <div className="luxury-pass-stub">
        <div style={{ flex: 1, minInlineSize: 0 }}>
          {isIssued ? (
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBlockEnd: '0.65rem' }}>
                บันทึกบัตรประจำตัวทีมเก็บไว้ในโทรศัพท์สำหรับยื่นรายงานตัวหน้างาน
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleDownloadPassPng}
              >
                <Download size={15} aria-hidden="true" />
                บันทึกรูปบัตรทีม (PNG)
              </button>
            </div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBlockEnd: 6 }}>
                <span style={{ color: 'var(--text-muted)' }}>ความครบถ้วนข้อมูล</span>
                <strong className="mono" style={{ color: readinessPct === 100 ? 'var(--status-ok)' : 'var(--brand-red)' }}>
                  {readinessPct}%
                </strong>
              </div>
              <div style={{ height: 6, borderRadius: 999, background: 'rgba(30,41,59,0.08)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${readinessPct}%`,
                    borderRadius: 999,
                    background: readinessPct === 100 ? 'var(--status-ok)' : 'var(--brand-red)',
                    transition: 'width 360ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              </div>
              <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 8 }}>
                OPEN HOUSE • EDU NPU
              </div>
            </div>
          )}
        </div>

        {/* Crisp Crimson-Slate Architectural SVG Matrix */}
        <div className="luxury-pass-qr" aria-hidden="true">
          <svg width="58" height="58" viewBox="0 0 9 9" shapeRendering="crispEdges">
            {matrix.map((row, y) =>
              row.map((bit, x) =>
                bit ? (
                  <rect
                    key={`${x}-${y}`}
                    x={x}
                    y={y}
                    width={0.84}
                    height={0.84}
                    fill={(x < 3 && y < 3) ? '#d71920' : '#334155'}
                  />
                ) : null
              )
            )}
          </svg>
        </div>
      </div>
      </div>
    </div>
  );
};
