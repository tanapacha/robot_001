import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  QrCode,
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
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = success ? 880 : 320;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (success ? 0.14 : 0.22));
  } catch {
    // ignore audio errors
  }
}

export const QrCheckInScanner: React.FC<QrCheckInScannerProps> = ({
  adminKey,
  checkIns,
  onCheckedIn,
}) => {
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'mentor'>('all');
  const [lastResult, setLastResult] = useState<{
    status: 'ok' | 'duplicate' | 'error';
    message: string;
    record?: CheckInRecord;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const busyRef = useRef(false);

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
          message: res.error || `ไม่พบรหัสบัตร ${code}`,
        });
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
    },
    [adminKey, onCheckedIn]
  );

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      setCameraError(
        `ไม่สามารถเปิดกล้องได้ (${String(err)}) — สามารถใช้ช่องกรอกรหัสบัตรหรือเครื่องยิงบาร์โค้ดด้านขวาแทนได้`
      );
      setCameraOn(false);
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Continuous QR frame scanning loop (~8 fps)
  useEffect(() => {
    if (!cameraOn) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.readyState < 2 || busyRef.current) return;
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (!w || !h) return;

      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      const imageData = ctx.getImageData(0, 0, w, h);
      const decoded = jsQR(imageData.data, w, h, { inversionAttempts: 'dontInvert' });
      if (decoded && decoded.data) {
        const code = decoded.data.trim().toUpperCase();
        const now = Date.now();
        if (
          code !== lastScannedRef.current.code ||
          now - lastScannedRef.current.time > 3000
        ) {
          lastScannedRef.current = { code, time: now };
          submitBadgeCode(code);
        }
      }
    }, 130);

    return () => window.clearInterval(timer);
  }, [cameraOn, submitBadgeCode]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const code = manualCode.trim();
    setManualCode('');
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
      {/* Scanner + Manual Check-in Grid */}
      <div className="bento-grid">
        {/* Camera Scanner */}
        <div className="bento-card col-span-6" style={{ padding: '1.35rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBlockEnd: '0.9rem' }}>
            <div>
              <h2 style={{ fontSize: '1.15rem', margin: '0 0 0.2rem' }}>
                สแกน QR Code จากบัตรประจำตัว
              </h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                ส่องกล้องไปที่ QR บนบัตรนักเรียน (สีขาว) หรือบัตรอาจารย์ (สีดำ)
              </p>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${cameraOn ? 'btn-secondary' : 'btn-primary'}`}
              onClick={cameraOn ? stopCamera : startCamera}
            >
              {cameraOn ? (
                <>
                  <CameraOff size={15} aria-hidden="true" /> ปิดกล้อง
                </>
              ) : (
                <>
                  <Camera size={15} aria-hidden="true" /> เปิดกล้องสแกน
                </>
              )}
            </button>
          </div>

          <div
            style={{
              position: 'relative',
              borderRadius: '16px',
              overflow: 'hidden',
              background: '#0f1116',
              minHeight: '14rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {cameraOn ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  style={{ width: '100%', maxHeight: '19rem', objectFit: 'cover', display: 'block' }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    width: 170,
                    height: 170,
                    border: '3px solid rgba(255,255,255,0.85)',
                    borderRadius: '18px',
                    boxShadow: '0 0 0 9999px rgba(0,0,0,0.32)',
                    pointerEvents: 'none',
                  }}
                />
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'rgba(255,255,255,0.72)', fontSize: '0.86rem' }}>
                <QrCode size={36} style={{ marginBottom: 8, opacity: 0.75 }} aria-hidden="true" />
                <div>กดปุ่ม "เปิดกล้องสแกน" เพื่อเริ่มสแกนบัตรหน้างาน</div>
              </div>
            )}
            <canvas ref={canvasRef} hidden />
          </div>

          {cameraError && (
            <div style={{ marginTop: 10, padding: '0.6rem 0.85rem', borderRadius: 12, background: 'var(--status-danger-bg)', color: 'var(--status-danger)', fontSize: '0.82rem' }}>
              {cameraError}
            </div>
          )}
        </div>

        {/* Manual / USB Scanner + Result */}
        <div className="bento-card col-span-6" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.15rem', margin: '0 0 0.2rem' }}>
              กรอกรหัสบัตร / เครื่องยิง QR (USB)
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0 0 0.9rem' }}>
              รองรับรหัสนักเรียน <code className="mono">CE70-001-S1</code> และอาจารย์ <code className="mono">CE70-001-T1</code>
            </p>

            <form onSubmit={handleManualSubmit} style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                className="text-input mono"
                placeholder="สแกนหรือพิมพ์ เช่น CE70-001-S1"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                disabled={isChecking}
              />
              <button type="submit" className="btn btn-dark" disabled={isChecking || !manualCode.trim()}>
                {isChecking ? 'กำลังบันทึก...' : 'เช็คชื่อ'}
              </button>
            </form>

            {lastResult && (
              <div
                role="status"
                style={{
                  marginTop: '1rem',
                  padding: '1rem 1.1rem',
                  borderRadius: '16px',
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: lastResult.record ? 6 : 0 }}>
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.92rem' }}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    {lastResult.message}
                  </strong>
                  {lastResult.record && (
                    <span
                      style={{
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        background: lastResult.record.role === 'mentor' ? '#f5c76b' : '#111318',
                        color: lastResult.record.role === 'mentor' ? '#111318' : '#ffffff',
                      }}
                    >
                      {lastResult.record.role === 'mentor' ? 'บัตรสีดำ • อาจารย์' : 'บัตรสีขาว • นักเรียน'}
                    </span>
                  )}
                </div>
                {lastResult.record && (
                  <div style={{ fontSize: '0.86rem', opacity: 0.9 }}>
                    <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{lastResult.record.personName}</div>
                    <div>
                      {lastResult.record.teamName} ({lastResult.record.badgeCode}) • {lastResult.record.school}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Mini summary counts */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.6rem' }}>
            <div style={{ padding: '0.75rem', borderRadius: 14, background: 'var(--lg-glass-recessed)', textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>เช็คชื่อแล้วทั้งหมด</div>
              <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700 }}>{checkIns.length}</div>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: 14, background: '#ffffff', color: '#111318', border: '1px solid rgba(17,19,24,0.12)', textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: '#64748b' }}>นักเรียน (ขาว)</div>
              <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700 }}>{studentCheckIns}</div>
            </div>
            <div style={{ padding: '0.75rem', borderRadius: 14, background: '#111318', color: '#ffffff', textAlign: 'center' }}>
              <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.7)' }}>อาจารย์ (ดำ)</div>
              <div className="mono" style={{ fontSize: '1.35rem', fontWeight: 700, color: '#f5c76b' }}>{mentorCheckIns}</div>
            </div>
          </div>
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
                placeholder="ค้นหาชื่อ, รหัสบัตร, ทีม, โรงเรียน..."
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
              <option value="student">นักเรียน • บัตรขาว ({studentCheckIns})</option>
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
                  <th>รหัสบัตร</th>
                  <th>ประเภทบัตร</th>
                  <th>ชื่อ-นามสกุล</th>
                  <th>ทีม / โรงเรียน</th>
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
                          นักเรียน (ขาว)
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
