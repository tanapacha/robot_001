import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Calendar,
  Check,
  Download,
  MapPin,
  Maximize2,
  Navigation,
  Phone,
  ShieldAlert,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  CompetitionConfig,
  MissionRecordScore,
  PageId,
  RegisteredTeam,
} from '../types';
import { InteractiveRobotStage } from '../components/InteractiveRobotStage';
import { LineContactCard } from '../components/LineContactCard';
import { SpotlightCard } from '../components/SpotlightCard';
import { useCountUp } from '../hooks/useCountUp';
import { GOOGLE_DOC_PDF_EXPORT_URL, LINE_CONTACT_GROUP_URL } from '../data/rulesData';
import { compareMissionScores } from '../services/competitionService';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  teams: RegisteredTeam[];
  recordScores: MissionRecordScore[];
  config: CompetitionConfig;
}

const EVENT_DATE_ISO = '2027-01-18T08:30:00+07:00';

function computeCountdown() {
  const diff = new Date(EVENT_DATE_ISO).getTime() - Date.now();
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0 };
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  teams,
  recordScores,
  config,
}) => {
  const [countdown, setCountdown] = useState(computeCountdown);
  const posterDialogRef = useRef<HTMLDialogElement>(null);
  const [activePoster, setActivePoster] = useState<'competition' | 'seminar'>('competition');
  const [isPosterOpen, setIsPosterOpen] = useState(false);
  const [checkedDocs, setCheckedDocs] = useState<[boolean, boolean, boolean]>([
    false,
    false,
    false,
  ]);

  const openPosterDialog = () => {
    setIsPosterOpen(true);
    posterDialogRef.current?.showModal();
  };

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(computeCountdown()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const verifiedCount = teams.filter((t) => t.status === 'verified').length;
  const verifiedPctTarget = teams.length > 0 ? Math.round((verifiedCount / teams.length) * 100) : 0;
  const animatedTeams = useCountUp(teams.length, 650);
  const animatedPct = useCountUp(verifiedPctTarget, 800);

  const ringCircumference = 2 * Math.PI * 40;
  const ringDashOffset = ringCircumference * (1 - animatedPct / 100);

  const topLeaders = useMemo(() => {
    return [...recordScores]
      .filter((r) => !r.disqualified && r.bestScore > 0)
      .sort(compareMissionScores)
      .slice(0, 3);
  }, [recordScores]);

  const maxLeaderScore = topLeaders[0]?.bestScore || 300;
  const docsReadyCount = checkedDocs.filter(Boolean).length;

  const toggleDoc = (idx: number) => {
    setCheckedDocs((prev) => {
      const next = [...prev] as [boolean, boolean, boolean];
      next[idx] = !next[idx];
      return next;
    });
  };

  return (
    <div>
      {/* =====================================================================
          ACT 1: FULL-BLEED CERAMIC KEYNOTE HERO + INTERACTIVE ROBOT STAGE
          ===================================================================== */}
      <section className="keynote-stage" aria-labelledby="hero-title">
        <div className="container">
          <div className="keynote-stage-header" data-reveal="">
            <div className="host-ribbon">
              <div className="host-ribbon-logos">
                <img src="./logos/edu-npu-logo.png" alt="คณะครุศาสตร์ ม.นครพนม" decoding="async" />
                <span className="brand-divider" aria-hidden="true" style={{ height: '1.15rem' }} />
                <img src="./logos/ce-npu-logo.png" alt="สาขาวิชาคอมพิวเตอร์ศึกษา ม.นครพนม" decoding="async" />
              </div>
              <span className="host-ribbon-text">
                สาขาวิชาคอมพิวเตอร์ศึกษา • คณะครุศาสตร์ ม.นครพนม
              </span>
            </div>

            <h1 id="hero-title" className="keynote-display-h1">
              EDU ZERO ERROR
              <br />
              <span className="hero-crimson-text">ภารกิจไร้พลาด</span>
            </h1>

            <p className="keynote-lead">
              งาน Open House คณะครุศาสตร์ มหาวิทยาลัยนครพนม วันที่ 18 มกราคม 2570
              สมัครทีม ตรวจสอบรายชื่อ และติดตามผลคะแนนสดครบจบในเว็บเดียว
            </p>

            <div className="hero-meta-pills">
              <div className="hero-save-date-pill" aria-label="SAVE THE DATE แล้วพบกัน 18.01.2027">
                <Calendar size={15} aria-hidden="true" />
                <span className="hero-save-date-tag">SAVE THE DATE</span>
                <span className="hero-save-date-sep" aria-hidden="true">|</span>
                <span className="hero-save-date-main">แล้วพบกัน 18.01.2027</span>
              </div>

              <div className="hero-countdown-pill" aria-label="เวลานับถอยหลังสู่วันแข่งขัน">
                <span className="hero-countdown-dot" aria-hidden="true" />
                <span>นับถอยหลังสู่วันแข่ง</span>
                <span className="hero-countdown-digits">
                  {countdown.days} วัน {String(countdown.hours).padStart(2, '0')}:
                  {String(countdown.minutes).padStart(2, '0')}:
                  {String(countdown.seconds).padStart(2, '0')}
                </span>
              </div>
            </div>

            <div className="keynote-cta-row">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('register')}
              >
                สมัครเข้าร่วมแข่งขัน
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('scoreboard')}
              >
                <Trophy size={17} aria-hidden="true" />
                ดูตารางคะแนนสด
              </button>
            </div>
          </div>

          <div data-reveal="" data-delay="1">
            <InteractiveRobotStage registrationOpen={config.registrationOpen} />
          </div>
        </div>
      </section>

      {/* =====================================================================
          ACT 2: FULL-BLEED LUMINOUS PEARL SHOWROOM (COUNTDOWN + LIVE TOP 3)
          ===================================================================== */}
      <section className="dark-showroom-band" aria-labelledby="showroom-heading">
        <div className="container">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '1rem',
              marginBlockEnd: '2rem',
            }}
          >
            <div>
              <span className="bento-eyebrow">
                <Calendar size={14} aria-hidden="true" />
                OPEN HOUSE MATCHDAY SHOWROOM
              </span>
              <h2
                id="showroom-heading"
                style={{
                  fontSize: 'clamp(1.75rem, 1.2rem + 1.8vw, 2.75rem)',
                  margin: 0,
                  color: 'var(--text-primary)',
                }}
              >
                นับถอยหลังสู่สนามจริง 18 มกราคม 2570
              </h2>
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.94rem', fontWeight: 500 }}>
              <MapPin
                size={15}
                style={{ display: 'inline', verticalAlign: '-2px', marginInlineEnd: 5, color: 'var(--brand-red)' }}
                aria-hidden="true"
              />
              {config.venueText}
            </div>
          </div>

          <div className="bento-grid">
            {/* LEFT 7 COLS: PRECISION COUNTDOWN */}
            <SpotlightCard
              dark
              className="col-span-7"
              data-reveal=""
              style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.75rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBlockEnd: '1.25rem' }}>
                  <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--brand-red)', fontWeight: 700 }}>
                    TIME TO KICKOFF
                  </span>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                    วันจันทร์ที่ 18 มกราคม พ.ศ. 2570 • 08:30 น.
                  </span>
                </div>

                <div className="countdown-strip" role="timer" aria-live="off">
                  <div className="countdown-cell">
                    <span className="countdown-val">{String(countdown.days).padStart(2, '0')}</span>
                    <span className="countdown-lbl">วัน</span>
                  </div>
                  <div className="countdown-cell">
                    <span className="countdown-val">{String(countdown.hours).padStart(2, '0')}</span>
                    <span className="countdown-lbl">ชั่วโมง</span>
                  </div>
                  <div className="countdown-cell">
                    <span className="countdown-val">{String(countdown.minutes).padStart(2, '0')}</span>
                    <span className="countdown-lbl">นาที</span>
                  </div>
                  <div className="countdown-cell">
                    <span className="countdown-val">{String(countdown.seconds).padStart(2, '0')}</span>
                    <span className="countdown-lbl">วินาที</span>
                    <span className="countdown-sec-bar" aria-hidden="true">
                      <span
                        className="countdown-sec-fill"
                        style={{ width: `${Math.round(((60 - countdown.seconds) / 60) * 100)}%` }}
                      />
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.85rem',
                  paddingBlockStart: '1.25rem',
                  borderBlockStart: '1px solid var(--hairline)',
                }}
              >
                <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  {config.deadlineText}
                </span>
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  onClick={() => onNavigate('register')}
                >
                  สมัครทีมเข้าแข่งขัน <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>
            </SpotlightCard>

            {/* RIGHT 5 COLS: LIVE TOP-3 SCOREBOARD PREVIEW */}
            <SpotlightCard
              interactive
              className="col-span-5"
              data-reveal=""
              data-delay="1"
              onClick={() => onNavigate('scoreboard')}
              style={{
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.1rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '1rem' }}>
                  <span className="bento-eyebrow" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span className="hero-countdown-dot" aria-hidden="true" style={{ width: 7, height: 7 }} />
                    <Trophy size={14} aria-hidden="true" />
                    LIVE TOP 3 LEADERS
                  </span>
                  <ArrowUpRight size={18} style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                </div>

                {topLeaders.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                    ผลคะแนนสดจะปรากฏทันทีเมื่อเริ่มการแข่งขันในวันงาน Open House
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                    {topLeaders.map((item, idx) => {
                      const pct = Math.max(12, Math.round((item.bestScore / maxLeaderScore) * 100));
                      const medal =
                        idx === 0
                          ? { bg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', fg: '#ffffff', border: 'rgba(217, 119, 6, 0.28)', rowBg: 'linear-gradient(135deg, rgba(255, 251, 235, 0.95) 0%, rgba(255, 241, 242, 0.65) 100%)' }
                          : idx === 1
                          ? { bg: 'linear-gradient(135deg, #64748b 0%, #94a3b8 100%)', fg: '#ffffff', border: 'rgba(100, 116, 139, 0.22)', rowBg: 'rgba(248, 250, 252, 0.9)' }
                          : { bg: 'linear-gradient(135deg, #b45309 0%, #d97706 100%)', fg: '#ffffff', border: 'rgba(180, 83, 9, 0.22)', rowBg: 'rgba(255, 247, 237, 0.7)' };
                      return (
                        <div
                          key={item.teamCode}
                          style={{
                            padding: '0.7rem 0.85rem',
                            borderRadius: 14,
                            background: medal.rowBg,
                            border: `1px solid ${medal.border}`,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minInlineSize: 0 }}>
                              <span
                                className="mono"
                                style={{
                                  width: 26,
                                  height: 26,
                                  borderRadius: 9,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  background: medal.bg,
                                  color: medal.fg,
                                  boxShadow: '0 2px 8px rgba(15, 23, 42, 0.14)',
                                  flexShrink: 0,
                                }}
                              >
                                {idx + 1}
                              </span>
                              <span style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.teamName}
                              </span>
                            </div>
                            <strong className="mono" style={{ color: idx === 0 ? 'var(--brand-red)' : 'var(--text-secondary)', fontSize: '0.95rem', flexShrink: 0 }}>
                              {item.bestScore} แต้ม
                            </strong>
                          </div>
                          <div style={{ height: 6, borderRadius: 999, background: 'rgba(15, 23, 42, 0.06)', marginTop: 7, overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${pct}%`,
                                borderRadius: 999,
                                background:
                                  idx === 0
                                    ? 'linear-gradient(90deg, #d71920, #f59e0b)'
                                    : idx === 1
                                    ? 'linear-gradient(90deg, #64748b, #94a3b8)'
                                    : 'linear-gradient(90deg, #b45309, #f59e0b)',
                                transition: 'width 500ms var(--ease-apple)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--brand-red)', display: 'flex', alignItems: 'center', gap: 5 }}>
                เปิดตารางคะแนน 3 รอบฉบับเต็ม <ArrowRight size={15} aria-hidden="true" />
              </div>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* =====================================================================
          ACT 2.5: OFFICIAL COMPETITION & SEMINAR POSTER SHOWCASE (LIQUID GLASS)
          ===================================================================== */}
      <section className="ceramic-bento-band" style={{ paddingBlockEnd: '1rem' }} aria-labelledby="poster-heading">
        <div className="container">
          <SpotlightCard className="col-span-12 poster-showcase-card" data-reveal="">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1.25rem' }}>
              <span className="bento-eyebrow" style={{ margin: 0 }}>
                <Award size={14} aria-hidden="true" />
                OFFICIAL POSTERS • EDU OPEN HOUSE 2027
              </span>
              <div className="sliding-seg" role="tablist" aria-label="เลือกดูโปสเตอร์ประชาสัมพันธ์">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activePoster === 'competition'}
                  className={`sliding-seg-btn ${activePoster === 'competition' ? 'is-active' : ''}`}
                  style={{
                    background: activePoster === 'competition' ? 'var(--lg-glass-surface-strong)' : 'transparent',
                    boxShadow: activePoster === 'competition' ? 'var(--lg-shadow-thumb)' : 'none',
                  }}
                  onClick={() => setActivePoster('competition')}
                >
                  โปสเตอร์การแข่งขัน
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activePoster === 'seminar'}
                  className={`sliding-seg-btn ${activePoster === 'seminar' ? 'is-active' : ''}`}
                  style={{
                    background: activePoster === 'seminar' ? 'var(--lg-glass-surface-strong)' : 'transparent',
                    boxShadow: activePoster === 'seminar' ? 'var(--lg-shadow-thumb)' : 'none',
                  }}
                  onClick={() => setActivePoster('seminar')}
                >
                  โปสเตอร์งานสัมมนา
                </button>
              </div>
            </div>

            <div className="poster-showcase-grid">
              <button
                type="button"
                className="poster-frame-glass"
                onClick={openPosterDialog}
                aria-label="คลิกเพื่อขยายดูโปสเตอร์ประชาสัมพันธ์ขนาดเต็ม"
              >
                <img
                  src={activePoster === 'competition' ? './poster-official-2570.webp' : './poster-seminar.webp'}
                  alt={
                    activePoster === 'competition'
                      ? 'โปสเตอร์ประชาสัมพันธ์ EDU ZERO ERROR ภารกิจไร้พลาด EDU Open House 2027 คณะครุศาสตร์ ม.นครพนม'
                      : 'โปสเตอร์เชิญเข้าร่วมสัมมนาวิชาการและการแข่งขันทักษะด้านหุ่นยนต์และระบบอัตโนมัติ'
                  }
                  className="poster-showcase-img"
                  loading="lazy"
                  decoding="async"
                />
                <span className="poster-zoom-pill">
                  <Maximize2 size={14} aria-hidden="true" />
                  คลิกขยายเต็มจอ
                </span>
              </button>

              <div className="poster-info-col">
                {activePoster === 'competition' ? (
                  <div>
                    <h2
                      id="poster-heading"
                      style={{
                        fontSize: 'clamp(1.6rem, 1.15rem + 1.4vw, 2.3rem)',
                        margin: '0 0 0.65rem',
                      }}
                    >
                      ประกาศรับสมัคร EDU ZERO ERROR ภารกิจไร้พลาด #1
                    </h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem', margin: '0 0 1.25rem' }}>
                      “เรียนรู้ สร้างสรรค์ นวัตกรรม สู่อนาคตที่ยั่งยืน” — งานแห่งการเรียนรู้ สู่อนาคตที่ยั่งยืน คณะครุศาสตร์ มหาวิทยาลัยนครพนม
                    </p>

                    <div className="poster-highlights">
                      <div className="poster-highlight-item">
                        <Calendar size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">วันและเวลาแข่งขัน</div>
                          <div className="poster-hl-val">18 มกราคม 2570 • เวลา 08.30 – 16.30 น.</div>
                        </div>
                      </div>
                      <div className="poster-highlight-item">
                        <MapPin size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">สถานที่จัดการแข่งขัน</div>
                          <div className="poster-hl-val">หอประชุมวชิรบพิตร ห้องประชุมโขงนคร มหาวิทยาลัยนครพนม</div>
                        </div>
                      </div>
                      <div className="poster-highlight-item">
                        <Users size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">รุ่นการแข่งขัน</div>
                          <div className="poster-hl-val">รุ่น U19 (อายุ 15–19 ปี • ชั้นมัธยมศึกษาตอนปลาย หรือ ปวช.)</div>
                        </div>
                      </div>
                      <div className="poster-highlight-item">
                        <Trophy size={17} style={{ color: 'var(--brand-amber)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">รางวัลการแข่งขัน</div>
                          <div className="poster-hl-val">เงินรางวัลรวม 4,000 บาท พร้อมเกียรติบัตร</div>
                        </div>
                      </div>
                      <div className="poster-highlight-item">
                        <Phone size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">สอบถามรายละเอียดเพิ่มเติม</div>
                          <div className="poster-hl-val">
                            เพจเฟซบุ๊ก Computer Education NPU Thailand • โทร. 098-805-5758 (ผู้ติดต่อประสานงาน) •{' '}
                            <a
                              href={LINE_CONTACT_GROUP_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: '#058a3b', textDecoration: 'underline', fontWeight: 700 }}
                            >
                              กลุ่ม LINE สอบถาม
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h2
                      id="poster-heading"
                      style={{
                        fontSize: 'clamp(1.6rem, 1.15rem + 1.4vw, 2.3rem)',
                        margin: '0 0 0.65rem',
                      }}
                    >
                      ขอเชิญเข้าร่วมสัมมนาวิชาการ
                    </h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.96rem', margin: '0 0 1.25rem' }}>
                      ภายใต้โครงการ สัมมนาวิชาการและการแข่งขันทักษะด้านหุ่นยนต์และระบบอัตโนมัติ
                    </p>

                    <div className="poster-highlights">
                      <div className="poster-highlight-item">
                        <Calendar size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">วันและเวลา</div>
                          <div className="poster-hl-val">18 มกราคม 2570 • เวลา 09.00 – 11.00 น.</div>
                        </div>
                      </div>
                      <div className="poster-highlight-item">
                        <MapPin size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">สถานที่จัดงาน</div>
                          <div className="poster-hl-val">ณ หอประชุมวชิรบพิตร มหาวิทยาลัยนครพนม</div>
                        </div>
                      </div>
                      <div className="poster-highlight-item">
                        <Phone size={17} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div className="poster-hl-label">สอบถามรายละเอียดเพิ่มเติม</div>
                          <div className="poster-hl-val">เพจเฟซบุ๊ก Computer Education NPU Thailand • โทร. 061-429-0364 (พลอย)</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginBlockStart: '1.35rem' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onNavigate('register')}
                  >
                    สมัครเข้าร่วมแข่งขัน
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={openPosterDialog}
                  >
                    <Maximize2 size={16} aria-hidden="true" />
                    ดูโปสเตอร์เต็มจอ
                  </button>
                  <a
                    href={activePoster === 'competition' ? './poster-official-2570.webp' : './poster-seminar.webp'}
                    download={
                      activePoster === 'competition'
                        ? 'CE-NPU-Robotics-2027-Poster.webp'
                        : 'CE-NPU-Robotics-2027-Seminar-Poster.webp'
                    }
                    className="btn btn-glass-dark"
                  >
                    <Download size={16} aria-hidden="true" />
                    บันทึกภาพ
                  </a>
                </div>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>

      {/* POSTER LIGHTBOX MODAL */}
      <dialog
        ref={posterDialogRef}
        className="app-dialog poster-lightbox-dialog"
        aria-label="โปสเตอร์ประชาสัมพันธ์ขนาดเต็ม"
        onClose={() => setIsPosterOpen(false)}
        onClick={(e) => {
          if (e.target === posterDialogRef.current) posterDialogRef.current?.close();
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1.25rem', borderBlockEnd: '1px solid var(--hairline)' }}>
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: '0.96rem' }}>
            {activePoster === 'competition'
              ? 'โปสเตอร์ประชาสัมพันธ์การแข่งขัน • EDU Open House 2027'
              : 'โปสเตอร์งานสัมมนาวิชาการ • EDU Open House 2027'}
          </strong>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <a
              href={activePoster === 'competition' ? './poster-official-2570.webp' : './poster-seminar.webp'}
              download={
                activePoster === 'competition'
                  ? 'CE-NPU-Robotics-2027-Poster.webp'
                  : 'CE-NPU-Robotics-2027-Seminar-Poster.webp'
              }
              className="btn btn-secondary btn-sm"
            >
              <Download size={14} aria-hidden="true" />
              ดาวน์โหลด
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => posterDialogRef.current?.close()}
              aria-label="ปิดหน้าต่างโปสเตอร์"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div style={{ padding: '1rem', textAlign: 'center', maxHeight: '82vh', overflow: 'auto' }}>
          {isPosterOpen && (
            <img
              src={activePoster === 'competition' ? './poster-official-2570.webp' : './poster-seminar.webp'}
              alt={
                activePoster === 'competition'
                  ? 'โปสเตอร์ประชาสัมพันธ์ EDU ZERO ERROR ภารกิจไร้พลาด EDU Open House 2027'
                  : 'โปสเตอร์เชิญเข้าร่วมสัมมนาวิชาการด้านหุ่นยนต์และระบบอัตโนมัติ'
              }
              decoding="async"
              style={{ maxWidth: '100%', maxHeight: '76vh', borderRadius: 16, objectFit: 'contain' }}
            />
          )}
        </div>
      </dialog>

      {/* =====================================================================
          ACT 3: STUDIO PHOTOGRAPHY & INTERACTIVE BENTO SHOWCASE
          ===================================================================== */}
      <section className="ceramic-bento-band" aria-labelledby="bento-showcase-heading">
        <div className="container">
          <div
            data-reveal=""
            style={{ textAlign: 'center', maxWidth: '46rem', marginInline: 'auto', marginBlockEnd: '2.75rem' }}
          >
            <span className="bento-eyebrow">DESIGNED FOR COMPETITORS</span>
            <h2
              id="bento-showcase-heading"
              style={{ fontSize: 'clamp(1.85rem, 1.3rem + 1.8vw, 2.9rem)', margin: '0 0 0.5rem' }}
            >
              ครบทุกมุมมองของสนามแข่งขัน
            </h2>
            <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '1.02rem' }}>
              กติกา ระบบคะแนน และเช็กลิสต์เตรียมตัวที่ออกแบบให้อ่านจบได้ในไม่กี่วินาที
            </p>
          </div>

          <div className="bento-grid">
            {/* ROW 1: STUDIO PHOTOGRAPHY BENTO (5 + 4 + 3 = 12 COLS) */}

            {/* 1. CHAMPIONSHIP TROPHY FULL-BLEED PHOTO BENTO (5 COLS) */}
            <div
              className="photo-bento-card col-span-5"
              data-reveal=""
              onClick={() => onNavigate('scoreboard')}
              style={{ cursor: 'pointer' }}
            >
              <img src="./bento-trophy.webp" alt="" className="photo-bento-bg" loading="lazy" decoding="async" />
              <div className="photo-bento-scrim" />

              <div className="photo-bento-content" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="chip mono"
                  style={{
                    background: 'rgba(255,255,255,0.88)',
                    color: 'var(--text-primary)',
                    borderColor: 'rgba(30,41,59,0.12)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  BEST OF 3 ROUNDS
                </span>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.9)',
                    border: '1px solid rgba(30,41,59,0.1)',
                    color: 'var(--brand-red)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                >
                  <ArrowUpRight size={17} aria-hidden="true" />
                </span>
              </div>

              <div className="photo-bento-content">
                <span className="bento-eyebrow" style={{ marginBlockEnd: '0.35rem' }}>
                  ระบบตัดสินสะสมคะแนน 3 รอบ
                </span>
                <h3 style={{ fontSize: '1.65rem', margin: '0 0 0.4rem' }}>
                  เลือกรอบที่ดีที่สุดชิงชนะเลิศ
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', maxWidth: '34ch' }}>
                  Beep +10 • หลบ +20 • เส้นชัย +30 + โบนัสเวลา • ชนล้ม -5 (หากเท่ากันตัดสินด้วยเวลา / รอบรอง / Sudden Death)
                </p>
              </div>
            </div>

            {/* 2. MISSION ARENA PHOTO BENTO (4 COLS) */}
            <div
              className="photo-bento-card col-span-4"
              data-reveal=""
              data-delay="1"
              onClick={() => onNavigate('rules')}
              style={{ cursor: 'pointer' }}
            >
              <img src="./bento-arena.webp" alt="" className="photo-bento-bg" loading="lazy" decoding="async" />
              <div className="photo-bento-scrim photo-bento-scrim-light" />

              <div className="photo-bento-content" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  className="chip mono"
                  style={{
                    background: 'rgba(255,255,255,0.9)',
                    color: 'var(--brand-red)',
                    borderColor: 'rgba(215,25,32,0.18)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  120 × 120 CM • 60 SEC
                </span>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.9)',
                    border: '1px solid rgba(30,41,59,0.1)',
                    color: 'var(--brand-red)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.06)',
                  }}
                >
                  <ArrowUpRight size={17} aria-hidden="true" />
                </span>
              </div>

              <div className="photo-bento-content">
                <span className="bento-eyebrow" style={{ marginBlockEnd: '0.35rem' }}>
                  สนามหลบสิ่งกีดขวาง 3–5 จุด
                </span>
                <h3 style={{ fontSize: '1.5rem', margin: '0 0 0.35rem' }}>
                  อัตโนมัติในเวลา 1 นาที
                </h3>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  ใช้บอร์ด Arduino UNO R3 หรือ micro:bit จากชุดที่ผู้จัดเตรียมให้เท่านั้น
                </p>
              </div>
            </div>

            {/* 3. ANIMATED SVG RADIAL VERIFICATION RING BENTO (3 COLS — Horizontal Activity Ring on Mobile!) */}
            <SpotlightCard
              interactive
              className="col-span-3 radial-ring-card"
              data-reveal=""
              data-delay="2"
              onClick={() => onNavigate('teams')}
              style={{ cursor: 'pointer' }}
            >
              <span className="bento-eyebrow radial-ring-eyebrow" style={{ margin: 0 }}>
                REGISTERED TEAMS
              </span>

              <div className="radial-ring-svg-wrap">
                <svg width="108" height="108" viewBox="0 0 112 112" aria-hidden="true">
                  <circle cx="56" cy="56" r="40" fill="none" stroke="#ececf1" strokeWidth="9" />
                  <circle
                    cx="56"
                    cy="56"
                    r="40"
                    fill="none"
                    stroke="#d71920"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringDashOffset}
                    transform="rotate(-90 56 56)"
                    style={{ transition: 'stroke-dashoffset 850ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                  />
                </svg>
                <div style={{ position: 'absolute', textAlign: 'center' }}>
                  <div className="mono" style={{ fontSize: '1.75rem', fontWeight: 700, lineHeight: 1 }}>
                    {animatedTeams}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>ทีม</div>
                </div>
              </div>

              <div className="radial-ring-meta">
                <span className="bento-eyebrow radial-ring-eyebrow-mobile" style={{ margin: '0 0 0.25rem' }}>
                  REGISTERED TEAMS
                </span>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                  ตรวจเอกสารผ่าน {animatedPct}%
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--brand-red)', fontWeight: 600, marginTop: 4 }}>
                  เช็กรายชื่อทีมทั้งหมด →
                </div>
              </div>
            </SpotlightCard>

            {/* ROW 2 LEFT (7 COLS): 4-STAGE MATCHDAY TIMELINE */}
            <SpotlightCard className="col-span-7" data-reveal="">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1.4rem' }}>
                <div>
                  <span className="bento-eyebrow">MATCHDAY TIMELINE</span>
                  <h3 style={{ fontSize: '1.4rem', margin: 0 }}>ลำดับขั้นตอนวันแข่งขัน (18 ม.ค. 2570)</h3>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onNavigate('rules')}
                >
                  สรุปกฎเข้าสนาม <ArrowRight size={15} aria-hidden="true" />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gap: '0.85rem',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
                }}
              >
                {[
                  { no: '01', title: 'รายงานตัว & ตรวจขนาด', desc: 'เช็คอินด้วยบัตรบาร์โค้ด รับชุดอุปกรณ์และตรวจกล่อง 25×25 ซม.' },
                  { no: '02', title: 'เขียน / อัปโหลดโค้ด', desc: 'พัฒนาโปรแกรมลงบอร์ด Arduino UNO R3 หรือ micro:bit ตามเวลาที่กำหนด' },
                  { no: '03', title: 'แข่งสะสมคะแนน 3 รอบ', desc: 'รอบละ 60 วินาที ร้อง Beep 1 ครั้งก่อนหลบสิ่งกีดขวางทุกจุด' },
                  { no: '04', title: 'จัดอันดับ & Sudden Death', desc: 'คัดคะแนนรอบดีที่สุด หากเสมอกันตัดสินด้วยเวลา / รอบรอง / Sudden Death' },
                ].map((step) => (
                  <div
                    key={step.no}
                    style={{ padding: '1.05rem', borderRadius: '20px', background: 'var(--bg-canvas)' }}
                  >
                    <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                      STEP {step.no}
                    </span>
                    <div style={{ fontWeight: 700, fontSize: '0.96rem', marginBlock: '0.25rem' }}>
                      {step.title}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.48 }}>
                      {step.desc}
                    </p>
                  </div>
                ))}
              </div>

              <div
                style={{
                  marginBlockStart: '1.15rem',
                  padding: '0.9rem 1.1rem',
                  borderRadius: '16px',
                  background: 'var(--brand-red-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.65rem',
                  fontSize: '0.84rem',
                  color: '#8f1318',
                }}
              >
                <ShieldAlert size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                <span>
                  <strong>กฎเหล็ก:</strong> ห้ามใช้รีโมต/ไร้สาย ห้ามนำบอร์ดหรือเซนเซอร์ส่วนตัวติดเพิ่ม และห้ามอัปโหลดโค้ดใหม่ระหว่างรอบการแข่งขัน
                </span>
              </div>
            </SpotlightCard>

            {/* ROW 2 RIGHT (5 COLS): INTERACTIVE PRE-FLIGHT DOCUMENT CHECKLIST */}
            <SpotlightCard
              className="col-span-5"
              data-reveal=""
              data-delay="1"
              style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.1rem' }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.4rem' }}>
                  <span className="bento-eyebrow" style={{ margin: 0 }}>PRE-FLIGHT CHECKLIST</span>
                  <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: docsReadyCount === 3 ? 'var(--status-ok)' : 'var(--text-muted)' }}>
                    {docsReadyCount}/3 พร้อมแล้ว
                  </span>
                </div>
                <h3 style={{ fontSize: '1.35rem', marginBlockEnd: '0.9rem' }}>
                  เช็กเอกสารให้ครบก่อนสมัคร
                </h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                  {[
                    'สำเนาบัตรนักเรียน / บัตรนักศึกษาของสมาชิก (อายุ 16–20 ปี)',
                    'หนังสือรับรองสถานศึกษา / ใบ ปพ.7 (ถ้ามี)',
                    'คอมพิวเตอร์สำหรับเขียนโค้ด (รองรับ Arduino UNO R3 หรือ micro:bit)',
                  ].map((label, idx) => {
                    const checked = checkedDocs[idx];
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleDoc(idx)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.7rem',
                          width: '100%',
                          textAlign: 'start',
                          padding: '0.75rem 0.9rem',
                          borderRadius: '16px',
                          border: checked
                            ? '1px solid rgba(18, 128, 62, 0.28)'
                            : '1px solid var(--hairline)',
                          background: checked ? 'var(--status-ok-bg)' : 'var(--bg-canvas)',
                          color: checked ? 'var(--status-ok)' : 'var(--text-primary)',
                          font: 'inherit',
                          fontSize: '0.86rem',
                          fontWeight: checked ? 600 : 500,
                          cursor: 'pointer',
                          transition: 'all 180ms ease',
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 999,
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: checked ? 'var(--status-ok)' : '#ffffff',
                            border: checked ? 'none' : '1.5px solid var(--hairline-strong)',
                            color: '#ffffff',
                            flexShrink: 0,
                          }}
                        >
                          {checked && <Check size={13} />}
                        </span>
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => onNavigate('register')}
                >
                  {docsReadyCount === 3 ? 'เอกสารครบแล้ว — สมัครเลย' : 'ไปหน้าสมัครแข่งขัน'}
                </button>
                <a
                  href={GOOGLE_DOC_PDF_EXPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  <Download size={15} aria-hidden="true" />
                  กติกา PDF
                </a>
              </div>
            </SpotlightCard>
          </div>

          {/* QUIET-LUXURY RECOGNITION & VENUE RIBBON */}
          <div
            className="bento-grid"
            style={{ marginBlockStart: '1.25rem' }}
            data-reveal=""
          >
            <SpotlightCard
              className="col-span-6"
              style={{
                padding: '1.45rem 1.65rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.9rem' }}>
                <span
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 14,
                    background: 'var(--brand-red-soft)',
                    color: 'var(--brand-red)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Award size={20} aria-hidden="true" />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', fontFamily: 'var(--font-display)' }}>
                    เกียรติบัตรและรางวัลการแข่งขันอย่างเป็นทางการ
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    มอบสำหรับผู้เข้าร่วมและทีมชนะเลิศ โดยคณะครุศาสตร์ มหาวิทยาลัยนครพนม
                  </div>
                </div>
              </div>
            </SpotlightCard>

            <SpotlightCard
              className="col-span-6"
              style={{
                padding: '1.45rem 1.65rem',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.9rem' }}>
                <span
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 14,
                    background: 'var(--bg-canvas)',
                    color: 'var(--text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <MapPin size={20} aria-hidden="true" />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', fontFamily: 'var(--font-display)' }}>
                    {config.venueText}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    งาน Open House • วันจันทร์ที่ 18 มกราคม พ.ศ. 2570
                  </div>
                </div>
              </div>

              <a
                href="https://www.google.com/maps/search/?api=1&query=คณะครุศาสตร์+มหาวิทยาลัยนครพนม"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <Navigation size={14} aria-hidden="true" />
                แผนที่นำทาง
              </a>
            </SpotlightCard>
          </div>

          {/* OFFICIAL LINE INQUIRY QR CODE CARD */}
          <div
            className="bento-grid"
            style={{ marginBlockStart: '1.25rem' }}
          >
            <LineContactCard className="col-span-12" id="contact-line" />
          </div>

          {/* ACT 4: FLAGSHIP CLOSING CTA BANNER */}
          <div className="closing-cta-banner" data-reveal="">
            <img src="./bento-trophy.webp" alt="" className="closing-cta-bg" loading="lazy" decoding="async" />
            <div className="closing-cta-scrim" />
            <div style={{ position: 'relative', zIndex: 2, maxWidth: '38rem' }}>
              <span className="bento-eyebrow">
                OPEN HOUSE 2570 • COMPUTER EDUCATION NPU
              </span>
              <h2 style={{ fontSize: 'clamp(1.65rem, 1.2rem + 1.5vw, 2.45rem)', marginBlockEnd: '0.65rem' }}>
                พร้อมส่งทีมหุ่นยนต์ลงสนาม
                <br />
                18 มกราคม 2570 แล้วหรือยัง?
              </h2>
              <p style={{ color: 'var(--text-secondary)', marginBlockEnd: '1.5rem', fontSize: '0.96rem' }}>
                สมัครออนไลน์ผ่านหน้าเว็บไซต์ได้ทันที ข้อมูลและเอกสารจะเชื่อมต่อเข้าสู่ระบบ Google Form
                และ Google Sheets ของสาขาวิชาคอมพิวเตอร์ศึกษาโดยอัตโนมัติ
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.7rem' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onNavigate('register')}
                >
                  เริ่มกรอกใบสมัครตอนนี้ <ArrowRight size={17} aria-hidden="true" />
                </button>
                <a
                  href={GOOGLE_DOC_PDF_EXPORT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary"
                >
                  <Download size={16} aria-hidden="true" />
                  ดาวน์โหลดระเบียบการ (PDF)
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
