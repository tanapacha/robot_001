import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  CheckCircle2,
  Download,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { BadgeRole, CheckInRecord, RegisteredTeam, StaffMember } from '../types';
import {
  checkInBadgeAdmin,
  exportCheckInsToCsv,
  uncheckInBadgeAdmin,
} from '../services/competitionService';

interface QrCheckInScannerProps {
  adminKey: string;
  checkIns: CheckInRecord[];
  teams: RegisteredTeam[];
  staffMembers: StaffMember[];
  onCheckedIn: () => void;
}

interface RosterPerson {
  badgeCode: string;
  role: BadgeRole;
  personName: string;
  subtitle: string;
  groupName: string;
  school: string;
}

function playBeep(success: boolean) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 960 : 320;
    gain.gain.value = 0.09;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.13 : 0.24));
  } catch {
    // ignore audio errors
  }
}

export const QrCheckInScanner: React.FC<QrCheckInScannerProps> = ({
  adminKey,
  checkIns,
  teams,
  staffMembers,
  onCheckedIn,
}) => {
  const [barcodeInput, setBarcodeInput] = useState('');
  const [autoFocus, setAutoFocus] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const [busyCode, setBusyCode] = useState('');
  const [query, setQuery] = useState('');
  const [rosterQuery, setRosterQuery] = useState('');
  const [rosterFilter, setRosterFilter] = useState<'all' | 'pending' | 'staff' | 'student' | 'mentor'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'mentor' | 'staff'>('all');
  const [lastResult, setLastResult] = useState<{
    status: 'ok' | 'duplicate' | 'error';
    message: string;
    record?: CheckInRecord;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const scanBufferRef = useRef('');
  const lastKeyTimeRef = useRef(0);

  const focusBarcodeInput = useCallback(() => {
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  }, []);

  // Auto-focus barcode input immediately when opening Check-In tab
  useEffect(() => {
    if (autoFocus) focusBarcodeInput();
  }, [autoFocus, focusBarcodeInput]);

  const submitBadgeCode = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code || busyRef.current) return;
      if (!/^(CE70-\d+-(S[1-4]|T1)|STF-\d+)$/.test(code)) {
        playBeep(false);
        setLastResult({
          status: 'error',
          message: `รูปแบบรหัสบาร์โค้ดไม่ถูกต้อง (${code.slice(0, 24)}) — รองรับเฉพาะ CE70-XXX-S1..S4, T1 และ STF-XXX`,
        });
        if (autoFocus) focusBarcodeInput();
        return;
      }
      busyRef.current = true;
      setIsChecking(true);
      setBusyCode(code);

      const res = await checkInBadgeAdmin(adminKey, code);
      setIsChecking(false);
      setBusyCode('');
      busyRef.current = false;

      if (!res.ok || !res.record) {
        playBeep(false);
        setLastResult({
          status: 'error',
          message: res.error || `ไม่พบรหัสบาร์โค้ด ${code}`,
        });
        if (autoFocus) focusBarcodeInput();
        return;
      }

      playBeep(true);
      if (res.alreadyCheckedIn) {
        const timeStr = res.record.checkedInAt
          ? new Date(res.record.checkedInAt).toLocaleTimeString('th-TH', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : '';
        setLastResult({
          status: 'duplicate',
          message: `เช็คชื่อไปแล้วเมื่อ ${timeStr} น.`,
          record: res.record,
        });
      } else {
        setLastResult({
          status: 'ok',
          message: 'เช็คชื่อรายงานตัวสำเร็จ!',
          record: res.record,
        });
        onCheckedIn();
      }
      if (autoFocus) focusBarcodeInput();
    },
    [adminKey, autoFocus, focusBarcodeInput, onCheckedIn]
  );

  // Global Plug-and-Play Barcode Gun Listener (USB / 2.4GHz / Bluetooth HID)
  // ทำงานได้ทันทีแม้ไม่ได้คลิกโฟกัสที่ช่องกรอก (ยกเว้นขณะพิมพ์ในช่องค้นหาอื่น)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isBarcodeInput = target === inputRef.current;
      const isOtherInput =
        target &&
        !isBarcodeInput &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (isOtherInput || isBarcodeInput) return;

      const now = Date.now();
      if (now - lastKeyTimeRef.current > 180) {
        scanBufferRef.current = '';
      }
      lastKeyTimeRef.current = now;

      if (e.key === 'Enter') {
        const scanned = scanBufferRef.current.trim();
        scanBufferRef.current = '';
        if (scanned.length >= 5) {
          e.preventDefault();
          submitBadgeCode(scanned);
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        scanBufferRef.current += e.key;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitBadgeCode]);

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    const code = barcodeInput.trim();
    setBarcodeInput('');
    await submitBadgeCode(code);
  };

  const handleUncheckIn = async (badgeCode: string) => {
    setBusyCode(badgeCode);
    const res = await uncheckInBadgeAdmin(adminKey, badgeCode);
    setBusyCode('');
    if (res.ok) {
      onCheckedIn();
    } else {
      setLastResult({
        status: 'error',
        message: res.error || `ยกเลิกเช็คชื่อ ${badgeCode} ไม่สำเร็จ`,
      });
    }
  };

  const checkedInMap = useMemo(() => {
    const m = new Map<string, CheckInRecord>();
    checkIns.forEach((c) => m.set(c.badgeCode.toUpperCase(), c));
    return m;
  }, [checkIns]);

  const allRosterPeople = useMemo<RosterPerson[]>(() => {
    const list: RosterPerson[] = [];
    // 1. ทีมงาน / สตาฟทั้งหมด
    staffMembers.forEach((s) => {
      list.push({
        badgeCode: s.staffCode.toUpperCase(),
        role: 'staff',
        personName: s.fullName,
        subtitle: s.roleTitle,
        groupName: 'ทีมงานจัดการแข่งขัน',
        school: s.username ? `@${s.username}` : 'CE-NPU Staff',
      });
    });
    // 2. อาจารย์ผู้ควบคุมทีม + นักเรียน/นักศึกษาทุกทีม
    teams.forEach((t) => {
      if (t.mentorName) {
        list.push({
          badgeCode: `${t.teamCode.toUpperCase()}-T1`,
          role: 'mentor',
          personName: t.mentorName,
          subtitle: 'อาจารย์ผู้ควบคุมทีม',
          groupName: t.teamName,
          school: t.school,
        });
      }
      const members = t.members && t.members.length > 0 ? t.members : t.badgeMembers || [];
      members.forEach((m, idx) => {
        if (!m?.fullName?.trim()) return;
        list.push({
          badgeCode: `${t.teamCode.toUpperCase()}-S${idx + 1}`,
          role: 'student',
          personName: m.fullName,
          subtitle: m.grade || 'นักเรียน/นักศึกษา',
          groupName: t.teamName,
          school: t.school,
        });
      });
    });
    return list;
  }, [staffMembers, teams]);

  const filteredRoster = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    return allRosterPeople.filter((p) => {
      const isDone = checkedInMap.has(p.badgeCode);
      if (rosterFilter === 'pending' && isDone) return false;
      if (rosterFilter === 'staff' && p.role !== 'staff') return false;
      if (rosterFilter === 'student' && p.role !== 'student') return false;
      if (rosterFilter === 'mentor' && p.role !== 'mentor') return false;
      if (!q) return true;
      return (
        p.badgeCode.toLowerCase().includes(q) ||
        p.personName.toLowerCase().includes(q) ||
        p.groupName.toLowerCase().includes(q) ||
        p.school.toLowerCase().includes(q)
      );
    });
  }, [allRosterPeople, checkedInMap, rosterQuery, rosterFilter]);

  const studentCheckIns = useMemo(
    () => checkIns.filter((c) => c.role === 'student').length,
    [checkIns]
  );
  const mentorCheckIns = useMemo(
    () => checkIns.filter((c) => c.role === 'mentor').length,
    [checkIns]
  );
  const staffCheckIns = useMemo(
    () => checkIns.filter((c) => c.role === 'staff').length,
    [checkIns]
  );

  const filteredCheckIns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...checkIns]
      .reverse()
      .filter((c) => {
        if (roleFilter !== 'all' && c.role !== roleFilter) return false;
        if (!q) return true;
        return (
          c.badgeCode.toLowerCase().includes(q) ||
          c.personName.toLowerCase().includes(q) ||
          c.teamName.toLowerCase().includes(q) ||
          c.school.toLowerCase().includes(q)
        );
      });
  }, [checkIns, query, roleFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Primary Barcode Gun Check-in Console */}
      <div className="bento-grid">
        <div className="bento-card col-span-7" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem', marginBlockEnd: '1rem' }}>
            <div>
              <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.2rem' }}>
                ADMIN EXCLUSIVE • UNIVERSAL BARCODE CHECK-IN
              </span>
              <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Barcode size={22} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
                ยิงบาร์โค้ดเช็คชื่อสำหรับทุกคน
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                เสียบเครื่องยิงบาร์โค้ด (USB / ไร้สาย / Bluetooth) แล้วยิงได้ทันที รองรับทั้งนักเรียน อาจารย์ และทีมงาน/สตาฟ
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span
                className="chip"
                style={{
                  background: 'var(--status-ok-bg)',
                  color: 'var(--status-ok)',
                  borderColor: 'transparent',
                  fontWeight: 700,
                }}
              >
                ● พร้อมรับสัญญาณเครื่องยิง
              </span>
              <label className="chip" style={{ cursor: 'pointer', userSelect: 'none' }}>
                <input
                  type="checkbox"
                  checked={autoFocus}
                  onChange={(e) => setAutoFocus(e.target.checked)}
                  style={{ marginInlineEnd: 6 }}
                />
                ล็อกโฟกัสอัตโนมัติ
              </label>
            </div>
          </div>

          <form onSubmit={handleBarcodeSubmit} style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <input
              ref={inputRef}
              type="text"
              className="text-input mono"
              style={{
                flex: '1 1 16rem',
                fontSize: '1.08rem',
                fontWeight: 700,
                letterSpacing: '0.04em',
                minBlockSize: '3.1rem',
              }}
              placeholder="พร้อมรับสัญญาณเครื่องยิงบาร์โค้ด... (CE70-001-S1, CE70-001-T1, STF-003)"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onBlur={() => {
                if (autoFocus && !query) {
                  // keep convenient click-to-focus without stealing focus from search
                }
              }}
              disabled={isChecking}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className="btn btn-primary"
              style={{ minBlockSize: '3.1rem', paddingInline: '1.4rem' }}
              disabled={isChecking || !barcodeInput.trim()}
            >
              {isChecking ? 'กำลังบันทึก...' : 'เช็คชื่อ'}
            </button>
          </form>

          {lastResult && (
            <div
              role="status"
              style={{
                marginTop: '1.1rem',
                padding: '1.15rem 1.25rem',
                borderRadius: '18px',
                background:
                  lastResult.status === 'error'
                    ? 'var(--status-danger-bg)'
                    : lastResult.record?.role === 'mentor'
                    ? '#111318'
                    : '#ffffff',
                color:
                  lastResult.status === 'error'
                    ? 'var(--status-danger)'
                    : lastResult.record?.role === 'mentor'
                    ? '#ffffff'
                    : '#111318',
                border:
                  lastResult.status === 'ok'
                    ? '2px solid var(--status-ok)'
                    : lastResult.status === 'duplicate'
                    ? '2px solid var(--status-warn)'
                    : '1px solid var(--status-danger)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: lastResult.record ? 8 : 0 }}>
                <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.96rem' }}>
                  <CheckCircle2 size={18} aria-hidden="true" />
                  {lastResult.message}
                </strong>
                {lastResult.record && (
                  <span
                    style={{
                      padding: '0.24rem 0.7rem',
                      borderRadius: '999px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      background:
                        lastResult.record.role === 'mentor'
                          ? '#f5c76b'
                          : lastResult.record.role === 'staff'
                          ? '#b91c1c'
                          : '#111318',
                      color: lastResult.record.role === 'mentor' ? '#111318' : '#ffffff',
                    }}
                  >
                    {lastResult.record.role === 'mentor'
                      ? 'บัตรสีดำ • อาจารย์'
                      : lastResult.record.role === 'staff'
                      ? 'บัตรสตาฟ • ทีมงาน'
                      : 'บัตรสีขาว • นักเรียน/นักศึกษา'}
                  </span>
                )}
              </div>
              {lastResult.record && (
                <div style={{ fontSize: '0.88rem', opacity: 0.92 }}>
                  <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>{lastResult.record.personName}</div>
                  <div>
                    {lastResult.record.teamName} (<span className="mono">{lastResult.record.badgeCode}</span>) • {lastResult.record.school}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Summary Counters */}
        <div className="bento-card col-span-5" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.85rem' }}>
          <div>
            <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.2rem' }}>
              LIVE ATTENDANCE
            </span>
            <h3 style={{ fontSize: '1.1rem', margin: 0 }}>สรุปยอดผู้รายงานตัวหน้างาน</h3>
            {allRosterPeople.length > 0 && (
              <div style={{ marginTop: '0.65rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  <span>ความคืบหน้าเช็คชื่อรวม</span>
                  <strong className="mono" style={{ color: 'var(--text-primary)' }}>
                    {checkIns.length} / {allRosterPeople.length} คน ({Math.round((checkIns.length / allRosterPeople.length) * 100)}%)
                  </strong>
                </div>
                <div style={{ height: 7, borderRadius: 999, background: 'var(--lg-glass-recessed)', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.min(100, Math.round((checkIns.length / allRosterPeople.length) * 100))}%`,
                      background: 'var(--brand-red)',
                      borderRadius: 999,
                      transition: 'width 280ms ease',
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.65rem' }}>
            <div style={{ padding: '0.85rem 1rem', borderRadius: 14, background: 'var(--lg-glass-recessed)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 600 }}>เช็คชื่อแล้วทั้งหมด</span>
              <span className="mono" style={{ fontSize: '1.45rem', fontWeight: 700 }}>{checkIns.length} คน</span>
            </div>

            <div style={{ padding: '0.85rem 1rem', borderRadius: 14, background: '#ffffff', color: '#111318', border: '1px solid rgba(17,19,24,0.14)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <User size={15} aria-hidden="true" /> นักเรียน / นักศึกษา (บัตรขาว)
              </span>
              <span className="mono" style={{ fontSize: '1.4rem', fontWeight: 700 }}>{studentCheckIns}</span>
            </div>

            <div style={{ padding: '0.85rem 1rem', borderRadius: 14, background: '#111318', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} style={{ color: '#f5c76b' }} aria-hidden="true" /> อาจารย์ผู้ควบคุม (บัตรดำ)
              </span>
              <span className="mono" style={{ fontSize: '1.4rem', fontWeight: 700, color: '#f5c76b' }}>{mentorCheckIns}</span>
            </div>

            <div style={{ padding: '0.85rem 1rem', borderRadius: 14, background: 'linear-gradient(135deg, #b91c1c, #7f1218)', color: '#ffffff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Shield size={15} style={{ color: '#fde68a' }} aria-hidden="true" /> ทีมงาน / สตาฟ ({staffMembers.length} คน)
              </span>
              <span className="mono" style={{ fontSize: '1.4rem', fontWeight: 700, color: '#fde68a' }}>{staffCheckIns}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
            onClick={focusBarcodeInput}
          >
            <Barcode size={15} aria-hidden="true" /> คลิกเพื่อโฟกัสช่องยิงบาร์โค้ด
          </button>
        </div>
      </div>

      {/* Quick Manual Check-In for Everyone (Staff + Mentors + Students) */}
      <div className="bento-card" style={{ padding: '1.35rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1rem' }}>
          <div>
            <span className="editorial-eyebrow" style={{ display: 'block', marginBlockEnd: '0.15rem' }}>
              QUICK CHECK-IN FOR EVERYONE
            </span>
            <h3 style={{ fontSize: '1.1rem', margin: 0, display: 'flex', alignItems: 'center', gap: 7 }}>
              <UserCheck size={18} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
              เช็คชื่อด่วนสำหรับทุกคน ({allRosterPeople.length} คนในระบบ)
            </h3>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{ position: 'relative', minWidth: '13rem' }}>
              <Search size={14} aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '0.8rem', insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="search"
                className="text-input"
                style={{ minBlockSize: '2.2rem', paddingBlock: '0.28rem', paddingInlineStart: '2.15rem', fontSize: '0.83rem', borderRadius: '999px' }}
                placeholder="ค้นหาชื่อ, รหัสบัตร, ทีม..."
                value={rosterQuery}
                onChange={(e) => setRosterQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="กรองรายชื่อเช็คชื่อด่วน"
              className="select-input"
              style={{ minBlockSize: '2.2rem', padding: '0.28rem 0.8rem', width: 'auto', fontSize: '0.83rem', borderRadius: '999px' }}
              value={rosterFilter}
              onChange={(e) =>
                setRosterFilter(e.target.value as 'all' | 'pending' | 'staff' | 'student' | 'mentor')
              }
            >
              <option value="all">ทุกคน ({allRosterPeople.length})</option>
              <option value="pending">ยังไม่เช็คชื่อ ({allRosterPeople.filter((p) => !checkedInMap.has(p.badgeCode)).length})</option>
              <option value="staff">ทีมงาน / สตาฟ ({staffMembers.length})</option>
              <option value="student">นักเรียน / นักศึกษา</option>
              <option value="mentor">อาจารย์ผู้ควบคุม</option>
            </select>
          </div>
        </div>

        <div className="table-scroll" style={{ maxHeight: '22rem', overflowY: 'auto' }}>
          <table className="standings-table">
            <thead>
              <tr>
                <th>รหัสบาร์โค้ด</th>
                <th>ประเภท</th>
                <th>ชื่อ-นามสกุล</th>
                <th>สังกัด / ทีม</th>
                <th style={{ textAlign: 'right' }}>เช็คชื่อ</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoster.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                    ไม่พบรายชื่อที่ตรงกับเงื่อนไข
                  </td>
                </tr>
              ) : (
                filteredRoster.map((p) => {
                  const doneRec = checkedInMap.get(p.badgeCode);
                  const isBusy = busyCode === p.badgeCode;
                  return (
                    <tr key={p.badgeCode}>
                      <td className="mono" style={{ fontWeight: 700, color: 'var(--brand-red)' }}>
                        {p.badgeCode}
                      </td>
                      <td>
                        {p.role === 'staff' ? (
                          <span className="chip" style={{ background: '#b91c1c', color: '#ffffff', border: 'none' }}>
                            <Shield size={12} aria-hidden="true" /> ทีมงาน/สตาฟ
                          </span>
                        ) : p.role === 'mentor' ? (
                          <span className="chip" style={{ background: '#111318', color: '#ffffff', border: '1px solid #2b2f3a' }}>
                            <ShieldCheck size={12} aria-hidden="true" /> อาจารย์
                          </span>
                        ) : (
                          <span className="chip" style={{ background: '#ffffff', color: '#111318', border: '1px solid rgba(17,19,24,0.16)' }}>
                            <User size={12} aria-hidden="true" /> นักเรียน
                          </span>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700 }}>{p.personName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{p.subtitle}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.groupName}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{p.school}</div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {doneRec ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span className="status-pill status-verified">เช็คชื่อแล้ว</span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              title="ยกเลิกเช็คชื่อ"
                              disabled={isBusy}
                              onClick={() => handleUncheckIn(p.badgeCode)}
                            >
                              <RotateCcw size={13} aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={isBusy}
                            onClick={() => submitBadgeCode(p.badgeCode)}
                          >
                            <CheckCircle2 size={14} aria-hidden="true" />
                            {isBusy ? 'กำลังบันทึก...' : 'เช็คชื่อ'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attendance List */}
      <div className="bento-card" style={{ padding: '1.35rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '1rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', flex: '1 1 18rem' }}>
            <div style={{ position: 'relative', minWidth: '13rem', flex: '1 1 13rem' }}>
              <Search size={14} aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '0.8rem', insetBlockStart: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="search"
                className="text-input"
                style={{ minBlockSize: '2.25rem', paddingBlock: '0.3rem', paddingInlineStart: '2.2rem', fontSize: '0.84rem', borderRadius: '999px' }}
                placeholder="ค้นหาชื่อ, รหัสบาร์โค้ด, ทีม, โรงเรียน..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="กรองตามประเภทบัตร"
              className="select-input"
              style={{ minBlockSize: '2.25rem', padding: '0.3rem 0.8rem', width: 'auto', fontSize: '0.84rem', borderRadius: '999px' }}
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | 'student' | 'mentor' | 'staff')}
            >
              <option value="all">ทุกประเภท ({checkIns.length})</option>
              <option value="staff">ทีมงาน / สตาฟ ({staffCheckIns})</option>
              <option value="student">นักเรียน/นักศึกษา • บัตรขาว ({studentCheckIns})</option>
              <option value="mentor">อาจารย์ • บัตรดำ ({mentorCheckIns})</option>
            </select>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => exportCheckInsToCsv(filteredCheckIns)}
            disabled={filteredCheckIns.length === 0}
          >
            <Download size={14} aria-hidden="true" /> ส่งออกรายชื่อเช็คชื่อ CSV
          </button>
        </div>

        {filteredCheckIns.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            ยังไม่มีรายการเช็คชื่อรายงานตัว
          </div>
        ) : (
          <div className="table-scroll">
            <table className="standings-table">
              <thead>
                <tr>
                  <th>รหัสบาร์โค้ด</th>
                  <th>ประเภทบัตร</th>
                  <th>ชื่อ-นามสกุล</th>
                  <th>ทีม / สถานศึกษา</th>
                  <th>เวลาเช็คชื่อ</th>
                  <th style={{ textAlign: 'right' }}>จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {filteredCheckIns.map((c) => (
                  <tr key={c.badgeCode}>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--brand-red)' }}>
                      {c.badgeCode}
                    </td>
                    <td>
                      {c.role === 'staff' ? (
                        <span
                          className="chip"
                          style={{ background: '#b91c1c', color: '#ffffff', border: 'none' }}
                        >
                          <Shield size={13} aria-hidden="true" />
                          ทีมงาน / สตาฟ
                        </span>
                      ) : c.role === 'mentor' ? (
                        <span
                          className="chip"
                          style={{ background: '#111318', color: '#ffffff', border: '1px solid #2b2f3a' }}
                        >
                          <ShieldCheck size={13} aria-hidden="true" />
                          อาจารย์ (ดำ)
                        </span>
                      ) : (
                        <span
                          className="chip"
                          style={{ background: '#ffffff', color: '#111318', border: '1px solid rgba(17,19,24,0.16)' }}
                        >
                          <User size={13} aria-hidden="true" />
                          นักเรียน/นักศึกษา (ขาว)
                        </span>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{c.personName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.grade}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{c.teamName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{c.school}</div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.82rem' }}>
                      {c.checkedInAt || '-'}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        title="ยกเลิกเช็คชื่อ"
                        disabled={busyCode === c.badgeCode}
                        onClick={() => handleUncheckIn(c.badgeCode)}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
