import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderOpen,
  KeyRound,
  LogOut,
  Mail,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Shield,
  Shuffle,
  Trash2,
  Trophy,
  Users,
  Wifi,
} from 'lucide-react';
import {
  AppealSubmission,
  CheckInRecord,
  CompetitionConfig,
  KnockoutSlot,
  LeagueMatch,
  MissionRecordScore,
  RegisteredTeam,
  StaffMember,
  StaffSession,
  VerificationStatus,
} from '../types';
import {
  broadcastScheduleEmailAdmin,
  clearStaffSession,
  deleteTeamAdmin,
  exportScoresToCsv,
  exportTeamsToCsv,
  getStaffSession,
  logoutStaffSession,
  openPrintableTeamSheet,
  saveArenaStateAdmin,
  saveConfigAdmin,
  saveStaffSession,
  testBackendConnection,
  touchStaffSession,
  updateAppealStatusAdmin,
  updateMissionRecordAdmin,
  updateTeamAdmin,
  verifyAdminPasscode,
} from '../services/competitionService';
import { isAllowedScriptUrl, isSafeDriveUrl } from '../utils/security';
import { GOOGLE_FORM_SHORT_URL } from '../data/rulesData';
import { SlidingSegmentedControl } from '../components/SlidingSegmentedControl';
import { EditorialPageHeader } from '../components/EditorialPageHeader';
import { QrCheckInScanner } from '../components/QrCheckInScanner';
import { StaffBadgeDeck } from '../components/StaffBadgeDeck';

interface AdminPageProps {
  teams: RegisteredTeam[];
  recordScores: MissionRecordScore[];
  leagueMatches: LeagueMatch[];
  knockoutSlots: KnockoutSlot[];
  appeals: AppealSubmission[];
  checkIns: CheckInRecord[];
  staffMembers: StaffMember[];
  config: CompetitionConfig;
  dataSource: 'apps_script' | 'local';
  rootDriveFolderUrl?: string;
  emailQuota?: number | null;
  onConfigChange: (cfg: CompetitionConfig) => void;
  onRefreshAll: (adminKey?: string) => void;
}

type AdminTab = 'teams' | 'checkin' | 'staff' | 'drive' | 'scores' | 'appeals' | 'setup';

export const AdminPage: React.FC<AdminPageProps> = ({
  teams,
  recordScores,
  leagueMatches,
  knockoutSlots,
  appeals,
  checkIns,
  staffMembers,
  config,
  dataSource,
  rootDriveFolderUrl = '',
  emailQuota = null,
  onConfigChange,
  onRefreshAll,
}) => {
  const savedSession = getStaffSession();
  const [session, setSession] = useState<StaffSession | null>(savedSession);
  const [staffCodeInput, setStaffCodeInput] = useState('');
  const [adminKey, setAdminKey] = useState(savedSession?.adminKey || '');
  const [unlocked, setUnlocked] = useState(Boolean(savedSession));
  const [authError, setAuthError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('teams');
  const [toastMsg, setToastMsg] = useState('');

  const isAdmin = Boolean(session?.isAdmin);

  // Automatic idle & max-TTL session guard (30 min idle / 4 hr absolute)
  useEffect(() => {
    if (!unlocked) return;
    const onActivity = () => {
      if (!touchStaffSession()) {
        void logoutStaffSession(adminKey, session?.staffCode);
        setSession(null);
        setUnlocked(false);
        setAdminKey('');
        setAuthError('เซสชันหมดอายุเพื่อความปลอดภัย กรุณาเข้าสู่ระบบใหม่อีกครั้ง');
      }
    };
    const interval = window.setInterval(() => {
      if (!getStaffSession()) {
        void logoutStaffSession(adminKey, session?.staffCode);
        setSession(null);
        setUnlocked(false);
        setAdminKey('');
        setAuthError('เซสชันหมดอายุอัตโนมัติ (ไม่มีการใช้งานเกิน 30 นาที) กรุณาเข้าสู่ระบบใหม่');
      }
    }, 30000);
    window.addEventListener('pointerdown', onActivity, { passive: true });
    window.addEventListener('keydown', onActivity, { passive: true });
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
    };
  }, [unlocked]);

  const [teamQuery, setTeamQuery] = useState('');
  const [teamStatusFilter, setTeamStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [scoreQuery, setScoreQuery] = useState('');
  const [driveQuery, setDriveQuery] = useState('');
  const [connStatus, setConnStatus] = useState<{
    testing: boolean;
    ok?: boolean;
    message?: string;
    driveUrl?: string;
  }>({ testing: false });

  const [draftConfig, setDraftConfig] = useState<CompetitionConfig>(config);
  const [editableScores, setEditableScores] = useState<Record<string, MissionRecordScore>>({});
  const [editableMatches, setEditableMatches] = useState<LeagueMatch[]>(leagueMatches);
  const [editableKnockout, setEditableKnockout] = useState<KnockoutSlot[]>(knockoutSlots);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [broadcastSubject, setBroadcastSubject] = useState(
    'อัปเดตตารางการแข่งขันและสายการแข่งขัน EDU ZERO ERROR ภารกิจไร้พลาด'
  );
  const [broadcastMessage, setBroadcastMessage] = useState(
    'คณะกรรมการได้อัปเดตสายการแข่งขันและตารางคะแนนล่าสุดบนเว็บไซต์แล้ว กรุณาตรวจสอบรายละเอียดและเตรียมความพร้อมก่อนลงสนาม'
  );
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastResult, setBroadcastResult] = useState<{ ok: boolean; text: string } | null>(null);

  const verifiedCount = useMemo(
    () => teams.filter((t) => t.status === 'verified').length,
    [teams]
  );
  const pendingOrRevisionCount = teams.length - verifiedCount;
  const schoolGroups = useMemo(() => {
    const map = new Map<string, RegisteredTeam[]>();
    teams.forEach((t) => {
      const key = t.school.trim() || 'ไม่ระบุโรงเรียน';
      const arr = map.get(key) || [];
      arr.push(t);
      map.set(key, arr);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], 'th'));
  }, [teams]);

  const filteredTeams = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return teams.filter((t) => {
      if (teamStatusFilter !== 'all' && t.status !== teamStatusFilter) return false;
      if (!q) return true;
      return (
        t.teamCode.toLowerCase().includes(q) ||
        t.teamName.toLowerCase().includes(q) ||
        t.school.toLowerCase().includes(q) ||
        t.robotName.toLowerCase().includes(q)
      );
    });
  }, [teams, teamQuery, teamStatusFilter]);

  const rankedScores = useMemo(() => {
    const sorted = [...recordScores].sort((a, b) => {
      if (a.disqualified && !b.disqualified) return 1;
      if (!a.disqualified && b.disqualified) return -1;
      if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
      return (a.bestTimeSec ?? 999999) - (b.bestTimeSec ?? 999999);
    });
    const q = scoreQuery.trim().toLowerCase();
    return sorted
      .map((s, idx) => ({ ...s, liveRank: s.disqualified ? null : idx + 1 }))
      .filter((s) => {
        if (!q) return true;
        return (
          s.teamCode.toLowerCase().includes(q) ||
          s.teamName.toLowerCase().includes(q) ||
          s.school.toLowerCase().includes(q)
        );
      });
  }, [recordScores, scoreQuery]);

  const filteredSchools = useMemo(() => {
    const q = driveQuery.trim().toLowerCase();
    if (!q) return schoolGroups;
    return schoolGroups.filter(
      ([school, list]) =>
        school.toLowerCase().includes(q) ||
        list.some(
          (t) =>
            t.teamName.toLowerCase().includes(q) || t.teamCode.toLowerCase().includes(q)
        )
    );
  }, [schoolGroups, driveQuery]);

  const effectiveRootDriveUrl = connStatus.driveUrl || rootDriveFolderUrl;

  const handleTestConnection = async () => {
    setConnStatus({ testing: true });
    const res = await testBackendConnection(draftConfig.scriptUrl);
    if (res.ok) {
      setConnStatus({
        testing: false,
        ok: true,
        message: `เชื่อมต่อสำเร็จ: ${res.sheetName}`,
        driveUrl: res.rootDriveFolderUrl,
      });
      notify('เชื่อมต่อ Google Sheets & Drive สำเร็จ');
    } else {
      setConnStatus({
        testing: false,
        ok: false,
        message: res.error || 'เชื่อมต่อไม่สำเร็จ',
      });
    }
  };

  const handleToggleAppealStatus = async (ap: AppealSubmission) => {
    const next = ap.status === 'resolved' ? 'pending' : 'resolved';
    await updateAppealStatusAdmin(adminKey, ap.id, next);
    onRefreshAll(adminKey);
    notify(next === 'resolved' ? `ปิดคำร้อง ${ap.id} เรียบร้อยแล้ว` : `เปิดคำร้อง ${ap.id} อีกครั้ง`);
  };

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoggingIn(true);
    const res = await verifyAdminPasscode(adminKey.trim(), staffCodeInput.trim());
    setIsLoggingIn(false);
    if (!res.ok) {
      setAuthError(res.error || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      return;
    }
    const adminFlag = Boolean(res.isAdmin);
    // เก็บเฉพาะ Signed HMAC Session Token ในเบราว์เซอร์ (ไม่เก็บรหัสผ่านจริงเมื่อเซิร์ฟเวอร์ออก Token ให้)
    const sessionCredential = res.sessionToken || adminKey.trim();
    const newSession: StaffSession = {
      adminKey: sessionCredential,
      staffCode: res.staffCode || 'ADMIN',
      username: res.username || staffCodeInput.trim().toLowerCase(),
      fullName: res.fullName || 'ผู้ดูแลระบบหลัก',
      roleTitle: res.roleTitle || 'Head Organizer',
      isAdmin: adminFlag,
      canCheckIn: adminFlag,
      expiresAt: res.expiresAt,
    };
    saveStaffSession(newSession);
    setAdminKey(sessionCredential);
    setSession(newSession);
    setUnlocked(true);
    setActiveTab(adminFlag ? 'checkin' : 'teams');
    setEditableMatches(leagueMatches);
    setEditableKnockout(knockoutSlots);
    onRefreshAll(sessionCredential);
  };

  const handleLogout = () => {
    void logoutStaffSession(adminKey, session?.staffCode);
    setSession(null);
    setUnlocked(false);
    setAdminKey('');
    setStaffCodeInput('');
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draftConfig.scriptUrl.trim() && !isAllowedScriptUrl(draftConfig.scriptUrl)) {
      notify('URL ไม่ปลอดภัย — อนุญาตเฉพาะ https://script.google.com/macros/s/.../exec เท่านั้น');
      return;
    }
    const res = await saveConfigAdmin(adminKey, draftConfig);
    if (!res.ok) {
      notify(res.error || 'บันทึกการตั้งค่าไม่สำเร็จ');
      return;
    }
    onConfigChange(draftConfig);
    onRefreshAll(adminKey);
    notify('บันทึกการตั้งค่าลง Google Sheets เรียบร้อยแล้ว (มีผลกับผู้เข้าชมทุกคนทันที)');
  };

  const handleStatusUpdate = async (
    teamCode: string,
    status: VerificationStatus,
    group?: 'A' | 'B' | 'C' | 'D' | '',
    statusNote?: string,
    notifyEmail?: boolean
  ) => {
    const res = await updateTeamAdmin(adminKey, teamCode, {
      status,
      group,
      statusNote,
      notifyEmail,
    });
    onRefreshAll(adminKey);
    if (res.emailSent) {
      notify(`อัปเดตทีม ${teamCode} และส่งอีเมลแจ้งเตือนเรียบร้อยแล้ว`);
    } else if (res.emailError) {
      notify(`อัปเดตทีม ${teamCode} แล้ว (ยังส่งเมลไม่ได้: กรุณากดอนุญาตสิทธิ์ MailApp ใน Apps Script)`);
    } else {
      notify(`อัปเดตข้อมูลทีม ${teamCode} แล้ว`);
    }
  };

  const handleDeleteTeam = async (t: RegisteredTeam) => {
    const confirmed = window.confirm(
      `ยืนยันการลบทีม ${t.teamCode} (${t.teamName})?\nระบบจะลบข้อมูลออกจากชีตและย้ายโฟลเดอร์ Drive ลงถังขยะ`
    );
    if (!confirmed) return;
    const res = await deleteTeamAdmin(adminKey, t.teamCode);
    if (res.ok) {
      onRefreshAll(adminKey);
      notify(`ลบทีม ${t.teamCode} เรียบร้อยแล้ว`);
    } else {
      notify(res.error || 'ลบทีมไม่สำเร็จ');
    }
  };

  const handleBroadcastSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (teams.length === 0) return;
    setIsBroadcasting(true);
    setBroadcastResult(null);
    const res = await broadcastScheduleEmailAdmin(adminKey, broadcastSubject, broadcastMessage);
    setIsBroadcasting(false);
    if (!res.ok) {
      setBroadcastResult({ ok: false, text: res.error || 'ส่งอีเมลไม่สำเร็จ' });
      return;
    }
    if ((res.sentCount || 0) === 0 && res.lastError) {
      setBroadcastResult({
        ok: false,
        text: `ยังส่งอีเมลไม่ได้ (${res.lastError}) — กรุณากด Run initSetup ใน Apps Script เพื่ออนุญาตสิทธิ์ส่งอีเมล 1 ครั้ง`,
      });
      return;
    }
    setBroadcastResult({
      ok: true,
      text: `ส่งอีเมลแจ้งตารางแข่งขันสำเร็จ ${res.sentCount} ทีม${res.failedCount ? ` (ไม่สำเร็จ ${res.failedCount} ทีม)` : ''}`,
    });
    onRefreshAll(adminKey);
  };

  const handleAutoDrawGroups = async () => {
    const eligible = [...teams];
    for (let i = eligible.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
    }
    const groupLetters: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];
    const numGroups = Math.max(1, Math.min(4, Math.ceil(eligible.length / 3)));

    for (let i = 0; i < eligible.length; i++) {
      await updateTeamAdmin(adminKey, eligible[i].teamCode, { group: groupLetters[i % numGroups] });
    }
    onRefreshAll(adminKey);
    notify('สุ่มจับฉลากแบ่งกลุ่ม League เรียบร้อยแล้ว');
  };

  const getScoreDraft = (s: MissionRecordScore): MissionRecordScore => {
    return editableScores[s.teamCode] || s;
  };

  const setScoreField = (
    base: MissionRecordScore,
    field: keyof MissionRecordScore,
    val: number | null | boolean
  ) => {
    const curr = getScoreDraft(base);
    setEditableScores({ ...editableScores, [base.teamCode]: { ...curr, [field]: val } });
  };

  const saveSingleRecordScore = async (base: MissionRecordScore) => {
    const draft = getScoreDraft(base);
    await updateMissionRecordAdmin(adminKey, draft);
    onRefreshAll(adminKey);
    notify(`บันทึกคะแนนทีม ${base.teamName} เรียบร้อยแล้ว`);
  };

  const handleSaveArenaMatches = async () => {
    const computedMatches = editableMatches.map((m) => {
      if (m.scoreA === null || m.scoreB === null) {
        return { ...m, winnerId: null, status: 'scheduled' as const };
      }
      return {
        ...m,
        winnerId:
          m.scoreA === m.scoreB ? ('DRAW' as const) : m.scoreA > m.scoreB ? m.teamAId : m.teamBId,
        status: 'completed' as const,
      };
    });
    await saveArenaStateAdmin(adminKey, computedMatches, editableKnockout);
    onRefreshAll(adminKey);
    notify('บันทึกสายทัวร์นาเมนต์เรียบร้อยแล้ว');
  };

  if (!unlocked) {
    return (
      <div style={{ maxWidth: '27rem', marginInline: 'auto', paddingBlock: '2.5rem' }}>
        <div className="bento-card" style={{ padding: '2.35rem 2.15rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBlockEnd: '1.35rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <img src="./logos/edu-npu-logo.png" alt="" style={{ height: 32, width: 'auto' }} />
              <span className="brand-divider" aria-hidden="true" />
              <img src="./logos/ce-npu-logo.png" alt="" style={{ height: 32, width: 'auto' }} />
            </div>
            <span
              style={{
                width: 38,
                height: 38,
                borderRadius: 12,
                background: 'var(--brand-red-soft)',
                color: 'var(--brand-red)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <KeyRound size={18} aria-hidden="true" />
            </span>
          </div>

          <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.35rem' }}>
            ORGANIZER &amp; JUDGE ACCESS
          </span>
          <h1 style={{ margin: '0 0 0.45rem', fontSize: '1.45rem' }}>เข้าสู่ระบบจัดการแข่งขัน</h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBlockEnd: '1.5rem' }}>
            สำหรับอาจารย์และกรรมการสาขาวิชาคอมพิวเตอร์ศึกษา เพื่อตรวจเอกสารผู้สมัครและบันทึกคะแนนสด
          </p>

          <form onSubmit={handleLogin}>
            <div className="field-group">
              <label htmlFor="admin-staffCode" className="field-label">
                ชื่อผู้ใช้ (Username)
              </label>
              <input
                id="admin-staffCode"
                type="text"
                className="text-input mono"
                placeholder="กรอกชื่อผู้ใช้"
                value={staffCodeInput}
                onChange={(e) => setStaffCodeInput(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="admin-passcode" className="field-label">
                รหัสผ่าน (Password)
              </label>
              <input
                id="admin-passcode"
                type="password"
                className="text-input"
                placeholder="กรอกรหัสผ่าน"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                autoComplete="current-password"
                required
              />
              {authError && (
                <span className="field-error" role="alert">
                  {authError}
                </span>
              )}
            </div>
            <button type="submit" className="btn btn-dark" style={{ width: '100%', minBlockSize: '2.9rem' }} disabled={isLoggingIn}>
              {isLoggingIn ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบ'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div>
      <EditorialPageHeader
        indexCode="05"
        eyebrow="STAFF & JUDGE CONSOLE"
        title="จัดการการแข่งขันและผลคะแนน"
        subtitle={
          session
            ? isAdmin
              ? `แอดมิน: ${session.fullName} (@${session.username || session.staffCode}) • สิทธิ์พิเศษเช็คชื่อ & ยิงบาร์โค้ดทุกคน + จัดการระบบเต็มรูปแบบ`
              : `ทีมงาน: ${session.fullName} (@${session.username || session.staffCode}) • ${session.roleTitle}`
            : 'อนุมัติสถานะเอกสารทีม ออกบัตรสตาฟ และกรอกคะแนนสด'
        }
        actions={
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onRefreshAll(adminKey);
                notify('ซิงก์ข้อมูลล่าสุดแล้ว');
              }}
            >
              <RefreshCw size={15} aria-hidden="true" /> ซิงก์ข้อมูล
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
            >
              <LogOut size={15} aria-hidden="true" /> ออกจากระบบ
            </button>
          </div>
        }
      />

      {/* Staff Identity & Session Status Bar */}
      {session && (
        <div
          className="bento-card"
          style={{
            padding: '0.95rem 1.25rem',
            marginBlockEnd: '1.15rem',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            background: isAdmin
              ? 'linear-gradient(135deg, rgba(185,28,28,0.08), rgba(245,199,107,0.08))'
              : 'var(--lg-glass-recessed)',
            borderColor: isAdmin ? 'rgba(215,25,32,0.28)' : 'var(--lg-border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 14,
                background: isAdmin ? 'var(--brand-red)' : '#111318',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '0.95rem',
                flexShrink: 0,
              }}
            >
              <Shield size={19} aria-hidden="true" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <strong style={{ fontSize: '0.98rem' }}>{session.fullName}</strong>
                <span
                  className="mono"
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '0.18rem 0.6rem',
                    borderRadius: '999px',
                    background: isAdmin ? 'var(--brand-red)' : 'rgba(17,19,24,0.08)',
                    color: isAdmin ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {isAdmin ? 'ADMIN • FULL ACCESS' : 'STAFF'}
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                <span className="mono">@{session.username || session.staffCode}</span> • {session.roleTitle}
                {isAdmin && ' • มีสิทธิ์เช็คชื่อและยิงบาร์โค้ดสำหรับทุกคน'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            <span className="chip mono" style={{ fontSize: '0.74rem' }}>
              🔒 HMAC Token • Auto-Lock 30m
            </span>
            <span className="chip mono" style={{ fontSize: '0.74rem' }}>
              {dataSource === 'apps_script' ? '● ออนไลน์ Google Sheets' : '● โหมดในเครื่อง'}
            </span>
          </div>
        </div>
      )}

      {/* Executive Overview Metric Ribbon */}
      <div className="porcelain-metric-ribbon" style={{ marginBlockEnd: '1.5rem' }} role="region" aria-label="สรุปข้อมูลหลังบ้าน">
        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">ทีมสมัครทั้งหมด</span>
          <span className="porcelain-metric-val">{teams.length}</span>
          <span className="porcelain-metric-sub">
            {dataSource === 'apps_script' ? 'ซิงก์สด Google Sheets' : 'โหมดข้อมูลในเครื่อง'}
          </span>
        </div>
        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">ผ่านตรวจเอกสาร</span>
          <span className="porcelain-metric-val" style={{ color: 'var(--status-ok)' }}>{verifiedCount}</span>
          <span className="porcelain-metric-sub">พร้อมลงสนามแข่งขัน</span>
        </div>
        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">รอตรวจ / ขอแก้ไข</span>
          <span className="porcelain-metric-val" style={{ color: 'var(--status-warn)' }}>{pendingOrRevisionCount}</span>
          <span className="porcelain-metric-sub">ต้องตรวจสอบเอกสาร</span>
        </div>
        <div className="porcelain-metric-cell">
          <span className="porcelain-metric-label">โรงเรียนในระบบ</span>
          <span className="porcelain-metric-val">{schoolGroups.length}</span>
          <span className="porcelain-metric-sub">แยกโฟลเดอร์ Drive อัตโนมัติ</span>
        </div>
      </div>

      {toastMsg && (
        <div role="status" aria-live="polite" className="glass-toast">
          <CheckCircle2 size={18} style={{ color: 'var(--status-ok)', flexShrink: 0 }} aria-hidden="true" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div style={{ marginBlockEnd: '1.65rem' }}>
        <SlidingSegmentedControl
          ariaLabel="เมนูผู้ดูแลระบบ"
          value={activeTab}
          onChange={(next) => {
            if (next === 'scores') {
              setEditableMatches(leagueMatches);
              setEditableKnockout(knockoutSlots);
            }
            setActiveTab(next);
          }}
          options={[
            ...(isAdmin
              ? [
                  {
                    id: 'checkin' as AdminTab,
                    label: `เช็คชื่อ & บาร์โค้ด (${checkIns.length})`,
                    icon: <QrCode size={15} aria-hidden="true" />,
                  },
                ]
              : []),
            { id: 'teams', label: `รายชื่อทีม (${teams.length})`, icon: <Users size={15} aria-hidden="true" /> },
            { id: 'staff', label: `ทีมงาน & บัตร (${staffMembers.length})`, icon: <Shield size={15} aria-hidden="true" /> },
            { id: 'drive', label: `คลัง Drive (${schoolGroups.length} รร.)`, icon: <FolderOpen size={15} aria-hidden="true" /> },
            { id: 'scores', label: 'กรอกคะแนนสด', icon: <Trophy size={15} aria-hidden="true" /> },
            { id: 'appeals', label: `อุทธรณ์ (${appeals.length})` },
            ...(isAdmin
              ? [{ id: 'setup' as AdminTab, label: 'เชื่อมระบบ', icon: <Settings size={15} aria-hidden="true" /> }]
              : []),
          ]}
        />
      </div>

      {/* TAB 1: TEAMS */}
      <div hidden={activeTab !== 'teams'}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBlockEnd: '1rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', alignItems: 'center', flex: '1 1 20rem' }}>
            <div style={{ position: 'relative', minWidth: '14rem', flex: '1 1 14rem' }}>
              <Search size={15} aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '0.85rem', insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="search"
                className="text-input"
                style={{ minBlockSize: '2.35rem', paddingBlock: '0.35rem', paddingInlineStart: '2.3rem', fontSize: '0.86rem', borderRadius: '999px' }}
                placeholder="ค้นหาชื่อทีม, รหัส, โรงเรียน..."
                value={teamQuery}
                onChange={(e) => setTeamQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="กรองตามสถานะเอกสาร"
              className="select-input"
              style={{ minBlockSize: '2.35rem', padding: '0.35rem 0.85rem', width: 'auto', fontSize: '0.84rem', borderRadius: '999px' }}
              value={teamStatusFilter}
              onChange={(e) => setTeamStatusFilter(e.target.value as 'all' | VerificationStatus)}
            >
              <option value="all">ทุกสถานะ ({teams.length})</option>
              <option value="verified">ผ่านตรวจเอกสาร ({verifiedCount})</option>
              <option value="pending">รอตรวจสอบ</option>
              <option value="revision">ขอแก้ไขเอกสาร</option>
            </select>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportTeamsToCsv(filteredTeams)} disabled={filteredTeams.length === 0}>
              <Download size={14} aria-hidden="true" /> ส่งออก CSV
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openPrintableTeamSheet(filteredTeams)} disabled={filteredTeams.length === 0}>
              <Printer size={14} aria-hidden="true" /> พิมพ์ใบเซ็นชื่อ
            </button>
            <button type="button" className="btn btn-dark btn-sm" onClick={handleAutoDrawGroups} disabled={teams.length === 0}>
              <Shuffle size={14} aria-hidden="true" /> สุ่มแบ่งกลุ่ม League
            </button>
          </div>
        </div>

        <div className="table-scroll">
          <table className="standings-table">
            <thead>
              <tr>
                <th>รหัส / ทีม</th>
                <th>โรงเรียน &amp; ติดต่อ</th>
                <th>เอกสารแนบ</th>
                <th>กลุ่ม</th>
                <th>สถานะเอกสาร &amp; แจ้งเตือนทางเมล</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {filteredTeams.map((t) => {
                const draftNote = noteDrafts[t.teamCode] ?? (t.statusNote || '');
                return (
                <tr key={t.teamCode}>
                  <td>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--brand-red)', fontWeight: 700 }}>
                      {t.teamCode}
                    </div>
                    <div style={{ fontWeight: 700 }}>{t.teamName}</div>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t.robotName}</div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{t.school}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      โค้ช: {t.mentorName} ({t.memberCount} คน)
                    </div>
                    {t.primaryPhone && (
                      <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {t.primaryPhone} {t.email ? `• ${t.email}` : ''}
                      </div>
                    )}
                  </td>
                  <td>
                    {isSafeDriveUrl(t.driveFolderUrl) ? (
                      <a href={t.driveFolderUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                        <ExternalLink size={14} aria-hidden="true" /> เปิด Drive
                      </a>
                    ) : (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ไม่มีลิงก์</span>
                    )}
                  </td>
                  <td>
                    <select
                      aria-label={`เลือกกลุ่มทีม ${t.teamName}`}
                      className="select-input"
                      style={{ minBlockSize: '2.35rem', padding: '0.35rem 0.7rem', width: '6.8rem' }}
                      value={t.group || ''}
                      onChange={(e) =>
                        handleStatusUpdate(
                          t.teamCode,
                          t.status,
                          e.target.value as 'A' | 'B' | 'C' | 'D' | '',
                          draftNote,
                          false
                        )
                      }
                    >
                      <option value="">รอจับ</option>
                      <option value="A">Group A</option>
                      <option value="B">Group B</option>
                      <option value="C">Group C</option>
                      <option value="D">Group D</option>
                    </select>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', minWidth: '14rem' }}>
                      <select
                        aria-label={`สถานะทีม ${t.teamName}`}
                        className="select-input"
                        style={{ minBlockSize: '2.25rem', padding: '0.3rem 0.7rem' }}
                        value={t.status}
                        onChange={(e) =>
                          handleStatusUpdate(
                            t.teamCode,
                            e.target.value as VerificationStatus,
                            t.group,
                            draftNote,
                            true
                          )
                        }
                      >
                        <option value="pending">รอตรวจสอบ</option>
                        <option value="verified">ผ่านตรวจเอกสาร (ส่งเมลแจ้ง)</option>
                        <option value="revision">ขอแก้ไขเอกสาร (ส่งเมลแจ้ง)</option>
                      </select>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        <input
                          type="text"
                          className="text-input"
                          style={{ minBlockSize: '2rem', padding: '0.2rem 0.6rem', fontSize: '0.78rem' }}
                          placeholder="หมายเหตุ / สิ่งที่ต้องแก้ไข..."
                          value={draftNote}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [t.teamCode]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          title="บันทึกหมายเหตุและส่งอีเมลแจ้งทีม"
                          style={{ flexShrink: 0, paddingInline: '0.6rem' }}
                          onClick={() =>
                            handleStatusUpdate(t.teamCode, t.status, t.group, draftNote, true)
                          }
                        >
                          <Mail size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </td>
                  <td>
                    {isAdmin ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--status-danger)' }}
                        title={`ลบทีม ${t.teamCode}`}
                        onClick={() => handleDeleteTeam(t)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* TAB 1.5: QR CHECK-IN SCANNER (ADMIN EXCLUSIVE) */}
      <div hidden={activeTab !== 'checkin'}>
        {activeTab === 'checkin' && isAdmin && (
          <QrCheckInScanner
            adminKey={adminKey}
            checkIns={checkIns}
            teams={teams}
            staffMembers={staffMembers}
            onCheckedIn={() => onRefreshAll(adminKey)}
          />
        )}
      </div>

      {/* TAB 1.8: STAFF ROSTER & CRIMSON ID BADGES */}
      <div hidden={activeTab !== 'staff'}>
        {activeTab === 'staff' && (
          <StaffBadgeDeck
            adminKey={adminKey}
            isAdmin={isAdmin}
            staffMembers={staffMembers}
            onRefresh={() => onRefreshAll(adminKey)}
            onNotify={notify}
          />
        )}
      </div>

      {/* TAB 2: SCHOOL-GROUPED GOOGLE DRIVE DIRECTORY */}
      <div hidden={activeTab !== 'drive'}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', marginBlockEnd: '1.25rem' }}>
          <div style={{ position: 'relative', minWidth: '16rem', flex: '1 1 18rem', maxWidth: '28rem' }}>
            <Search size={15} aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '0.85rem', insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="search"
              className="text-input"
              style={{ minBlockSize: '2.35rem', paddingBlock: '0.35rem', paddingInlineStart: '2.3rem', fontSize: '0.86rem', borderRadius: '999px' }}
              placeholder="ค้นหาชื่อโรงเรียน หรือรหัสทีม..."
              value={driveQuery}
              onChange={(e) => setDriveQuery(e.target.value)}
            />
          </div>
          {isSafeDriveUrl(effectiveRootDriveUrl) ? (
            <a href={effectiveRootDriveUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
              <FolderOpen size={15} aria-hidden="true" /> เปิดโฟลเดอร์ Google Drive หลักทั้งหมด
            </a>
          ) : (
            <span className="chip">
              โครงสร้าง Drive: EDU_ZERO_ERROR_เอกสารผู้สมัคร / รหัสทีม_ชื่อทีม
            </span>
          )}
        </div>

        {filteredSchools.length === 0 ? (
          <div className="bento-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem', color: 'var(--text-muted)' }}>
            ไม่พบข้อมูลโรงเรียนที่ค้นหา
          </div>
        ) : (
          <div className="bento-grid">
            {filteredSchools.map(([schoolName, schoolTeams]) => {
              const verifiedInSchool = schoolTeams.filter((x) => x.status === 'verified').length;
              return (
                <div key={schoolName} className="bento-card col-span-6" style={{ padding: '1.4rem 1.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBlockEnd: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{ width: 38, height: 38, borderRadius: 12, background: 'var(--brand-red-soft)', color: 'var(--brand-red)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <FolderOpen size={19} aria-hidden="true" />
                      </span>
                      <div>
                        <h3 style={{ fontSize: '1.05rem', margin: 0 }}>{schoolName}</h3>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {schoolTeams.length} ทีม • ผ่านเอกสารแล้ว {verifiedInSchool}/{schoolTeams.length}
                        </span>
                      </div>
                    </div>
                    <span className="chip mono">{schoolTeams[0]?.province || 'นครพนม'}</span>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {schoolTeams.map((t) => (
                      <div
                        key={t.teamCode}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.65rem',
                          padding: '0.65rem 0.85rem',
                          borderRadius: 14,
                          background: 'var(--lg-glass-recessed)',
                          border: '1px solid var(--lg-border-subtle)',
                        }}
                      >
                        <div style={{ minInlineSize: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--brand-red)' }}>
                              {t.teamCode}
                            </span>
                            <strong style={{ fontSize: '0.88rem' }}>{t.teamName}</strong>
                          </div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                            โค้ช: {t.mentorName} • หุ่นยนต์: {t.robotName}
                          </div>
                        </div>
                        {isSafeDriveUrl(t.driveFolderUrl) ? (
                          <a href={t.driveFolderUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm" style={{ flexShrink: 0 }}>
                            <ExternalLink size={13} aria-hidden="true" /> เปิดไฟล์
                          </a>
                        ) : (
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', flexShrink: 0 }}>รอลิงก์ Drive</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TAB 3: SCORES */}
      <div hidden={activeTab !== 'scores'}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="bento-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', margin: '0 0 0.25rem' }}>
                  บันทึกคะแนนภารกิจ 2 รอบ &amp; อันดับสด (Record Game)
                </h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>
                  กรอกคะแนนและเวลา (วินาที) ระบบจะจัดอันดับและอัปเดตหน้า Podium ให้อัตโนมัติ
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={14} aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '0.75rem', insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="search"
                    className="text-input"
                    style={{ minBlockSize: '2.25rem', paddingBlock: '0.3rem', paddingInlineStart: '2.1rem', width: '13rem', fontSize: '0.84rem', borderRadius: '999px' }}
                    placeholder="ค้นหาทีม..."
                    value={scoreQuery}
                    onChange={(e) => setScoreQuery(e.target.value)}
                  />
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => exportScoresToCsv(recordScores)} disabled={recordScores.length === 0}>
                  <Download size={14} aria-hidden="true" /> ส่งออกอันดับ CSV
                </button>
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="standings-table">
                <thead>
                  <tr>
                    <th>อันดับ</th>
                    <th>ทีม</th>
                    <th>รอบ 1 (แต้ม)</th>
                    <th>รอบ 1 (วิ)</th>
                    <th>รอบ 2 (แต้ม)</th>
                    <th>รอบ 2 (วิ)</th>
                    <th>สูงสุด</th>
                    <th>DQ</th>
                    <th>บันทึก</th>
                  </tr>
                </thead>
                <tbody>
                  {rankedScores.map((s) => {
                    const d = getScoreDraft(s);
                    return (
                      <tr key={s.teamCode}>
                        <td>
                          <span
                            className="mono"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              minWidth: 28,
                              height: 28,
                              borderRadius: 9,
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              background:
                                s.liveRank === 1
                                  ? 'var(--brand-red)'
                                  : s.liveRank === 2 || s.liveRank === 3
                                  ? 'var(--brand-red-soft)'
                                  : 'var(--lg-glass-recessed)',
                              color:
                                s.liveRank === 1
                                  ? '#ffffff'
                                  : s.liveRank === 2 || s.liveRank === 3
                                  ? 'var(--brand-red)'
                                  : 'var(--text-muted)',
                            }}
                          >
                            {s.liveRank ? `#${s.liveRank}` : 'DQ'}
                          </span>
                        </td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{s.teamName}</div>
                          <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {s.teamCode} • {s.school}
                          </div>
                        </td>
                        <td>
                          <input
                            type="number"
                            className="text-input mono"
                            style={{ width: '5.5rem', minBlockSize: '2.35rem', padding: '0.3rem 0.6rem' }}
                            value={d.round1Score ?? ''}
                            onChange={(e) => setScoreField(s, 'round1Score', e.target.value === '' ? null : Number(e.target.value))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="text-input mono"
                            style={{ width: '5.5rem', minBlockSize: '2.35rem', padding: '0.3rem 0.6rem' }}
                            value={d.round1TimeSec ?? ''}
                            onChange={(e) => setScoreField(s, 'round1TimeSec', e.target.value === '' ? null : Number(e.target.value))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="text-input mono"
                            style={{ width: '5.5rem', minBlockSize: '2.35rem', padding: '0.3rem 0.6rem' }}
                            value={d.round2Score ?? ''}
                            onChange={(e) => setScoreField(s, 'round2Score', e.target.value === '' ? null : Number(e.target.value))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="text-input mono"
                            style={{ width: '5.5rem', minBlockSize: '2.35rem', padding: '0.3rem 0.6rem' }}
                            value={d.round2TimeSec ?? ''}
                            onChange={(e) => setScoreField(s, 'round2TimeSec', e.target.value === '' ? null : Number(e.target.value))}
                          />
                        </td>
                        <td>
                          <strong className="mono" style={{ color: 'var(--brand-red)', fontSize: '0.92rem' }}>
                            {Math.max(d.round1Score ?? 0, d.round2Score ?? 0)}
                          </strong>
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`DQ ${s.teamName}`}
                            checked={Boolean(d.disqualified)}
                            onChange={(e) => setScoreField(s, 'disqualified', e.target.checked)}
                          />
                        </td>
                        <td>
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => saveSingleRecordScore(s)}>
                            <Save size={14} aria-hidden="true" /> บันทึก
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bento-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '1rem' }}>
              <h2 style={{ fontSize: '1.2rem', margin: 0 }}>อัปเดตสายทัวร์นาเมนต์ (Knockout)</h2>
              <button type="button" className="btn btn-dark btn-sm" onClick={handleSaveArenaMatches}>
                <Save size={14} aria-hidden="true" /> บันทึกสายทัวร์นาเมนต์
              </button>
            </div>
            <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(17.5rem, 1fr))' }}>
              {editableKnockout.map((slot, idx) => (
                <div key={slot.id} style={{ padding: '1rem', borderRadius: '18px', background: 'var(--lg-glass-recessed)', border: '1px solid var(--lg-border-subtle)' }}>
                  <div className="mono" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 8 }}>
                    {slot.label}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 5rem', gap: 6, marginBottom: 6 }}>
                    <input
                      type="text"
                      className="text-input"
                      style={{ minBlockSize: '2.35rem', padding: '0.35rem 0.7rem' }}
                      value={slot.teamAName}
                      onChange={(e) => {
                        const next = [...editableKnockout];
                        next[idx] = { ...slot, teamAName: e.target.value };
                        setEditableKnockout(next);
                      }}
                    />
                    <input
                      type="number"
                      className="text-input mono"
                      style={{ minBlockSize: '2.35rem', padding: '0.35rem 0.5rem' }}
                      placeholder="แต้ม"
                      value={slot.scoreA ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        const sb = slot.scoreB;
                        const winnerSide = val !== null && sb !== null && val !== sb ? (val > sb ? 'A' : 'B') : null;
                        const next = [...editableKnockout];
                        next[idx] = { ...slot, scoreA: val, winnerSide };
                        setEditableKnockout(next);
                      }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 5rem', gap: 6 }}>
                    <input
                      type="text"
                      className="text-input"
                      style={{ minBlockSize: '2.35rem', padding: '0.35rem 0.7rem' }}
                      value={slot.teamBName}
                      onChange={(e) => {
                        const next = [...editableKnockout];
                        next[idx] = { ...slot, teamBName: e.target.value };
                        setEditableKnockout(next);
                      }}
                    />
                    <input
                      type="number"
                      className="text-input mono"
                      style={{ minBlockSize: '2.35rem', padding: '0.35rem 0.5rem' }}
                      placeholder="แต้ม"
                      value={slot.scoreB ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        const sa = slot.scoreA;
                        const winnerSide = sa !== null && val !== null && sa !== val ? (sa > val ? 'A' : 'B') : null;
                        const next = [...editableKnockout];
                        next[idx] = { ...slot, scoreB: val, winnerSide };
                        setEditableKnockout(next);
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Broadcast Schedule & Scoreboard Update Email (Admin Only) */}
          {isAdmin && (
          <form className="bento-card" onSubmit={handleBroadcastSchedule}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1rem' }}>
              <div>
                <h2 style={{ fontSize: '1.2rem', margin: '0 0 0.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Mail size={19} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
                  ส่งอีเมลแจ้งเตือนอัปเดตตารางแข่งขันให้ทุกทีม
                </h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                  ระบบจะส่งอีเมลแจ้งทุกทีม ({teams.length} ทีม) พร้อมระบุสายกลุ่มของแต่ละทีมและลิงก์หน้าตารางคะแนนสด
                </p>
              </div>
              {emailQuota !== null && (
                <span className="chip mono">
                  โควตาเมลคงเหลือวันนี้: {emailQuota} ฉบับ
                </span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="broadcast-subject" className="field-label">หัวข้ออีเมลประกาศ</label>
              <input
                id="broadcast-subject"
                type="text"
                className="text-input"
                value={broadcastSubject}
                onChange={(e) => setBroadcastSubject(e.target.value)}
                required
              />
            </div>

            <div className="field-group">
              <label htmlFor="broadcast-msg" className="field-label">รายละเอียดการอัปเดตตารางแข่งขัน</label>
              <textarea
                id="broadcast-msg"
                className="text-input"
                rows={3}
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                required
              />
            </div>

            {broadcastResult && (
              <div
                role="status"
                style={{
                  marginBlockEnd: '0.9rem',
                  padding: '0.7rem 0.95rem',
                  borderRadius: 12,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  background: broadcastResult.ok ? 'var(--status-ok-bg)' : 'var(--status-danger-bg)',
                  color: broadcastResult.ok ? 'var(--status-ok)' : 'var(--status-danger)',
                }}
              >
                {broadcastResult.text}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isBroadcasting || teams.length === 0}
            >
              <Send size={15} aria-hidden="true" />
              {isBroadcasting ? 'กำลังส่งอีเมลแจ้งทุกทีม...' : `ส่งอีเมลแจ้งเตือนทั้ง ${teams.length} ทีม`}
            </button>
          </form>
          )}
        </div>
      </div>

      {/* TAB 3: APPEALS */}
      <div hidden={activeTab !== 'appeals'}>
        {appeals.length === 0 ? (
          <div className="bento-card" style={{ textAlign: 'center', padding: '3rem 1.5rem', color: 'var(--text-muted)' }}>
            ยังไม่มีคำร้องอุทธรณ์ผลการแข่งขัน
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {appeals.map((ap) => (
              <div key={ap.id} className="bento-card" style={{ padding: '1.25rem 1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong className="mono" style={{ color: 'var(--brand-red)' }}>
                      {ap.id} • {ap.teamName} ({ap.teamCode})
                    </strong>
                    <span className={`status-pill ${ap.status === 'resolved' ? 'status-verified' : 'status-pending'}`}>
                      {ap.status === 'resolved' ? 'พิจารณาแล้ว' : 'รอพิจารณา'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {ap.matchRef} • โทร: {ap.contactPhone}
                    </span>
                    <button
                      type="button"
                      className={`btn btn-sm ${ap.status === 'resolved' ? 'btn-secondary' : 'btn-dark'}`}
                      onClick={() => handleToggleAppealStatus(ap)}
                    >
                      <CheckCircle2 size={14} aria-hidden="true" />
                      {ap.status === 'resolved' ? 'เปิดใหม่' : 'พิจารณาแล้ว'}
                    </button>
                  </div>
                </div>
                <p style={{ margin: 0 }}>{ap.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TAB 4: GOOGLE SHEETS & APPS SCRIPT SETUP */}
      <div hidden={activeTab !== 'setup'}>
        <div className="bento-grid">
          <form className="bento-card col-span-6" onSubmit={handleSaveConfig}>
            <h2 style={{ fontSize: '1.2rem', marginBlockEnd: '1rem' }}>
              ตั้งค่าระบบและลิงก์ Apps Script
            </h2>
            <div className="field-group">
              <label htmlFor="cfg-scriptUrl" className="field-label">
                Google Apps Script Web App URL
              </label>
              <input
                id="cfg-scriptUrl"
                type="url"
                className="text-input mono"
                style={{ fontSize: '0.86rem' }}
                placeholder="https://script.google.com/macros/s/.../exec"
                value={draftConfig.scriptUrl}
                onChange={(e) => setDraftConfig({ ...draftConfig, scriptUrl: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={draftConfig.registrationOpen}
                  onChange={(e) => setDraftConfig({ ...draftConfig, registrationOpen: e.target.checked })}
                />
                <span style={{ fontWeight: 600 }}>เปิดรับสมัครทีมบนหน้าเว็บไซต์</span>
              </label>
            </div>

            <div className="field-group">
              <label htmlFor="cfg-deadline" className="field-label">ข้อความช่วงเวลารับสมัคร</label>
              <input
                id="cfg-deadline"
                type="text"
                className="text-input"
                value={draftConfig.deadlineText}
                onChange={(e) => setDraftConfig({ ...draftConfig, deadlineText: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label htmlFor="cfg-venue" className="field-label">สถานที่จัดงาน</label>
              <input
                id="cfg-venue"
                type="text"
                className="text-input"
                value={draftConfig.venueText}
                onChange={(e) => setDraftConfig({ ...draftConfig, venueText: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', alignItems: 'center' }}>
              <button type="submit" className="btn btn-primary">
                <Save size={16} aria-hidden="true" /> บันทึกการตั้งค่า
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleTestConnection}
                disabled={connStatus.testing}
              >
                <Wifi size={16} aria-hidden="true" />
                {connStatus.testing ? 'กำลังทดสอบ...' : 'ทดสอบการเชื่อมต่อ'}
              </button>
            </div>
            {connStatus.message && (
              <div
                style={{
                  marginBlockStart: '0.85rem',
                  padding: '0.65rem 0.9rem',
                  borderRadius: 12,
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  background: connStatus.ok ? 'var(--status-ok-bg)' : 'var(--status-danger-bg)',
                  color: connStatus.ok ? 'var(--status-ok)' : 'var(--status-danger)',
                }}
              >
                {connStatus.message}
              </div>
            )}

          </form>

          <div className="bento-card bento-card-dark col-span-6">
            <span className="bento-eyebrow">2-MINUTE SETUP GUIDE</span>
            <h2 style={{ fontSize: '1.2rem', marginBlockEnd: '1rem' }}>
              วิธีเชื่อมเข้า Google Sheets ของ Google Form เดิม
            </h2>
            <ol style={{ paddingInlineStart: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              <li>
                เปิด{' '}
                <a href={GOOGLE_FORM_SHORT_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand-red)', fontWeight: 600 }}>
                  Google Form ใบสมัครตัวเดิม
                </a>{' '}
                → แท็บ <strong>การตอบกลับ (Responses)</strong> → กด <strong>ลิงก์ไปยังชีต (Link to Sheets)</strong>
              </li>
              <li>
                ในไฟล์ Google Sheets เลือกเมนู <strong>ส่วนขยาย (Extensions) → Apps Script</strong>
              </li>
              <li>
                คัดลอกโค้ดทั้งหมดจาก <code className="mono" style={{ color: 'var(--brand-red)', fontWeight: 600 }}>google-apps-script/Code.gs</code> ไปวางแทนที่แล้วกด Save
              </li>
              <li>
                กด <strong>Deploy → New deployment</strong> เลือก <strong>Web app</strong> • Execute as: <strong>Me</strong> • Who has access: <strong>Anyone</strong>
              </li>
              <li>
                นำ Web App URL มาวางในช่องซ้ายมือ (หรือ <code className="mono" style={{ color: 'var(--brand-red)', fontWeight: 600 }}>.env</code>) เพื่อเปิดระบบอัปโหลดเข้า Drive และซิงก์คะแนนสดทันที
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
