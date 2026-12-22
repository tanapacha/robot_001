import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  Flag,
  GitBranch,
  Maximize2,
  Medal,
  Minimize2,
  RefreshCw,
  Search,
  Timer,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import {
  KnockoutSlot,
  LeagueMatch,
  MissionRecordScore,
  RegisteredTeam,
} from '../types';
import { SlidingSegmentedControl } from '../components/SlidingSegmentedControl';
import { EditorialPageHeader } from '../components/EditorialPageHeader';
import { submitMatchAppeal } from '../services/competitionService';

interface ScoreboardPageProps {
  teams: RegisteredTeam[];
  recordScores: MissionRecordScore[];
  leagueMatches: LeagueMatch[];
  knockoutSlots: KnockoutSlot[];
  isLoading: boolean;
  onRefresh: () => void;
}

type ScoreTab = 'record' | 'league' | 'knockout';

function formatSec(sec: number | null): string {
  if (sec === null || Number.isNaN(sec)) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')} น.`;
}

export const ScoreboardPage: React.FC<ScoreboardPageProps> = ({
  teams,
  recordScores,
  leagueMatches,
  knockoutSlots,
  isLoading,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<ScoreTab>('record');
  const [projectorMode, setProjectorMode] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const appealDialogRef = useRef<HTMLDialogElement>(null);
  const [appealForm, setAppealForm] = useState({
    teamCode: '',
    teamName: '',
    contactPhone: '',
    matchRef: '',
    detail: '',
    _hp: '',
  });
  const [appealSuccessId, setAppealSuccessId] = useState('');
  const [appealError, setAppealError] = useState('');
  const [isSubmittingAppeal, setIsSubmittingAppeal] = useState(false);

  // Auto-refresh scoreboard every 10 seconds when Live Auto-Sync or Projector Mode is active
  useEffect(() => {
    if (!autoSync && !projectorMode) return;
    const id = window.setInterval(() => {
      onRefresh();
    }, 10000);
    return () => window.clearInterval(id);
  }, [autoSync, projectorMode, onRefresh]);

  // Allow Esc key to exit Projector Mode cleanly
  useEffect(() => {
    if (!projectorMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProjectorMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [projectorMode]);

  const rankedRecords = useMemo(() => {
    return [...recordScores].sort((a, b) => {
      if (a.disqualified && !b.disqualified) return 1;
      if (!a.disqualified && b.disqualified) return -1;
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      const ta = a.bestTimeSec ?? 999999;
      const tb = b.bestTimeSec ?? 999999;
      return ta - tb;
    });
  }, [recordScores]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rankedRecords;
    return rankedRecords.filter(
      (r) =>
        r.teamName.toLowerCase().includes(q) ||
        r.teamCode.toLowerCase().includes(q) ||
        r.school.toLowerCase().includes(q) ||
        r.robotName.toLowerCase().includes(q)
    );
  }, [rankedRecords, searchQuery]);

  const maxScore = useMemo(() => {
    const highest = Math.max(0, ...rankedRecords.map((r) => r.bestScore));
    return highest > 0 ? highest : 300;
  }, [rankedRecords]);

  const groupStandings = useMemo(() => {
    const groups: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
    const result: Record<
      string,
      {
        teamId: string;
        teamCode: string;
        teamName: string;
        school: string;
        played: number;
        won: number;
        drawn: number;
        lost: number;
        points: number;
        scoreDiff: number;
      }[]
    > = {};

    const teamMap = new Map(teams.map((t) => [t.id, t]));

    groups.forEach((g) => {
      const groupTeams = teams.filter((t) => t.group === g);
      const statsMap = new Map(
        groupTeams.map((t) => [
          t.id,
          {
            teamId: t.id,
            teamCode: t.teamCode,
            teamName: t.teamName,
            school: t.school,
            played: 0,
            won: 0,
            drawn: 0,
            lost: 0,
            points: 0,
            scoreDiff: 0,
          },
        ])
      );

      leagueMatches
        .filter((m) => m.group === g && m.status === 'completed')
        .forEach((m) => {
          [m.teamAId, m.teamBId].forEach((tid) => {
            if (!statsMap.has(tid)) {
              const info = teamMap.get(tid);
              statsMap.set(tid, {
                teamId: tid,
                teamCode: info?.teamCode || tid,
                teamName: info?.teamName || tid,
                school: info?.school || '',
                played: 0,
                won: 0,
                drawn: 0,
                lost: 0,
                points: 0,
                scoreDiff: 0,
              });
            }
          });

          const sa = statsMap.get(m.teamAId)!;
          const sb = statsMap.get(m.teamBId)!;
          sa.played += 1;
          sb.played += 1;
          const diff = (m.scoreA ?? 0) - (m.scoreB ?? 0);
          sa.scoreDiff += diff;
          sb.scoreDiff -= diff;

          if (m.winnerId === 'DRAW' || (m.scoreA !== null && m.scoreA === m.scoreB)) {
            sa.drawn += 1;
            sb.drawn += 1;
            sa.points += 1;
            sb.points += 1;
          } else if (m.winnerId === m.teamAId || diff > 0) {
            sa.won += 1;
            sb.lost += 1;
            sa.points += 3;
          } else {
            sb.won += 1;
            sa.lost += 1;
            sb.points += 3;
          }
        });

      const list = Array.from(statsMap.values()).sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return b.scoreDiff - a.scoreDiff;
      });
      if (list.length > 0) result[g] = list;
    });

    return result;
  }, [teams, leagueMatches]);

  const teamNameById = (id: string) => {
    const found = teams.find((t) => t.id === id || t.teamCode === id);
    return found ? found.teamName : id;
  };

  const openAppealModal = () => {
    setAppealSuccessId('');
    setAppealError('');
    appealDialogRef.current?.showModal();
  };

  const handleAppealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealForm.teamName.trim() || !appealForm.detail.trim()) return;
    setAppealError('');
    setIsSubmittingAppeal(true);
    const res = await submitMatchAppeal(appealForm);
    setIsSubmittingAppeal(false);
    if (res.ok) {
      setAppealSuccessId(res.appealId);
      setAppealForm({ teamCode: '', teamName: '', contactPhone: '', matchRef: '', detail: '', _hp: '' });
    } else {
      setAppealError(res.error || 'ไม่สามารถส่งคำร้องได้ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const topThree = rankedRecords.filter((r) => r.bestScore > 0 && !r.disqualified).slice(0, 3);
  const podiumOrder = topThree.map((item, i) => ({ item, rank: i + 1 }));

  const semiSlots = knockoutSlots.filter((k) => k.stage === 'semi');
  const finalSlots = knockoutSlots.filter((k) => k.stage === 'final');
  const thirdSlots = knockoutSlots.filter((k) => k.stage === 'third');

  const topSemiWinner = Boolean(semiSlots[0]?.winnerSide);
  const bottomSemiWinner = Boolean(semiSlots[1]?.winnerSide);

  const actionButtons = (
    <>
      <button
        type="button"
        className={`btn btn-sm ${autoSync || projectorMode ? 'btn-dark' : 'btn-secondary'}`}
        onClick={() => setAutoSync((v) => !v)}
        title="ดึงคะแนนล่าสุดอัตโนมัติทุก 10 วินาที"
      >
        <span
          className="pulse-dot"
          aria-hidden="true"
          style={{
            opacity: autoSync || projectorMode ? 1 : 0.35,
            background: autoSync || projectorMode ? '#16a34a' : '#94a3b8',
          }}
        />
        {autoSync || projectorMode ? 'LIVE (10 วิ)' : 'ซิงก์สด: ปิด'}
      </button>
      <button
        type="button"
        className="btn btn-sm btn-secondary"
        onClick={onRefresh}
        disabled={isLoading}
      >
        <RefreshCw size={15} aria-hidden="true" />
        {isLoading ? 'กำลังอัปเดต...' : 'อัปเดตผล'}
      </button>
      <button
        type="button"
        className={`btn btn-sm ${projectorMode ? 'btn-primary' : 'btn-dark'}`}
        onClick={() => setProjectorMode((p) => !p)}
      >
        {projectorMode ? (
          <>
            <Minimize2 size={15} aria-hidden="true" /> ออกจากจอโปรเจกเตอร์
          </>
        ) : (
          <>
            <Maximize2 size={15} aria-hidden="true" /> โหมดขึ้นจอโปรเจกเตอร์
          </>
        )}
      </button>
      {!projectorMode && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={openAppealModal}>
          <Flag size={15} aria-hidden="true" />
          ยื่นอุทธรณ์ผล
        </button>
      )}
    </>
  );

  const content = (
    <div style={{ maxWidth: projectorMode ? '84rem' : undefined, marginInline: 'auto' }}>
      {projectorMode ? (
        <div className="page-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBlockEnd: '0.65rem' }}>
              <img src="./logos/edu-npu-logo.png" alt="" style={{ height: 34, width: 'auto' }} />
              <img src="./logos/ce-npu-logo.png" alt="" style={{ height: 34, width: 'auto' }} />
              <span className="bento-eyebrow" style={{ margin: 0, color: 'var(--brand-red)' }}>
                LIVE BROADCAST • CE-NPU ROBOTICS 2570
              </span>
            </div>
            <h1 className="page-title">สรุปผลคะแนนการแข่งขัน</h1>
            <p className="page-subtitle" style={{ color: 'var(--text-muted)' }}>
              อันดับคะแนนสูงสุด เวลาทำภารกิจ พัฒนาการรอบ 1→2 และสายทัวร์นาเมนต์อัปเดตสด
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>{actionButtons}</div>
        </div>
      ) : (
        <EditorialPageHeader
          indexCode="04"
          eyebrow="LIVE TELEMETRY & STANDINGS"
          title="สรุปผลคะแนนการแข่งขัน"
          subtitle="อันดับคะแนนสูงสุด เวลาทำภารกิจ พัฒนาการรอบ 1→2 และสายทัวร์นาเมนต์อัปเดตสด"
          actions={actionButtons}
        />
      )}

      {/* OLYMPIC PODIUM SHOWCASE */}
      {podiumOrder.length > 0 && (
        <section className="podium-grid" aria-label="3 อันดับคะแนนสูงสุด">
          {podiumOrder.map(({ item, rank }) => {
            const isFirst = rank === 1;
            const tone =
              rank === 1
                ? { cls: 'podium-first podium-first-trophy', chipBg: 'var(--brand-red-soft)', chipFg: 'var(--brand-red)', score: 'var(--brand-red)', label: 'ผู้นำสูงสุด' }
                : rank === 2
                ? { cls: 'podium-second', chipBg: '#eef2f7', chipFg: '#475569', score: '#334155', label: 'รองอันดับ 1' }
                : { cls: 'podium-third', chipBg: '#fef3c7', chipFg: '#b45309', score: '#b45309', label: 'รองอันดับ 2' };
            return (
              <div key={item.teamCode} className={`podium-card podium-rank-${rank} ${tone.cls}`}>
                {isFirst && (
                  <>
                    <img src="./bento-trophy.jpg" alt="" className="podium-trophy-bg" />
                    <div className="podium-trophy-scrim" />
                  </>
                )}
                <div className="podium-card-inner">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="chip" style={{ background: tone.chipBg, color: tone.chipFg, border: 0, fontWeight: 700 }}>
                      {isFirst ? <Trophy size={14} aria-hidden="true" /> : <Medal size={14} aria-hidden="true" />}
                      อันดับ {rank} · {tone.label}
                    </span>
                    <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{item.teamCode}</span>
                  </div>

                  <div style={{ marginBlockStart: '0.2rem' }}>
                    <h3 style={{ fontSize: isFirst ? '1.55rem' : '1.22rem', margin: 0 }}>{item.teamName}</h3>
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 3 }}>{item.school}</div>
                  </div>

                  <div>
                    <span className="chip mono" style={{ background: 'rgba(255,255,255,0.85)' }}>
                      <Cpu size={13} aria-hidden="true" />
                      {item.robotName}
                    </span>
                  </div>

                  <div
                    style={{
                      marginBlockStart: '0.45rem',
                      paddingBlockStart: '0.85rem',
                      borderBlockStart: '1px solid var(--hairline)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                    }}
                  >
                    <div>
                      <span className="mono" style={{ fontSize: isFirst ? '2.5rem' : '1.8rem', fontWeight: 700, letterSpacing: '-0.03em', color: tone.score }}>
                        {item.bestScore}
                      </span>
                      <span style={{ fontSize: '0.82rem', marginInlineStart: 5, color: 'var(--text-muted)' }}>คะแนน</span>
                    </div>
                    <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      <Clock size={14} aria-hidden="true" />
                      {formatSec(item.bestTimeSec)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* SLIDING SEGMENTED CONTROL + INLINE SEARCH */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.85rem',
          marginBlockEnd: '1.5rem',
        }}
      >
        <SlidingSegmentedControl
          variant={projectorMode ? 'dark' : 'default'}
          ariaLabel="มุมมองตารางคะแนน"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { id: 'record', label: 'ภารกิจ 2 รอบ', icon: <Timer size={14} aria-hidden="true" /> },
            { id: 'league', label: 'รอบลีก 3-1-0', icon: <Award size={14} aria-hidden="true" /> },
            { id: 'knockout', label: 'ทัวร์นาเมนต์', icon: <GitBranch size={14} aria-hidden="true" /> },
          ]}
        />

        {activeTab === 'record' && !projectorMode && (
          <div style={{ position: 'relative', minInlineSize: '15.5rem', flex: '0 1 19rem' }}>
            <Search
              size={16}
              aria-hidden="true"
              style={{
                position: 'absolute',
                insetInlineStart: '0.95rem',
                insetBlockStart: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="search"
              aria-label="ค้นหาทีมในตารางคะแนน"
              className="text-input"
              style={{
                minBlockSize: '2.55rem',
                paddingBlock: '0.4rem',
                paddingInlineStart: '2.5rem',
                borderRadius: '999px',
                background: '#ffffff',
                borderColor: 'var(--hairline-strong)',
                fontSize: '0.9rem',
              }}
              placeholder="ค้นหาชื่อทีมหรือโรงเรียน..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* TAB 1: TELEMETRY LEADERBOARD WITH ROUND 1 -> ROUND 2 DELTA */}
      <div hidden={activeTab !== 'record'}>
        {filteredRecords.length === 0 ? (
          <div className={projectorMode ? 'bento-card bento-card-dark' : 'bento-card'} style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
            ไม่พบข้อมูลคะแนนที่ตรงกับคำค้นหา
          </div>
        ) : (
          <div className="leaderboard-stack" role="list" aria-label="อันดับคะแนนภารกิจทุกทีม">
            {filteredRecords.map((r) => {
              const rank = rankedRecords.findIndex((x) => x.teamCode === r.teamCode) + 1;
              const pct = r.bestScore > 0 ? Math.max(6, Math.round((r.bestScore / maxScore) * 100)) : 0;
              const badgeClass =
                rank === 1
                  ? 'rank-badge-1'
                  : rank === 2
                  ? 'rank-badge-2'
                  : rank === 3
                  ? 'rank-badge-3'
                  : '';
              const scoreDelta =
                r.round1Score !== null && r.round2Score !== null
                  ? r.round2Score - r.round1Score
                  : null;

              return (
                <div key={r.teamCode} className={`leaderboard-row ${rank === 1 && r.bestScore > 0 ? 'leaderboard-row-leader' : ''}`} role="listitem">
                  <div>
                    {r.disqualified ? (
                      <span className="status-pill status-revision">DQ</span>
                    ) : (
                      <span className={`rank-badge ${r.bestScore > 0 ? badgeClass : ''}`}>
                        {r.bestScore > 0 ? rank : '—'}
                      </span>
                    )}
                  </div>

                  <div style={{ minInlineSize: 0 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                      <strong style={{ fontSize: '1.05rem', fontFamily: 'var(--font-display)' }}>
                        {r.teamName}
                      </strong>
                      <span
                        className="chip mono"
                        style={{
                          padding: '0.15rem 0.55rem',
                          fontSize: '0.72rem',
                        }}
                      >
                        {r.robotName}
                      </span>
                      {scoreDelta !== null && scoreDelta > 0 && (
                        <span className="chip chip-delta-up mono" style={{ padding: '0.14rem 0.55rem', fontSize: '0.72rem' }}>
                          <TrendingUp size={12} aria-hidden="true" />+{scoreDelta} แต้ม
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: '0.83rem',
                        color: 'var(--text-muted)',
                        marginTop: 2,
                      }}
                    >
                      {r.teamCode} • {r.school}
                    </div>
                    <div className="score-bar-track" aria-hidden="true">
                      <div className="score-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="round-pills-wrap">
                    <span className={`round-mini-chip mono ${r.round1Score !== null && r.round1Score === r.bestScore && r.bestScore > 0 ? 'is-best' : ''}`}>
                      <span style={{ opacity: 0.7 }}>R1</span>
                      <strong>
                        {r.round1Score !== null ? r.round1Score : '—'}
                      </strong>
                      {r.round1TimeSec !== null && (
                        <span style={{ fontSize: '0.73rem', opacity: 0.8 }}>
                          ({formatSec(r.round1TimeSec)})
                        </span>
                      )}
                    </span>
                    <span className={`round-mini-chip mono ${r.round2Score !== null && r.round2Score === r.bestScore && r.bestScore > 0 && r.round1Score !== r.bestScore ? 'is-best' : ''}`}>
                      <span style={{ opacity: 0.7 }}>R2</span>
                      <strong>
                        {r.round2Score !== null ? r.round2Score : '—'}
                      </strong>
                      {r.round2TimeSec !== null && (
                        <span style={{ fontSize: '0.73rem', opacity: 0.8 }}>
                          ({formatSec(r.round2TimeSec)})
                        </span>
                      )}
                    </span>
                  </div>

                  <div className="score-hero-box">
                    <div
                      className="mono"
                      style={{
                        fontSize: '1.4rem',
                        fontWeight: 700,
                        color: r.bestScore > 0 ? 'var(--brand-red)' : 'var(--text-muted)',
                        lineHeight: 1.1,
                      }}
                    >
                      {r.bestScore > 0 ? r.bestScore : 'รอแข่ง'}
                    </div>
                    <div
                      className="mono"
                      style={{
                        fontSize: '0.76rem',
                        color: 'var(--text-muted)',
                        marginTop: 3,
                      }}
                    >
                      {r.bestScore > 0 ? `ดีที่สุด • ${formatSec(r.bestTimeSec)}` : 'ยังไม่บันทึกผล'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TAB 2: LEAGUE GROUP STANDINGS */}
      <div hidden={activeTab !== 'league'}>
        {Object.keys(groupStandings).length === 0 ? (
          <div className={projectorMode ? 'bento-card bento-card-dark' : 'bento-card'} style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
            รอการสุ่มจับฉลากแบ่งกลุ่มลีกในวันแข่งขัน
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="bento-grid">
              {Object.entries(groupStandings).map(([groupKey, rows]) => (
                <div key={groupKey} className="standings-card col-span-6">
                  <div
                    style={{
                      padding: '1rem 1.2rem',
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.45rem 0.75rem',
                      borderBlockEnd: '1px solid var(--hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span className="chip chip-dark mono">GROUP {groupKey}</span>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        เส้นเขียว = ผ่านเข้ารอบ
                      </span>
                    </div>
                    <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      W:3 • D:1 • L:0
                    </span>
                  </div>

                  <div style={{ overflowX: 'auto' }}>
                    <table className="standings-table">
                      <thead>
                        <tr>
                          <th style={{ width: '3rem' }}>#</th>
                          <th>ทีม</th>
                          <th style={{ textAlign: 'center' }}>แข่ง</th>
                          <th style={{ textAlign: 'center' }}>ช-ส-พ</th>
                          <th style={{ textAlign: 'end' }}>คะแนน</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((st, idx) => (
                          <tr key={st.teamId} className={idx < 2 ? 'qualify-row' : undefined}>
                            <td className="mono" style={{ fontWeight: 700, color: idx < 2 ? '#16a34a' : 'var(--text-muted)' }}>
                              {idx + 1}
                            </td>
                            <td>
                              <div style={{ fontWeight: 700 }}>{st.teamName}</div>
                              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                                {st.school}
                              </div>
                            </td>
                            <td className="mono" style={{ textAlign: 'center' }}>{st.played}</td>
                            <td className="mono" style={{ textAlign: 'center', opacity: 0.85 }}>
                              {st.won}-{st.drawn}-{st.lost}
                            </td>
                            <td className="mono" style={{ textAlign: 'end' }}>
                              <strong style={{ fontSize: '1.12rem', color: 'var(--brand-red)' }}>
                                {st.points}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>

            {leagueMatches.length > 0 && (
              <div className={projectorMode ? 'bento-card bento-card-dark' : 'bento-card'}>
                <h2 style={{ fontSize: '1.2rem', marginBlockEnd: '1rem' }}>
                  ผลการประกบคู่รอบแบ่งกลุ่ม (Fixtures)
                </h2>
                <div
                  style={{
                    display: 'grid',
                    gap: '0.85rem',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(17.5rem, 1fr))',
                  }}
                >
                  {leagueMatches.map((m) => (
                    <div key={m.id} className="match-card">
                      <div className="match-card-head">
                        <span className="mono">{m.roundLabel}</span>
                        <span>
                          {m.status === 'completed'
                            ? 'จบการแข่งขัน'
                            : m.status === 'live'
                            ? '● กำลังแข่ง'
                            : 'รอแข่ง'}
                        </span>
                      </div>
                      <div className={`match-slot ${m.winnerId === m.teamAId ? 'is-winner' : ''}`}>
                        <span>{teamNameById(m.teamAId)}</span>
                        <strong className="mono">{m.scoreA ?? '—'}</strong>
                      </div>
                      <div className={`match-slot ${m.winnerId === m.teamBId ? 'is-winner' : ''}`}>
                        <span>{teamNameById(m.teamBId)}</span>
                        <strong className="mono">{m.scoreB ?? '—'}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* TAB 3: TRUE SVG CONNECTED KNOCKOUT BRACKET */}
      <div hidden={activeTab !== 'knockout'}>
        {knockoutSlots.length === 0 ? (
          <div className={projectorMode ? 'bento-card bento-card-dark' : 'bento-card'} style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
            สายทัวร์นาเมนต์จะประกาศหลังจบรอบแบ่งกลุ่มทั้งหมด
          </div>
        ) : (
          <div className="bracket-canvas">
            {/* Semi-Finals Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <span className="bento-eyebrow">รอบรองชนะเลิศ (SEMI-FINALS)</span>
              {semiSlots.map((slot) => (
                <div key={slot.id} className="match-card">
                  <div className="match-card-head">
                    <span>{slot.label}</span>
                    {slot.isOvertime && <span className="chip chip-red">OT</span>}
                  </div>
                  <div className={`match-slot ${slot.winnerSide === 'A' ? 'is-winner' : ''}`}>
                    <span>{slot.teamAName}</span>
                    <strong className="mono">{slot.scoreA ?? '—'}</strong>
                  </div>
                  <div className={`match-slot ${slot.winnerSide === 'B' ? 'is-winner' : ''}`}>
                    <span>{slot.teamBName}</span>
                    <strong className="mono">{slot.scoreB ?? '—'}</strong>
                  </div>
                </div>
              ))}
            </div>

            {/* SVG Smooth Bezier Connector Lines */}
            <div className="bracket-connector-col" aria-hidden="true">
              <svg width="72" height="240" viewBox="0 0 72 240" fill="none">
                <path
                  d="M0 54 C 36 54, 36 120, 72 120"
                  stroke={topSemiWinner ? '#D71920' : '#C7C7CC'}
                  strokeWidth={topSemiWinner ? '2.5' : '1.8'}
                  strokeLinecap="round"
                />
                <path
                  d="M0 186 C 36 186, 36 120, 72 120"
                  stroke={bottomSemiWinner ? '#D71920' : '#C7C7CC'}
                  strokeWidth={bottomSemiWinner ? '2.5' : '1.8'}
                  strokeLinecap="round"
                />
                <circle cx="72" cy="120" r="4" fill="#D71920" />
              </svg>
            </div>

            {/* Grand Final Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingInlineEnd: '1.25rem' }}>
              <span className="bento-eyebrow">รอบชิงชนะเลิศ (GRAND FINAL)</span>
              {finalSlots.map((slot) => (
                <div key={slot.id} className="match-card match-card-final">
                  <div
                    className="match-card-head"
                    style={{
                      background: 'linear-gradient(135deg, #d71920 0%, #9b0c13 100%)',
                      color: '#ffffff',
                      border: 0,
                    }}
                  >
                    <span>{slot.label}</span>
                    <Trophy size={15} aria-hidden="true" />
                  </div>
                  <div className={`match-slot ${slot.winnerSide === 'A' ? 'is-winner' : ''}`}>
                    <span style={{ fontWeight: 700 }}>{slot.teamAName}</span>
                    <strong className="mono" style={{ fontSize: '1.2rem' }}>
                      {slot.scoreA ?? '—'}
                    </strong>
                  </div>
                  <div className={`match-slot ${slot.winnerSide === 'B' ? 'is-winner' : ''}`}>
                    <span style={{ fontWeight: 700 }}>{slot.teamBName}</span>
                    <strong className="mono" style={{ fontSize: '1.2rem' }}>
                      {slot.scoreB ?? '—'}
                    </strong>
                  </div>
                </div>
              ))}
            </div>

            {/* 3rd Place Match */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <span className="bento-eyebrow" style={{ color: 'var(--brand-amber)' }}>
                คู่ชิงอันดับที่ 3
              </span>
              {thirdSlots.map((slot) => (
                <div key={slot.id} className="match-card">
                  <div className="match-card-head">
                    <span>{slot.label}</span>
                  </div>
                  <div className={`match-slot ${slot.winnerSide === 'A' ? 'is-winner' : ''}`}>
                    <span>{slot.teamAName}</span>
                    <strong className="mono">{slot.scoreA ?? '—'}</strong>
                  </div>
                  <div className={`match-slot ${slot.winnerSide === 'B' ? 'is-winner' : ''}`}>
                    <span>{slot.teamBName}</span>
                    <strong className="mono">{slot.scoreB ?? '—'}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* APPEAL MODAL DIALOG */}
      <dialog ref={appealDialogRef} className="app-dialog" aria-labelledby="appeal-dialog-title">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '1.25rem 1.5rem',
            borderBlockEnd: '1px solid var(--hairline)',
          }}
        >
          <h1 id="appeal-dialog-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            ยื่นอุทธรณ์ผลการแข่งขัน
          </h1>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="ปิดหน้าต่าง"
            onClick={() => appealDialogRef.current?.close()}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div style={{ padding: '1.5rem' }}>
          {appealSuccessId ? (
            <div role="status">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  color: 'var(--status-ok)',
                  fontWeight: 700,
                  marginBlockEnd: '0.5rem',
                }}
              >
                <CheckCircle2 size={20} aria-hidden="true" />
                บันทึกคำร้องแล้ว (รหัสอ้างอิง: {appealSuccessId})
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                คณะกรรมการจัดการแข่งขันได้รับคำร้องแล้ว และจะแจ้งผลการตรวจสอบให้ทราบ
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => appealDialogRef.current?.close()}
              >
                ปิดหน้าต่าง
              </button>
            </div>
          ) : (
            <form onSubmit={handleAppealSubmit}>
              {/* Honeypot anti-bot field */}
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: '-9999px',
                  width: '1px',
                  height: '1px',
                  overflow: 'hidden',
                }}
              >
                <label htmlFor="ap-website-hp">Website</label>
                <input
                  id="ap-website-hp"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={appealForm._hp}
                  onChange={(e) => setAppealForm({ ...appealForm, _hp: e.target.value })}
                />
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBlockEnd: '1rem' }}>
                หมายเหตุตามกติกาข้อ 1.5: ผลการแข่งขันที่ลงนามรับรองกับเจ้าหน้าที่แล้วจะไม่สามารถโต้แย้งได้
              </p>
              {appealError && (
                <div
                  role="alert"
                  style={{
                    marginBlockEnd: '0.9rem',
                    padding: '0.65rem 0.9rem',
                    borderRadius: 10,
                    background: 'var(--status-danger-bg)',
                    color: 'var(--status-danger)',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                  }}
                >
                  {appealError}
                </div>
              )}
              <div className="form-grid-2">
                <div className="field-group">
                  <label htmlFor="ap-code" className="field-label">รหัสทีม</label>
                  <input
                    id="ap-code"
                    type="text"
                    className="text-input"
                    placeholder="เช่น CE70-001"
                    maxLength={40}
                    value={appealForm.teamCode}
                    onChange={(e) => setAppealForm({ ...appealForm, teamCode: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="ap-name" className="field-label">
                    ชื่อทีมผู้ยื่น<span className="req-star">*</span>
                  </label>
                  <input
                    id="ap-name"
                    type="text"
                    className="text-input"
                    maxLength={100}
                    required
                    value={appealForm.teamName}
                    onChange={(e) => setAppealForm({ ...appealForm, teamName: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="field-group">
                  <label htmlFor="ap-phone" className="field-label">
                    เบอร์ติดต่อกลับ<span className="req-star">*</span>
                  </label>
                  <input
                    id="ap-phone"
                    type="tel"
                    className="text-input"
                    maxLength={30}
                    required
                    value={appealForm.contactPhone}
                    onChange={(e) => setAppealForm({ ...appealForm, contactPhone: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="ap-match" className="field-label">
                    รอบที่อ้างอิง<span className="req-star">*</span>
                  </label>
                  <input
                    id="ap-match"
                    type="text"
                    className="text-input"
                    placeholder="เช่น รอบที่ 1 สนาม A"
                    maxLength={100}
                    required
                    value={appealForm.matchRef}
                    onChange={(e) => setAppealForm({ ...appealForm, matchRef: e.target.value })}
                  />
                </div>
              </div>
              <div className="field-group">
                <label htmlFor="ap-detail" className="field-label">
                  รายละเอียดข้อเท็จจริง<span className="req-star">*</span>
                </label>
                <textarea
                  id="ap-detail"
                  className="textarea-input"
                  maxLength={1500}
                  required
                  value={appealForm.detail}
                  onChange={(e) => setAppealForm({ ...appealForm, detail: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => appealDialogRef.current?.close()}
                >
                  ยกเลิก
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSubmittingAppeal}>
                  {isSubmittingAppeal ? 'กำลังส่ง...' : 'ส่งคำร้องอุทธรณ์'}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
    </div>
  );

  return projectorMode ? <div className="projector-shell">{content}</div> : content;
};
