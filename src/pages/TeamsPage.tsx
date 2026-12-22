import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  CheckCircle2,
  Clock,
  Cpu,
  LayoutGrid,
  List,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  UploadCloud,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { PageId, RegisteredTeam, TeamMemberInput, UploadedFilePayload, VerificationStatus } from '../types';
import { fetchTeamBadgesByCode, fileToBase64, uploadTeamDocuments } from '../services/competitionService';
import { validateUploadFile } from '../utils/security';
import { SlidingSegmentedControl } from '../components/SlidingSegmentedControl';
import { SpotlightCard } from '../components/SpotlightCard';
import { EditorialPageHeader } from '../components/EditorialPageHeader';
import { PersonBadgeDeck } from '../components/PersonBadgeDeck';

const UPLOAD_CATEGORY_LABELS: Record<UploadedFilePayload['category'], string> = {
  id_card: 'บัตรนักเรียน/นักศึกษา',
  school_letter: 'ใบรับรองสถานภาพ/ปพ.7',
  robot_photo: 'เอกสารยืนยัน',
  other: 'เอกสารยืนยัน',
};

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

  // Instant verified team badge viewer (opened when clicking "บัตรประจำตัวทีม" or via #teams?badge=CE70-001)
  const [selectedBadgeTeam, setSelectedBadgeTeam] = useState<RegisteredTeam | null>(null);

  useEffect(() => {
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx === -1 || teams.length === 0) return;
    const params = new URLSearchParams(hash.slice(qIdx + 1));
    const badgeCodeParam = (params.get('badge') || '').trim().toUpperCase();
    if (!badgeCodeParam) return;
    const found = teams.find(
      (t) => t.teamCode.toUpperCase() === badgeCodeParam && t.status === 'verified'
    );
    if (found) {
      setSelectedBadgeTeam(found);
    }
  }, [teams]);

  const openVerifiedTeamBadges = (team: RegisteredTeam) => {
    setSelectedBadgeTeam(team);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Late badge download panel state
  const [showBadgePanel, setShowBadgePanel] = useState(false);
  const [badgeTeamCode, setBadgeTeamCode] = useState('');
  const [badgePhone, setBadgePhone] = useState('');
  const [loadingBadges, setLoadingBadges] = useState(false);
  const [badgeError, setBadgeError] = useState('');
  const [fetchedBadgeData, setFetchedBadgeData] = useState<{
    teamCode: string;
    teamName: string;
    school: string;
    province?: string;
    robotName: string;
    mentorName: string;
    members: TeamMemberInput[];
  } | null>(null);
  const badgePanelRef = useRef<HTMLDivElement>(null);

  const handleFetchBadges = async (e: React.FormEvent) => {
    e.preventDefault();
    setBadgeError('');
    setLoadingBadges(true);
    const res = await fetchTeamBadgesByCode({
      teamCode: badgeTeamCode,
      verifyPhone: badgePhone,
    });
    setLoadingBadges(false);
    if (!res.ok || !res.teamCode) {
      setFetchedBadgeData(null);
      setBadgeError(res.error || 'ไม่พบข้อมูลบัตรของทีมนี้');
      return;
    }
    setFetchedBadgeData({
      teamCode: res.teamCode,
      teamName: res.teamName || '',
      school: res.school || '',
      province: res.province,
      robotName: res.robotName || '',
      mentorName: res.mentorName || '',
      members: res.members || [],
    });
  };

  // Late document upload panel state
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [uploadTeamCode, setUploadTeamCode] = useState('');
  const [uploadPhone, setUploadPhone] = useState('');
  const [uploadFiles, setUploadFiles] = useState<UploadedFilePayload[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<{ ok: boolean; message: string } | null>(null);
  const uploadPanelRef = useRef<HTMLDivElement>(null);

  const openUploadForTeam = (teamCode = '') => {
    if (teamCode) setUploadTeamCode(teamCode);
    setUploadResult(null);
    setShowUploadPanel(true);
    setTimeout(() => {
      uploadPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleExtraFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    category: UploadedFilePayload['category']
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadResult(null);
    const converted: UploadedFilePayload[] = [];
    let runningCount = uploadFiles.length;
    let runningBytes = uploadFiles.reduce((acc, f) => acc + (f.size || 0), 0);
    for (const file of files) {
      const check = await validateUploadFile(file, runningCount, runningBytes);
      if (!check.ok) {
        setUploadResult({
          ok: false,
          message: check.error,
        });
        continue;
      }
      const base64 = await fileToBase64(file);
      runningCount += 1;
      runningBytes += file.size;
      converted.push({
        name: check.safeName,
        mimeType: check.verifiedMime,
        size: file.size,
        base64,
        category,
      });
    }
    setUploadFiles((prev) => [...prev, ...converted]);
    e.target.value = '';
  };

  const handleExtraUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadResult(null);
    setUploading(true);
    const res = await uploadTeamDocuments({
      teamCode: uploadTeamCode,
      verifyPhone: uploadPhone,
      files: uploadFiles,
    });
    setUploading(false);
    if (!res.ok) {
      setUploadResult({ ok: false, message: res.error || 'อัปโหลดไฟล์ไม่สำเร็จ' });
      return;
    }
    setUploadResult({
      ok: true,
      message: `อัปโหลด ${res.uploadedCount || uploadFiles.length} ไฟล์เข้าโฟลเดอร์ทีม ${res.teamCode}${res.teamName ? ` (${res.teamName})` : ''} เรียบร้อยแล้ว`,
    });
    setUploadFiles([]);
    onRefresh();
  };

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

  // Dedicated full-view page for a verified team's ID Badges
  if (selectedBadgeTeam) {
    const membersForBadge =
      selectedBadgeTeam.badgeMembers && selectedBadgeTeam.badgeMembers.length > 0
        ? selectedBadgeTeam.badgeMembers
        : Array.from({ length: selectedBadgeTeam.memberCount || 2 }, (_, idx) => ({
            fullName: `สมาชิกคนที่ ${idx + 1} (${selectedBadgeTeam.teamName})`,
            age: '',
            grade: '',
            emergencyPhone: '',
            medicalNote: '',
          }));

    return (
      <div>
        <div style={{ marginBlockEnd: '1.25rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSelectedBadgeTeam(null);
              if (window.location.hash.includes('?')) {
                window.location.hash = 'teams';
              }
            }}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            กลับไปหน้าทำเนียบทีม
          </button>
        </div>

        <EditorialPageHeader
          indexCode={selectedBadgeTeam.teamCode}
          eyebrow="OFFICIAL BARCODE ID BADGES"
          title={`บัตรประจำตัวทีม ${selectedBadgeTeam.teamName}`}
          subtitle={`${selectedBadgeTeam.school} · ${selectedBadgeTeam.province} — แยกบัตรนักเรียน/นักศึกษา (สีขาว) และอาจารย์ผู้ควบคุมทีม (สีดำ) พร้อมยิงบาร์โค้ดเช็คชื่อหน้างาน`}
        />

        <div className="bento-card" style={{ padding: '1.5rem' }}>
          <PersonBadgeDeck
            teamCode={selectedBadgeTeam.teamCode}
            teamName={selectedBadgeTeam.teamName}
            school={selectedBadgeTeam.school}
            province={selectedBadgeTeam.province}
            robotName={selectedBadgeTeam.robotName}
            mentorName={selectedBadgeTeam.mentorName}
            members={membersForBadge}
          />
        </div>
      </div>
    );
  }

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
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShowUploadPanel(false);
                setShowBadgePanel(true);
                setTimeout(() => badgePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
              }}
            >
              <QrCode size={15} aria-hidden="true" />
              รับบัตรประจำตัว (บาร์โค้ด)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShowBadgePanel(false);
                openUploadForTeam();
              }}
            >
              <UploadCloud size={15} aria-hidden="true" />
              ส่งเอกสารเพิ่ม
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

      {showBadgePanel && (
        <div
          ref={badgePanelRef}
          className="bento-card"
          style={{ marginBlockEnd: '1.5rem', padding: '1.5rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBlockEnd: '1rem' }}>
            <div>
              <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.2rem' }}>
                ID BADGES &amp; BARCODE CHECK-IN
              </span>
              <h2 style={{ fontSize: '1.2rem', margin: '0 0 0.25rem' }}>
                รับบัตรประจำตัวนักเรียน/นักศึกษา (สีขาว) และอาจารย์ (สีดำ) ย้อนหลัง
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                กรอกชื่อทีมและเบอร์โทรศัพท์ที่ลงทะเบียนไว้เพื่อดู ดาวน์โหลด PNG หรือพิมพ์บัตรบาร์โค้ดสำหรับยิงเช็คชื่อหน้างาน
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="ปิดหน้าต่างรับบัตรประจำตัว"
              onClick={() => setShowBadgePanel(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleFetchBadges} style={{ marginBlockEnd: fetchedBadgeData ? '1.25rem' : 0 }}>
            <div className="form-grid-2" style={{ marginBlockEnd: '0.85rem' }}>
              <div className="field-group" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="badge-teamCode" className="field-label">
                  ชื่อทีม (Team Name)<span className="req-star">*</span>
                </label>
                <input
                  id="badge-teamCode"
                  type="text"
                  className="text-input"
                  placeholder="เช่น NPU CyberBot"
                  value={badgeTeamCode}
                  onChange={(e) => setBadgeTeamCode(e.target.value)}
                  required
                />
              </div>
              <div className="field-group" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="badge-phone" className="field-label">
                  เบอร์โทรติดต่อหลัก หรือเบอร์โค้ช<span className="req-star">*</span>
                </label>
                <input
                  id="badge-phone"
                  type="tel"
                  inputMode="tel"
                  className="text-input"
                  placeholder="08X-XXX-XXXX"
                  value={badgePhone}
                  onChange={(e) => setBadgePhone(e.target.value)}
                  required
                />
              </div>
            </div>

            {badgeError && (
              <div
                role="alert"
                style={{
                  marginBlockEnd: '0.85rem',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '12px',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  background: 'var(--status-danger-bg)',
                  color: 'var(--status-danger)',
                }}
              >
                {badgeError}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary btn-sm" disabled={loadingBadges}>
                <QrCode size={15} aria-hidden="true" />
                {loadingBadges ? 'กำลังดึงข้อมูลบัตร...' : 'แสดงบัตรประจำตัวทีม'}
              </button>
            </div>
          </form>

          {fetchedBadgeData && (
            <div style={{ paddingBlockStart: '1.25rem', borderBlockStart: '1px solid var(--hairline)' }}>
              <PersonBadgeDeck {...fetchedBadgeData} />
            </div>
          )}
        </div>
      )}

      {showUploadPanel && (
        <div
          ref={uploadPanelRef}
          className="bento-card"
          style={{ marginBlockEnd: '1.5rem', padding: '1.5rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBlockEnd: '1rem' }}>
            <div>
              <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.2rem' }}>
                UPLOAD ADDITIONAL DOCUMENTS
              </span>
              <h2 style={{ fontSize: '1.2rem', margin: '0 0 0.25rem' }}>
                ส่งเอกสารเพิ่มเติม / แก้ไขไฟล์เข้าโฟลเดอร์ทีม
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                กรอกชื่อทีมและเบอร์โทรศัพท์ที่ลงทะเบียนไว้ เพื่ออัปโหลดไฟล์เข้าโฟลเดอร์ทีมใน Google Drive ของผู้จัดงานอย่างปลอดภัย
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="ปิดหน้าต่างส่งเอกสารเพิ่ม"
              onClick={() => setShowUploadPanel(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleExtraUploadSubmit}>
            <div className="form-grid-2" style={{ marginBlockEnd: '1rem' }}>
              <div className="field-group" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="late-teamCode" className="field-label">
                  ชื่อทีม (Team Name)<span className="req-star">*</span>
                </label>
                <input
                  id="late-teamCode"
                  type="text"
                  className="text-input"
                  placeholder="เช่น NPU CyberBot"
                  value={uploadTeamCode}
                  onChange={(e) => setUploadTeamCode(e.target.value)}
                  required
                />
              </div>

              <div className="field-group" style={{ marginBlockEnd: 0 }}>
                <label htmlFor="late-phone" className="field-label">
                  เบอร์โทรติดต่อหลัก หรือเบอร์โค้ช (ยืนยันตัวตน)<span className="req-star">*</span>
                </label>
                <input
                  id="late-phone"
                  type="tel"
                  inputMode="tel"
                  className="text-input"
                  placeholder="08X-XXX-XXXX"
                  value={uploadPhone}
                  onChange={(e) => setUploadPhone(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="upload-zone" style={{ padding: '1.15rem' }}>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBlockEnd: '0.65rem' }}>
                เลือกเอกสารยืนยันที่ต้องการส่งเพิ่ม (บัตรนักเรียน/นักศึกษา หรือ ใบรับรอง/ปพ.7 — ไม่เกิน 8MB ต่อไฟล์)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.5rem' }}>
                <label className="btn btn-secondary btn-sm">
                  + บัตรนักเรียน / บัตรนักศึกษา
                  <input type="file" accept=".pdf,image/*" multiple hidden onChange={(e) => handleExtraFileSelect(e, 'id_card')} />
                </label>
                <label className="btn btn-secondary btn-sm">
                  + ใบรับรองสถานภาพ / ปพ.7
                  <input type="file" accept=".pdf,image/*" multiple hidden onChange={(e) => handleExtraFileSelect(e, 'school_letter')} />
                </label>
              </div>
            </div>

            {uploadFiles.length > 0 && (
              <ul style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0 0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                {uploadFiles.map((f, idx) => (
                  <li
                    key={`${f.name}-${idx}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.5rem 0.85rem',
                      borderRadius: '12px',
                      background: 'var(--bg-canvas)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <span>
                      <strong className="mono">[{UPLOAD_CATEGORY_LABELS[f.category]}]</strong> {f.name} ({Math.round(f.size / 1024)} KB)
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setUploadFiles((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ลบ
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {uploadResult && (
              <div
                role="status"
                style={{
                  marginBlockStart: '0.85rem',
                  padding: '0.7rem 0.95rem',
                  borderRadius: '12px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  background: uploadResult.ok ? 'var(--status-ok-bg)' : 'var(--status-danger-bg)',
                  color: uploadResult.ok ? 'var(--status-ok)' : 'var(--status-danger)',
                }}
              >
                {uploadResult.message}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginBlockStart: '1rem' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowUploadPanel(false)}>
                ยกเลิก
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={uploading || uploadFiles.length === 0}
              >
                <UploadCloud size={15} aria-hidden="true" />
                {uploading ? 'กำลังอัปโหลด...' : `อัปโหลดเข้าโฟลเดอร์ทีม (${uploadFiles.length} ไฟล์)`}
              </button>
            </div>
          </form>
        </div>
      )}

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
              <div className="team-row-status" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                {renderStatusPill(t.status)}
                {t.status === 'verified' && (
                  <button
                    type="button"
                    className="btn btn-dark btn-sm"
                    onClick={() => openVerifiedTeamBadges(t)}
                  >
                    <Barcode size={14} aria-hidden="true" />
                    บัตรประจำตัวทีม
                  </button>
                )}
                {t.status === 'revision' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openUploadForTeam(t.teamName)}
                  >
                    <UploadCloud size={13} aria-hidden="true" />
                    ส่งไฟล์เพิ่ม
                  </button>
                )}
              </div>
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
                {t.status === 'verified' && (
                  <button
                    type="button"
                    className="btn btn-dark btn-sm"
                    style={{ alignSelf: 'flex-start', marginTop: 4 }}
                    onClick={() => openVerifiedTeamBadges(t)}
                  >
                    <Barcode size={14} aria-hidden="true" />
                    บัตรประจำตัวทีม
                  </button>
                )}
                {t.status === 'revision' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ alignSelf: 'flex-start', marginTop: 4 }}
                    onClick={() => openUploadForTeam(t.teamName)}
                  >
                    <UploadCloud size={13} aria-hidden="true" />
                    ส่งเอกสารเพิ่มเติม
                  </button>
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
