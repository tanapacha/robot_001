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
        bannerImageSrc="./bento-arena.jpg"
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
            { id: 'format', label: 'ระบบการแข่ง' },
            { id: 'full', label: 'กติกาเต็ม (1.1–2.4)' },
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

      {/* TAB 2: FORMAT */}
      <div hidden={activeTab !== 'format'}>
        <div className="bento-grid">
          <SpotlightCard className="col-span-12">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginBlockEnd: '1.25rem' }}>
              <div>
                <span className="bento-eyebrow">ข้อ 2.1 • ระบบลีกสู่ทัวร์นาเมนต์</span>
                <h2 style={{ fontSize: '1.35rem', margin: 0 }}>รอบแบ่งกลุ่ม League → สายแพ้คัดออก Knockout</h2>
              </div>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <span className="status-pill status-verified">ชนะ = 3 แต้ม</span>
                <span className="status-pill status-pending">เสมอ = 1 แต้ม</span>
                <span className="chip">แพ้ = 0 แต้ม</span>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))' }}>
              {[
                {
                  g: 'GROUP 1',
                  label: 'กลุ่มที่ 1',
                  accent: '#d71920',
                  soft: '#fff1f2',
                  border: 'rgba(215, 25, 32, 0.18)',
                  matches: [
                    { a: 'A', b: 'B', win: 'A' },
                    { a: 'B', b: 'C', win: 'B' },
                    { a: 'C', b: 'A', win: 'A' },
                  ],
                  winner: 'ทีม A',
                },
                {
                  g: 'GROUP 2',
                  label: 'กลุ่มที่ 2',
                  accent: '#2563eb',
                  soft: '#eff6ff',
                  border: 'rgba(37, 99, 235, 0.18)',
                  matches: [
                    { a: 'E', b: 'F', win: 'F' },
                    { a: 'F', b: 'G', win: 'F' },
                    { a: 'H', b: 'E', win: 'H' },
                  ],
                  winner: 'ทีม F',
                },
                {
                  g: 'GROUP 3',
                  label: 'กลุ่มที่ 3',
                  accent: '#0f7b3e',
                  soft: '#eafaf1',
                  border: 'rgba(15, 123, 62, 0.18)',
                  matches: [
                    { a: 'I', b: 'J', win: 'J' },
                    { a: 'J', b: 'K', win: 'K' },
                    { a: 'K', b: 'I', win: 'K' },
                  ],
                  winner: 'ทีม K',
                },
                {
                  g: 'GROUP 4',
                  label: 'กลุ่มที่ 4',
                  accent: '#b45309',
                  soft: '#fffbeb',
                  border: 'rgba(217, 119, 6, 0.2)',
                  matches: [
                    { a: 'L', b: 'M', win: 'L' },
                    { a: 'M', b: 'N', win: 'M' },
                    { a: 'N', b: 'L', win: 'M' },
                  ],
                  winner: 'ทีม M',
                },
              ].map((grp) => (
                <div
                  key={grp.g}
                  style={{
                    background: '#ffffff',
                    border: `1px solid ${grp.border}`,
                    borderRadius: '24px',
                    padding: '1.15rem',
                    boxShadow: '0 8px 24px -6px rgba(15, 23, 42, 0.05)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      insetBlockStart: 0,
                      insetInline: 0,
                      height: '4px',
                      background: grp.accent,
                      opacity: 0.85,
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.15rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                      {grp.label}
                    </span>
                    <span
                      className="mono"
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        background: grp.soft,
                        color: grp.accent,
                      }}
                    >
                      {grp.g}
                    </span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
                    {grp.matches.map((m, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr auto 1fr',
                          alignItems: 'center',
                          gap: '0.4rem',
                          background: 'var(--bg-canvas)',
                          borderRadius: '13px',
                          padding: '0.35rem 0.45rem',
                          fontSize: '0.82rem',
                        }}
                      >
                        <span
                          className="mono"
                          style={{
                            textAlign: 'center',
                            fontWeight: m.win === m.a ? 700 : 500,
                            color: m.win === m.a ? grp.accent : 'var(--text-muted)',
                            background: m.win === m.a ? '#ffffff' : 'transparent',
                            boxShadow: m.win === m.a ? '0 2px 6px rgba(15, 23, 42, 0.06)' : 'none',
                            borderRadius: '9px',
                            paddingBlock: '0.2rem',
                          }}
                        >
                          {m.win === m.a ? `✓ ${m.a}` : m.a}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>VS</span>
                        <span
                          className="mono"
                          style={{
                            textAlign: 'center',
                            fontWeight: m.win === m.b ? 700 : 500,
                            color: m.win === m.b ? grp.accent : 'var(--text-muted)',
                            background: m.win === m.b ? '#ffffff' : 'transparent',
                            boxShadow: m.win === m.b ? '0 2px 6px rgba(15, 23, 42, 0.06)' : 'none',
                            borderRadius: '9px',
                            paddingBlock: '0.2rem',
                          }}
                        >
                          {m.win === m.b ? `✓ ${m.b}` : m.b}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      marginBlockStart: 'auto',
                      padding: '0.55rem 0.85rem',
                      borderRadius: '14px',
                      background: grp.soft,
                      color: grp.accent,
                      fontWeight: 700,
                      fontSize: '0.83rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span>แชมป์กลุ่ม</span>
                    <span className="mono">{grp.winner} →</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Mini Knockout Bracket Flow */}
            <div
              style={{
                marginBlockStart: '1.35rem',
                padding: '1.25rem 1.35rem',
                borderRadius: '24px',
                background: 'linear-gradient(120deg, #fff8f8 0%, #ffffff 50%, #f8fafc 100%)',
                border: '1px solid rgba(215, 25, 32, 0.15)',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(15rem, 1fr))',
                gap: '1rem',
                alignItems: 'center',
              }}
            >
              <div>
                <span className="chip chip-red mono" style={{ marginBlockEnd: '0.45rem' }}>
                  STAGE 2 • KNOCKOUT
                </span>
                <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                  สายแพ้คัดออกสู่รอบชิงชนะเลิศ
                </div>
                <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  นำแชมป์และรองแชมป์แต่ละกลุ่มมาประกบคู่แบบแพ้คัดออก
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem', justifyContent: 'flex-end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <span className="chip mono" style={{ background: '#ffffff', borderColor: 'rgba(215,25,32,0.16)' }}>
                    SF1: แชมป์กลุ่ม 1 vs กลุ่ม 2
                  </span>
                  <span className="chip mono" style={{ background: '#ffffff', borderColor: 'rgba(37,99,235,0.16)' }}>
                    SF2: แชมป์กลุ่ม 3 vs กลุ่ม 4
                  </span>
                </div>
                <ArrowRight size={18} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
                <div
                  style={{
                    padding: '0.7rem 1.1rem',
                    borderRadius: '16px',
                    background: 'linear-gradient(135deg, #d71920 0%, #b9141a 100%)',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    boxShadow: '0 8px 20px rgba(215, 25, 32, 0.25)',
                  }}
                >
                  🏆 GRAND FINAL
                </div>
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard dark className="col-span-12">
            <span className="bento-eyebrow">ข้อ 2.4 • RECORD GAME 2 ROUNDS</span>
            <h2 style={{ fontSize: '1.35rem', marginBlockEnd: '1.25rem' }}>ลำดับการบันทึกสถิติภารกิจ 2 รอบ</h2>
            <div style={{ display: 'grid', gap: '0.9rem', gridTemplateColumns: 'repeat(auto-fit, minmax(13.5rem, 1fr))' }}>
              {[
                { step: '01', title: 'ประกอบและซ้อม 3 ชม.', desc: 'ฝึกซ้อมเฉพาะสนามที่จัดให้ หมดเวลาต้องหยุดหุ่นยนต์ทันที' },
                { step: '02', title: 'แข่งขันรอบที่ 1', desc: 'เข้าจุดรอคิว แข่งและรอจนครบทุกทีมก่อนกลับที่นั่ง' },
                { step: '03', title: 'ช่วงเวลาแก้ไขปรับจูน', desc: 'ดัดแปลงหุ่นยนต์และโปรแกรมเพิ่มเติมตามเวลาที่ประกาศ' },
                { step: '04', title: 'แข่งขันรอบที่ 2 & รับรองผล', desc: 'แข่งรอบตัดสินและลงนามรับรองคะแนนกับกรรมการทันที' },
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
              placeholder="ค้นหาคำสำคัญ เช่น โทรศัพท์, แบตเตอรี่, พักกลางวัน, อุทธรณ์..."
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
