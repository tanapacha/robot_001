import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  LayoutGrid,
  List,
  MapPin,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { PageId, RegisteredTeam, VerificationStatus } from '../types';
import { SlidingSegmentedControl } from '../components/SlidingSegmentedControl';
import { SpotlightCard } from '../components/SpotlightCard';
import { EditorialPageHeader } from '../components/EditorialPageHeader';

interface TeamsPageProps {
  teams: RegisteredTeam[];
  isLoading: boolean;
  onRefresh: () => void;
  onNavigate: (page: PageId) => void;
  dataSource: 'apps_script' | 'local';
}

function renderStatusPill(status: VerificationStatus) {
  if (status === 'verified') {
    return (
      <span className="status-pill status-verified">
        <CheckCircle2 size={14} aria-hidden="true" />
        เอกสารครบถ้วน
      </span>
    );
  }
  if (status === 'revision') {
    return (
      <span className="status-pill status-revision">
        <AlertCircle size={14} aria-hidden="true" />
        แก้ไขเอกสาร
      </span>
    );
  }
  return (
    <span className="status-pill status-pending">
      <Clock size={14} aria-hidden="true" />
      รอตรวจสอบ
    </span>
  );
}

export const TeamsPage: React.FC<TeamsPageProps> = ({
  teams,
  isLoading,
  onRefresh,
  onNavigate,
  dataSource,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [viewMode, setViewMode] = useState<'bento' | 'list'>('list');

  const q = query.trim().toLowerCase();
  const filtered = teams.filter((t) => {
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (!q) return true;
    return (
      t.teamCode.toLowerCase().includes(q) ||
      t.teamName.toLowerCase().includes(q) ||
      t.school.toLowerCase().includes(q) ||
      t.province.toLowerCase().includes(q) ||
      t.robotName.toLowerCase().includes(q)
    );
  });

  const verifiedCount = teams.filter((t) => t.status === 'verified').length;
  const pendingCount = teams.filter((t) => t.status === 'pending').length;
  const uniqueProvinces = new Set(teams.map((t) => t.province.trim()).filter(Boolean)).size;

  return (
    <div>
      <EditorialPageHeader
        indexCode="03"
        eyebrow="REGISTERED DIRECTORY"
        title="ทำเนียบทีมผู้สมัครแข่งขัน"
        subtitle="ตรวจสอบสถานะการลงทะเบียนและการตรวจเอกสารแบบเรียลไทม์ (คุ้มครองข้อมูลส่วนบุคคลตามมาตรฐาน)"
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onRefresh}
              disabled={isLoading}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {isLoading ? 'กำลังอัปเดต...' : 'รีเฟรช'}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigate('register')}
            >
              <UserPlus size={15} aria-hidden="true" />
              สมัครทีมเพิ่ม
            </button>
          </>
        }
      />

      {/* Unified Porcelain Metric Ribbon */}
      <div className="porcelain-metric-ribbon" role="region" aria-label="สรุปจำนวนทีมผู้สมัคร">
        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">ทีมสมัครทั้งหมด</span>
          <span className="porcelain-metric-val">{teams.length}</span>
          <span className="porcelain-metric-sub">
            {dataSource === 'apps_script' ? 'ซิงก์สดจาก Google Sheets' : 'รุ่นมัธยมศึกษาตอนปลาย'}
          </span>
        </div>

        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">ผ่านตรวจเอกสาร</span>
          <span className="porcelain-metric-val" style={{ color: 'var(--status-ok)' }}>
            {verifiedCount}
          </span>
          <span className="porcelain-metric-sub">พร้อมลงสนามแข่งขัน</span>
        </div>

        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">รอตรวจสอบ</span>
          <span className="porcelain-metric-val" style={{ color: 'var(--status-warn)' }}>
            {pendingCount}
          </span>
          <span className="porcelain-metric-sub">กำลังตรวจหลักฐาน</span>
        </div>

        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">จังหวัดที่เข้าร่วม</span>
          <span className="porcelain-metric-val">{uniqueProvinces}</span>
          <span className="porcelain-metric-sub">สถานศึกษาที่ส่งทีม</span>
        </div>
      </div>

      {/* Search + Filter + View Switcher */}
      <search
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.85rem',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBlockEnd: '1.5rem',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 18rem', maxWidth: '25rem' }}>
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
            aria-label="ค้นหาชื่อทีม โรงเรียน จังหวัด หรือหุ่นยนต์"
            className="text-input"
            style={{
              paddingInlineStart: '2.7rem',
              background: '#ffffff',
              borderColor: 'rgba(17, 17, 20, 0.1)',
              borderRadius: '999px',
            }}
            placeholder="ค้นหาชื่อทีม, โรงเรียน, จังหวัด..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.65rem' }}>
          <SlidingSegmentedControl
            ariaLabel="กรองตามสถานะเอกสาร"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { id: 'all', label: `ทั้งหมด (${teams.length})` },
              { id: 'verified', label: `ผ่านแล้ว (${verifiedCount})` },
              { id: 'pending', label: `รอตรวจ (${pendingCount})` },
            ]}
          />

          <SlidingSegmentedControl
            ariaLabel="รูปแบบการแสดงผลรายชื่อทีม"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { id: 'list', label: 'รายการ', icon: <List size={14} aria-hidden="true" /> },
              { id: 'bento', label: 'การ์ด', icon: <LayoutGrid size={14} aria-hidden="true" /> },
            ]}
          />
        </div>
      </search>

      {filtered.length === 0 ? (
        <div className="bento-card" style={{ textAlign: 'center', padding: '3rem 1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', marginBlockEnd: '0.4rem' }}>ไม่พบรายชื่อทีมที่ค้นหา</h2>
          <p style={{ color: 'var(--text-muted)', marginBlockEnd: '1.15rem' }}>
            ลองเปลี่ยนคำค้นหา หรือกดสมัครทีมใหม่ด้านล่าง
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('register')}>
            สมัครแข่งขันเลย
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <ul className="team-directory-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {filtered.map((t, idx) => (
            <li key={t.id} className="team-row-card">
              <span className="mono team-row-index" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                #{String(idx + 1).padStart(2, '0')} · {t.teamCode}
              </span>
              <div style={{ minInlineSize: 0 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.08rem', color: 'var(--text-primary)' }}>
                  {t.teamName}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {t.school} · {t.province}
                </div>
              </div>
              <div className="team-row-meta-strip">
                <span className="chip mono"><Cpu size={13} aria-hidden="true" />{t.robotName}</span>
                <span className="chip"><Users size={13} aria-hidden="true" />{t.memberCount} คน</span>
                {t.group && <span className="chip chip-dark mono">กลุ่ม {t.group}</span>}
              </div>
              <div className="team-row-status">{renderStatusPill(t.status)}</div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="bento-grid">
          {filtered.map((t) => (
            <SpotlightCard
              key={t.id}
              interactive
              className="col-span-4"
              style={{
                padding: '1.55rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '1.05rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBlockEnd: '0.9rem' }}>
                  <span className="mono" style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--brand-red)' }}>
                    {t.teamCode}
                  </span>
                  {renderStatusPill(t.status)}
                </div>

                <h2 style={{ fontSize: '1.25rem', margin: 0, letterSpacing: '-0.02em' }}>{t.teamName}</h2>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                  {t.school}
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 5 }}>
                  <MapPin size={13} aria-hidden="true" />
                  {t.district ? `${t.district}, ${t.province}` : t.province}
                </div>
              </div>

              <div style={{ paddingBlockStart: '0.95rem', borderBlockStart: '1px solid var(--hairline)', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <span className="chip mono">
                    <Cpu size={13} aria-hidden="true" />
                    {t.robotName}
                  </span>
                  <span className="chip">
                    <Users size={13} aria-hidden="true" />
                    {t.memberCount} คน
                  </span>
                  {t.group && <span className="chip chip-dark mono">Group {t.group}</span>}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  ผู้ควบคุมทีม:{' '}
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{t.mentorName}</span>
                </div>
                {t.statusNote && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--status-warn)', fontWeight: 500 }}>
                    หมายเหตุ: {t.statusNote}
                  </div>
                )}
              </div>
            </SpotlightCard>
          ))}
        </div>
      )}
      {false && (
        <div className="table-scroll">
          <table className="standings-table">
            <thead>
              <tr>
                <th>รหัส / ชื่อทีม</th>
                <th>สถานศึกษา</th>
                <th>หุ่นยนต์</th>
                <th>สมาชิก</th>
                <th>กลุ่ม</th>
                <th>สถานะเอกสาร</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--brand-red)', fontWeight: 700, display: 'block' }}>
                      {t.teamCode}
                    </span>
                    <strong>{t.teamName}</strong>
                  </td>
                  <td>
                    <div>{t.school}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {t.district ? `${t.district}, ${t.province}` : t.province}
                    </div>
                  </td>
                  <td className="mono">{t.robotName}</td>
                  <td className="mono">{t.memberCount} คน</td>
                  <td>
                    {t.group ? <span className="chip chip-dark mono">Group {t.group}</span> : '—'}
                  </td>
                  <td>{renderStatusPill(t.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
