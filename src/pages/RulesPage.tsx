import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  ALLOWED_ITEMS,
  DISQUALIFICATION_RULES,
  FULL_RULE_SECTIONS,
  GOOGLE_DOC_PDF_EXPORT_URL,
  GOOGLE_DOC_URL,
} from '../data/rulesData';
import { SlidingSegmentedControl } from '../components/SlidingSegmentedControl';
import { SpotlightCard } from '../components/SpotlightCard';
import { EditorialPageHeader } from '../components/EditorialPageHeader';
import { PageId } from '../types';

interface RulesPageProps {
  onNavigate: (page: PageId) => void;
}

type RulesTab = 'cheatsheet' | 'format' | 'full';

export const RulesPage: React.FC<RulesPageProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<RulesTab>('cheatsheet');
  const [query, setQuery] = useState('');

  const normalizedQuery = query.trim().toLowerCase();

  const highlightText = (text: string) => {
    if (!normalizedQuery) return text;
    const escaped = normalizedQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, idx) =>
      part.toLowerCase() === normalizedQuery ? (
        <mark key={idx} className="rule-search-mark">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };
  const filteredSections = FULL_RULE_SECTIONS.map((sec) => {
    if (!normalizedQuery) return sec;
    const matchTitle =
      sec.title.toLowerCase().includes(normalizedQuery) ||
      sec.summary.toLowerCase().includes(normalizedQuery);
    const matchedClauses = sec.clauses.filter(
      (c) =>
        c.code.toLowerCase().includes(normalizedQuery) ||
        c.text.toLowerCase().includes(normalizedQuery)
    );
    if (matchTitle) return sec;
    return { ...sec, clauses: matchedClauses };
  }).filter((sec) => sec.clauses.length > 0);

  return (
    <div>
      <EditorialPageHeader
        indexCode="01"
        eyebrow="OFFICIAL RULEBOOK"
        title="กติกาและมาตรฐานการแข่งขัน"
        subtitle="สรุปข้อปฏิบัติสำคัญก่อนลงสนาม อ่านเข้าใจใน 1 นาที พร้อมเอกสารระเบียบการฉบับเต็ม"
        bannerImageSrc="./bento-arena.webp"
        actions={
          <>
            <a
              href={GOOGLE_DOC_PDF_EXPORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-glass-dark btn-sm"
            >
              <Download size={15} aria-hidden="true" />
              ดาวน์โหลด PDF
            </a>
            <a
              href={GOOGLE_DOC_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-glass-dark btn-sm"
            >
              <ExternalLink size={15} aria-hidden="true" />
              ต้นฉบับ
            </a>
          </>
        }
      />

      <div style={{ marginBlockEnd: '1.75rem' }}>
        <SlidingSegmentedControl
          ariaLabel="หมวดหมู่กติกา"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { id: 'cheatsheet', label: 'กฎเข้าสนาม' },
            { id: 'format', label: 'เกณฑ์คะแนน & สเปก' },
            { id: 'full', label: 'กติกาเต็ม (ข้อ 1–15)' },
          ]}
        />
      </div>

      {/* TAB 1: LIGHT vs SPACE BLACK BENTO */}
      <div hidden={activeTab !== 'cheatsheet'}>
        <div className="bento-grid">
          <SpotlightCard className="col-span-6">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBlockEnd: '1.25rem' }}>
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  background: 'var(--status-ok-bg)',
                  color: 'var(--status-ok)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 style={{ fontSize: '1.22rem', margin: 0 }}>สิ่งที่อนุญาตและต้องเตรียม</h2>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  เช็กลิสต์ก่อนเดินทางเข้าสนามแข่ง
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {ALLOWED_ITEMS.map((item) => (
                <div
                  key={item.title}
                  style={{ padding: '1rem 1.15rem', borderRadius: '18px', background: 'var(--bg-canvas)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.94rem' }}>
                      <CheckCircle2 size={16} style={{ color: 'var(--status-ok)', flexShrink: 0 }} aria-hidden="true" />
                      {item.title}
                    </span>
                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                      {item.clause}
                    </span>
                  </div>
                  <p style={{ margin: '0.32rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)', paddingInlineStart: '1.45rem' }}>
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </SpotlightCard>

          <SpotlightCard dark className="col-span-6">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBlockEnd: '1.25rem' }}>
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  background: 'rgba(215, 25, 32, 0.12)',
                  color: 'var(--brand-red)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <AlertTriangle size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 style={{ fontSize: '1.22rem', margin: 0 }}>ข้อห้ามเด็ดขาด (ตัดสิทธิ์ทันที)</h2>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  ระวังเป็นพิเศษเพื่อไม่ให้เสียสิทธิ์ในวันแข่ง
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
              {DISQUALIFICATION_RULES.map((item) => (
                <div
                  key={item.title}
                  style={{
                    padding: '1rem 1.15rem',
                    borderRadius: '18px',
                    background: '#ffffff',
                    border: '1px solid rgba(215, 25, 32, 0.14)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.94rem', color: 'var(--brand-red)' }}>
                      {item.title}
                    </span>
                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                      {item.clause}
                    </span>
                  </div>
                  <p style={{ margin: '0.32rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </SpotlightCard>
        </div>
      </div>

      {/* TAB 2: FORMAT & SCORING */}
      <div hidden={activeTab !== 'format'}>
        <div className="bento-grid">
          <SpotlightCard className="col-span-12">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBlockEnd: '1.25rem' }}>
              <div>
                <span className="bento-eyebrow">ข้อ 12 • เกณฑ์การคิดคะแนน</span>
                <h2 style={{ fontSize: '1.35rem', margin: 0 }}>หุ่นยนต์อัตโนมัติหลบสิ่งกีดขวางด้วยเซนเซอร์ (รอบละ 60 วินาที)</h2>
              </div>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span className="status-pill status-verified">Beep 1 ครั้ง = +10</span>
                <span className="status-pill status-verified">หลบผ่าน = +20</span>
                <span className="status-pill status-pending">Finish = +30 + โบนัสเวลา</span>
                <span className="chip chip-red">ชนล้ม = -5</span>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '0.9rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13.5rem, 1fr))' }}>
              {[
                {
                  badge: '+10 แต้ม / จุด',
                  title: 'ตรวจจับและร้อง Beep 1 ครั้ง',
                  desc: 'ร้อง 1 ครั้งชัดเจนภายในระยะ 1.5 ม. ก่อนหลบ (ไม่ร้อง/ร้องเกิน 1 ครั้ง = 0 แต้มจุดนั้น)',
                  accent: '#0f7b3e',
                  bg: '#eafaf1',
                },
                {
                  badge: '+20 แต้ม / จุด',
                  title: 'หลบสิ่งกีดขวางสำเร็จ',
                  desc: 'หลบสิ่งกีดขวาง (3–5 จุด) โดยไม่ชนล้มหรือเคลื่อนออกจากตำแหน่งเดิม (ชนแต่ไม่ล้ม = 0 แต้มจุดนั้น)',
                  accent: '#2563eb',
                  bg: '#eff6ff',
                },
                {
                  badge: '+30 + เวลาที่เหลือ',
                  title: 'เข้าเส้นชัย (Finish)',
                  desc: 'เข้าถึงจุด Finish ได้ +30 แต้ม พร้อมโบนัสเวลา (วินาทีที่เหลือ × 1 คะแนน)',
                  accent: '#b45309',
                  bg: '#fffbeb',
                },
                {
                  badge: '-5 แต้ม / จุด',
                  title: 'ชนสิ่งกีดขวางจนล้ม',
                  desc: 'ไม่ได้คะแนนหลบหลีกในจุดนั้น และถูกหักเพิ่มจุดละ 5 คะแนน',
                  accent: '#d71920',
                  bg: '#fff1f2',
                },
              ].map((card) => (
                <div
                  key={card.title}
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--hairline)',
                    borderRadius: '20px',
                    padding: '1.15rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.45rem',
                  }}
                >
                  <span
                    className="mono"
                    style={{
                      alignSelf: 'flex-start',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      padding: '0.24rem 0.65rem',
                      borderRadius: '999px',
                      background: card.bg,
                      color: card.accent,
                    }}
                  >
                    {card.badge}
                  </span>
                  <div style={{ fontWeight: 700, fontSize: '0.98rem', color: 'var(--text-primary)' }}>
                    {card.title}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {card.desc}
                  </p>
                </div>
              ))}
            </div>

            <div
              style={{
                marginBlockStart: '1.25rem',
                padding: '1.1rem 1.25rem',
                borderRadius: '20px',
                background: 'var(--bg-canvas)',
                display: 'grid',
                gap: '0.75rem',
                gridTemplateColumns: 'repeat(auto-fit, minmax(12rem, 1fr))',
              }}
            >
              <div>
                <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                  ARENA SPEC
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>สนาม 120 × 120 ซม.</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>เส้นดำ 2.5 ซม. • สิ่งกีดขวาง 3–5 จุด (≤10×10 ซม.)</div>
              </div>
              <div>
                <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                  ROBOT SPEC
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>ขนาดไม่เกิน 25 × 25 ซม.</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>สูงไม่จำกัด • บอร์ด Arduino UNO R3 / micro:bit</div>
              </div>
              <div>
                <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                  POWER & CONTROL
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>อัตโนมัติ 100% (≤ 9V)</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>ใช้ชุดหุ่นยนต์ที่ผู้จัดเตรียมให้ ห้ามรีโมต/ไร้สาย</div>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard dark className="col-span-12">
            <span className="bento-eyebrow">ข้อ 14 • BEST OF 3 ROUNDS &amp; PRIZES</span>
            <h2 style={{ fontSize: '1.35rem', marginBlockEnd: '1.25rem' }}>การแข่งขันสะสมคะแนน 3 รอบ &amp; เกณฑ์รางวัล</h2>
            <div style={{ display: 'grid', gap: '0.9rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13.5rem, 1fr))' }}>
              {[
                { step: '01', title: 'แข่งสะสมคะแนน 3 รอบ', desc: 'แต่ละทีมลงแข่งทั้งหมด 3 รอบ รอบละ 60 วินาที แล้วเลือกรอบที่ดีที่สุดมาจัดอันดับ' },
                { step: '02', title: 'เกณฑ์ตัดสินกรณีเท่ากัน', desc: '1) เวลาน้อยสุดในรอบนั้น → 2) คะแนนรอบรองลงมา → 3) แข่งรอบพิเศษ (Sudden Death)' },
                { step: '03', title: 'ขอ Retry ได้ตลอดเวลา', desc: 'หากหุ่นยนต์หยุด/ติดขัดเกิน 5 วินาที ขอเริ่มใหม่ที่ Start ได้โดยเวลาไม่หยุดเดิน' },
                { step: '04', title: 'เงินรางวัล 4 อันดับ', desc: 'ชนะเลิศ 1,500 • รองฯ 1 1,000 • รองฯ 2 700 • ชมเชย 500 บาท' },
              ].map((s) => (
                <div
                  key={s.step}
                  style={{
                    padding: '1.15rem',
                    borderRadius: '20px',
                    background: 'var(--lg-glass-clear)',
                    border: '1px solid var(--lg-border)',
                    boxShadow: 'var(--lg-rim-top), 0 4px 16px rgba(15,23,42,0.04)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                    {s.step}
                  </div>
                  <div style={{ fontWeight: 700, marginBlock: '0.3rem', color: 'var(--text-primary)' }}>{s.title}</div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </SpotlightCard>
        </div>
      </div>

      {/* TAB 3: FULL RULES */}
      <div hidden={activeTab !== 'full'}>
        <search style={{ marginBlockEnd: '1.25rem' }}>
          <div style={{ position: 'relative', maxWidth: '34rem' }}>
            <Search
              size={18}
              aria-hidden="true"
              style={{
                position: 'absolute',
                insetInlineStart: '1rem',
                insetBlockStart: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="search"
              aria-label="ค้นหากติกาฉบับเต็ม"
              className="text-input"
              style={{
                paddingInlineStart: '2.75rem',
                background: 'var(--lg-glass-surface)',
                borderColor: 'var(--lg-border)',
                borderRadius: '999px',
                boxShadow: 'var(--lg-rim-top), 0 6px 20px rgba(15,23,42,0.05)',
              }}
              placeholder="ค้นหาคำสำคัญ เช่น Beep, Arduino, 25, Retry, คะแนน..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </search>

        {filteredSections.map((sec, idx) => (
          <details key={sec.id} className="rule-accordion" open={Boolean(normalizedQuery) || idx === 0}>
            <summary>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flexWrap: 'wrap' }}>
                <span className="chip chip-red mono">หมวด {sec.number}</span>
                <span>{sec.title}</span>
              </div>
              <ChevronDown size={18} aria-hidden="true" style={{ flexShrink: 0, color: 'var(--text-muted)' }} />
            </summary>
            <div className="rule-accordion-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {sec.clauses.map((c) => (
                  <div
                    key={c.code}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(4.8rem, auto) 1fr',
                      gap: '0.85rem',
                      paddingBlock: '0.65rem',
                      borderBlockStart: '1px solid var(--hairline)',
                      fontSize: '0.92rem',
                    }}
                  >
                    <span className="mono" style={{ fontWeight: 700, color: 'var(--brand-red)' }}>
                      {highlightText(c.code)}
                    </span>
                    <span style={{ color: 'var(--text-secondary)' }}>{highlightText(c.text)}</span>
                  </div>
                ))}
              </div>
            </div>
          </details>
        ))}

        <SpotlightCard
          style={{
            marginBlockStart: '1.5rem',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem' }}>พร้อมลงสนามแข่งขันแล้วใช่ไหม?</h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              ส่งใบสมัครและแนบเอกสารผ่านหน้าเว็บไซต์ได้ทันที
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('register')}>
            ไปหน้าสมัครแข่งขัน <ArrowRight size={17} aria-hidden="true" />
          </button>
        </SpotlightCard>
      </div>
    </div>
  );
};
