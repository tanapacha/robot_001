import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  CheckCircle2,
  Download,
  Search,
  ShieldCheck,
  User,
} from 'lucide-react';
import { CheckInRecord } from '../types';
import { checkInBadgeAdmin, exportCheckInsToCsv } from '../services/competitionService';

interface QrCheckInScannerProps {
  adminKey: string;
  checkIns: CheckInRecord[];
  onCheckedIn: () => void;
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
  onCheckedIn,
}) => {
  const [barcodeInput, setBarcodeInput] = useState('');
  const [autoFocus, setAutoFocus] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'mentor'>('all');
  const [lastResult, setLastResult] = useState<{
    status: 'ok' | 'duplicate' | 'error';
    message: string;
    record?: CheckInRecord;
  } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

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
      busyRef.current = true;
      setIsChecking(true);

      const res = await checkInBadgeAdmin(adminKey, code);
      setIsChecking(false);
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

  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!barcodeInput.trim()) return;
    const code = barcodeInput.trim();
    setBarcodeInput('');
    await submitBadgeCode(code);
  };

  const studentCheckIns = useMemo(
    () => checkIns.filter((c) => c.role === 'student').length,
    [checkIns]
  );
  const mentorCheckIns = useMemo(
    () => checkIns.filter((c) => c.role === 'mentor').length,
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
                BARCODE CHECK-IN STATION
              </span>
              <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <Barcode size={22} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
                ยิงบาร์โค้ดเช็คชื่อรายงานตัว
              </h2>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0 }}>
                เสียบเครื่องยิงบาร์โค้ด USB / ไร้สาย แล้วยิงที่บัตรนักเรียน (สีขาว) หรือบัตรอาจารย์ (สีดำ) ได้ทันที
              </p>
            </div>
            <label className="chip" style={{ cursor: 'pointer', userSelect: 'none' }}>
              <input
                type="checkbox"
                checked={autoFocus}
                onChange={(e) => setAutoFocus(e.target.checked)}
                style={{ marginInlineEnd: 6 }}
              />
              ล็อกโฟกัสช่องยิงอัตโนมัติ
            </label>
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
              placeholder="พร้อมรับสัญญาณเครื่องยิงบาร์โค้ด... (เช่น CE70-001-S1)"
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
                      background: lastResult.record.role === 'mentor' ? '#f5c76b' : '#111318',
                      color: lastResult.record.role === 'mentor' ? '#111318' : '#ffffff',
                    }}
                  >
                    {lastResult.record.role === 'mentor' ? 'บัตรสีดำ • อาจารย์' : 'บัตรสีขาว • นักเรียน/นักศึกษา'}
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
              onChange={(e) => setRoleFilter(e.target.value as 'all' | 'student' | 'mentor')}
            >
              <option value="all">ทุกประเภท ({checkIns.length})</option>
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
                </tr>
              </thead>
              <tbody>
                {filteredCheckIns.map((c) => (
                  <tr key={c.badgeCode}>
                    <td className="mono" style={{ fontWeight: 700, color: 'var(--brand-red)' }}>
                      {c.badgeCode}
                    </td>
                    <td>
                      {c.role === 'mentor' ? (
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
                      {c.checkedInAt ? new Date(c.checkedInAt).toLocaleString('th-TH') : '-'}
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
