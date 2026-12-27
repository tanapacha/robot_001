import React, { useCallback, useRef, useState } from 'react';
import { Clock, Cpu, Plus, Radio, ShieldCheck, Users } from 'lucide-react';

interface InteractiveRobotStageProps {
  registrationOpen: boolean;
}

interface HotspotSpec {
  id: string;
  x: string;
  y: string;
  tag: string;
  title: string;
  desc: string;
  clause: string;
  icon: React.ReactNode;
}

const HOTSPOTS: HotspotSpec[] = [
  {
    id: 'lidar',
    x: '50.5%',
    y: '34%',
    tag: 'SENSOR & BEEP ALERT',
    title: 'ตรวจจับสิ่งกีดขวาง + ร้อง Beep 1 ครั้ง',
    desc: 'เมื่อเข้าใกล้สิ่งกีดขวาง 3–5 จุด ต้องส่งเสียง Beep 1 ครั้งให้ได้ยินชัดเจนภายในระยะ 1.5 เมตรก่อนเคลื่อนที่หลบโดยไม่ชนล้ม',
    clause: 'กติกาข้อ 4 & 6.1–6.4',
    icon: <ShieldCheck size={16} aria-hidden="true" />,
  },
  {
    id: 'wireless',
    x: '32%',
    y: '62%',
    tag: '100% AUTONOMOUS',
    title: 'Arduino UNO R3 / micro:bit (ผู้จัดเตรียมให้)',
    desc: 'กดปุ่มเริ่มเพียงครั้งเดียว หุ่นยนต์ต้องทำงานอัตโนมัติ 100% ใช้ชุดและไฟเลี้ยงไม่เกิน 9V ของผู้จัด ห้ามใช้รีโมตหรือไร้สายทุกชนิด',
    clause: 'กติกาข้อ 5.2–5.3 & 5.7',
    icon: <Radio size={16} aria-hidden="true" />,
  },
  {
    id: 'chassis',
    x: '71%',
    y: '48%',
    tag: '25 × 25 CM SPEC',
    title: 'ขนาดไม่เกิน 25 × 25 ซม. (สูงไม่จำกัด)',
    desc: 'ต้องวางใส่ลงในกล่องตรวจขนาด 25 × 25 ซม. ได้ก่อนแข่ง ห้ามแยกหรือขยายขนาด และห้ามนำบอร์ด/เซนเซอร์ส่วนตัวติดเพิ่ม',
    clause: 'กติกาข้อ 5.1 & 5.4',
    icon: <Cpu size={16} aria-hidden="true" />,
  },
];

export const InteractiveRobotStage: React.FC<InteractiveRobotStageProps> = ({
  registrationOpen,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<string>('lidar');
  const [tilt, setTilt] = useState<{ rx: number; ry: number; gx: number; gy: number }>({
    rx: 0,
    ry: 0,
    gx: 50,
    gy: 20,
  });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    const nx = px / 100 - 0.5;
    const ny = py / 100 - 0.5;
    setTilt({ rx: -ny * 4.5, ry: nx * 5.5, gx: px, gy: py });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 20 });
  }, []);

  const activeSpec = HOTSPOTS.find((h) => h.id === activeId) || HOTSPOTS[0];

  return (
    <div
      className="robot-stage-outer"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      ref={stageRef}
    >
      <div
        className="hardware-stage-v4"
        style={{
          transform: `perspective(1400px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          ['--glare-x' as string]: `${tilt.gx}%`,
          ['--glare-y' as string]: `${tilt.gy}%`,
        }}
      >
        <div className="robot-stage-glare" aria-hidden="true" />
        {/* Robot Visual Frame (keeps hotspot % coordinates locked to robot across all screen sizes) */}
        <div className="robot-visual-frame">
          {/* Top Floating Glass Telemetry Pills */}
          <span
            className="floating-spec-pill"
            style={{ insetBlockStart: '1rem', insetInlineStart: '1rem' }}
          >
            <span className="pulse-dot" aria-hidden="true" />
            {registrationOpen ? 'เปิดรับสมัคร • ปิด 15 ม.ค. 2570' : 'ปิดรับสมัครแล้ว'}
          </span>

          <span
            className="floating-spec-pill hide-mobile"
            style={{ insetBlockStart: '1rem', insetInlineEnd: '1rem' }}
          >
            <Users size={15} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
            อายุ 16–20 ปี • ไม่เกิน 4 คน/ทีม
          </span>

          {/* Studio Robot Centerpiece */}
          <img
            src="./hero-robot.webp"
            alt="หุ่นยนต์แข่งขันแบบภารกิจ สาขาวิชาคอมพิวเตอร์ศึกษา มหาวิทยาลัยนครพนม"
            className="hardware-stage-img-v4"
            fetchPriority="high"
            decoding="async"
          />

          {/* Interactive Hardware Hotspot Pins */}
          {HOTSPOTS.map((pin) => {
            const isActive = pin.id === activeId;
            return (
              <button
                key={pin.id}
                type="button"
                className={`hotspot-pin ${isActive ? 'is-active' : ''}`}
                style={{ left: pin.x, top: pin.y }}
                aria-label={`ดูรายละเอียด: ${pin.title}`}
                aria-pressed={isActive}
                onClick={() => setActiveId(pin.id)}
                onMouseEnter={() => setActiveId(pin.id)}
              >
                <span className="hotspot-ping" aria-hidden="true" />
                <Plus
                  size={15}
                  aria-hidden="true"
                  style={{
                    transform: isActive ? 'rotate(45deg)' : 'rotate(0deg)',
                    transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Floating Apple Vision Pro Spec Dock at Bottom */}
        <div className="robot-spec-dock" role="region" aria-live="polite" aria-label="สเปกและข้อกำหนดหุ่นยนต์">
          <div className="robot-spec-dock-left">
            <span className="robot-spec-icon">{activeSpec.icon}</span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--brand-red)', letterSpacing: '0.06em' }}>
                  {activeSpec.tag}
                </span>
                <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  • {activeSpec.clause}
                </span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                {activeSpec.title}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {activeSpec.desc}
              </div>
            </div>
          </div>

          <div className="robot-spec-dots" role="group" aria-label="เลือกจุดสำรวจบนตัวหุ่นยนต์">
            {HOTSPOTS.map((pin, idx) => (
              <button
                key={pin.id}
                type="button"
                className={`spec-dot-btn ${pin.id === activeId ? 'is-active' : ''}`}
                onClick={() => setActiveId(pin.id)}
                aria-label={`จุดที่ ${idx + 1}: ${pin.title}`}
              >
                <span className="mono">0{idx + 1}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Subtle micro caption below stage */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.5rem',
          marginBlockStart: '0.9rem',
          fontSize: '0.8rem',
          color: 'var(--text-muted)',
        }}
      >
        <Clock size={14} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
        <span>แตะหรือชี้ที่จุด <strong className="mono">+</strong> บนตัวหุ่นยนต์เพื่อสำรวจข้อกำหนดหลักในการแข่งขัน</span>
      </div>
    </div>
  );
};
