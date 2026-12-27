import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  MailWarning,
  Plus,
  Send,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  CompetitionConfig,
  PageId,
  RegistrationPayload,
  TeamMemberInput,
  UploadedFilePayload,
} from '../types';
import {
  fileToBase64,
  formatMemberForGoogleForm,
  isRegistrationOpenNow,
  registerTeamSubmission,
} from '../services/competitionService';
import { validateUploadFile } from '../utils/security';
import { GOOGLE_FORM_SHORT_URL } from '../data/rulesData';
import { EditorialPageHeader } from '../components/EditorialPageHeader';
import { LineContactCard } from '../components/LineContactCard';
import { TeamPassTicket } from '../components/TeamPassTicket';
import { PersonBadgeDeck } from '../components/PersonBadgeDeck';

interface RegisterPageProps {
  onNavigate: (page: PageId) => void;
  onRegistered: () => void;
  config: CompetitionConfig;
}

const DRAFT_STORAGE_KEY = 'cenpu_robotics_form_draft_v1';

const EMPTY_MEMBER: TeamMemberInput = {
  fullName: '',
  age: '',
  grade: 'ม.5',
  emergencyPhone: '',
  medicalNote: 'ไม่มี',
};

const INITIAL_FORM: RegistrationPayload = {
  email: '',
  teamName: '',
  school: '',
  category: 'ระดับมัธยมศึกษาตอนปลาย (ม.ปลาย)',
  district: '',
  province: 'นครพนม',
  primaryPhone: '',
  lineId: '',
  members: [{ ...EMPTY_MEMBER }, { ...EMPTY_MEMBER }],
  mentorName: '',
  mentorPhone: '',
  mentorEmail: '',
  robotName: '',
  boardType: 'Arduino UNO R3',
  attachmentMode: 'upload',
  driveFolderUrl: '',
  uploadedFiles: [],
  consents: [false, false, false],
};

const FILE_CATEGORY_LABELS: Record<UploadedFilePayload['category'], string> = {
  id_card: 'บัตรนักเรียน/นักศึกษา',
  school_letter: 'ใบรับรองสถานภาพ/ปพ.7',
  robot_photo: 'เอกสารยืนยัน',
  other: 'เอกสารยืนยัน',
};

export const RegisterPage: React.FC<RegisterPageProps> = ({
  onNavigate,
  onRegistered,
  config,
}) => {
  const [step, setStep] = useState<number>(0);
  const [uploadLater, setUploadLater] = useState<boolean>(false);
  const [form, setForm] = useState<RegistrationPayload>(() => {
    try {
      // Remove any legacy draft stored in persistent localStorage to protect student PII on shared PCs
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<RegistrationPayload>;
        return {
          ...INITIAL_FORM,
          ...parsed,
          attachmentMode: 'upload',
          uploadedFiles: [],
          _hp: '',
        };
      }
    } catch {
      // ignore
    }
    return {
      ...INITIAL_FORM,
      attachmentMode: 'upload',
      _hp: '',
    };
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [receipt, setReceipt] = useState<{
    teamCode: string;
    teamName: string;
    school: string;
    robotName: string;
    email: string;
    driveFolderUrl: string;
    syncedVia: 'apps_script' | 'direct_google_form';
  } | null>(null);

  const stepHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    try {
      const { uploadedFiles: _omit, _hp: _omitHp, ...lightDraft } = form;
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(lightDraft));
    } catch {
      // ignore
    }
  }, [form]);

  const clearFieldError = (key: string) => {
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const validateStep = (targetStep: number): boolean => {
    const nextErrors: Record<string, string> = {};

    if (targetStep === 0) {
      if (!form.teamName.trim()) nextErrors.teamName = 'กรุณาระบุชื่อทีม';
      if (!form.school.trim()) nextErrors.school = 'กรุณาระบุชื่อโรงเรียนหรือสังกัด';
      if (!form.province.trim()) nextErrors.province = 'กรุณาระบุจังหวัด';
      if (!form.district.trim()) nextErrors.district = 'กรุณาระบุอำเภอ';
      if (!form.primaryPhone.trim()) nextErrors.primaryPhone = 'กรุณาระบุเบอร์โทรศัพท์ติดต่อหลัก';
      if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        nextErrors.email = 'กรุณาระบุอีเมลติดต่อที่ถูกต้อง';
      }
    }

    if (targetStep === 1) {
      if (!form.members[0]?.fullName.trim()) nextErrors.member0 = 'กรุณาระบุชื่อ-นามสกุล สมาชิกคนที่ 1';
      const age0 = Number(form.members[0]?.age);
      if (!form.members[0]?.age?.trim() || Number.isNaN(age0) || age0 < 15 || age0 > 20) {
        nextErrors.member0Age = 'ระบุอายุระหว่าง 15–20 ปีตามเกณฑ์กติกา';
      }
      if (!form.members[0]?.emergencyPhone.trim()) nextErrors.member0Phone = 'กรุณาระบุเบอร์ฉุกเฉิน สมาชิกคนที่ 1';

      form.members.slice(1).forEach((m, offset) => {
        const idx = offset + 1;
        if (m.fullName.trim()) {
          const age = Number(m.age);
          if (!m.age?.trim() || Number.isNaN(age) || age < 15 || age > 20) {
            nextErrors[`member${idx}Age`] = `ระบุอายุสมาชิกคนที่ ${idx + 1} (15–20 ปี)`;
          }
          if (!m.emergencyPhone.trim()) {
            nextErrors[`member${idx}Phone`] = `กรุณาระบุเบอร์ฉุกเฉิน สมาชิกคนที่ ${idx + 1}`;
          }
        }
      });

      if (!form.mentorName.trim()) {
        nextErrors.mentorName = 'กรุณาระบุชื่อ-นามสกุล อาจารย์ผู้ควบคุมทีม (บังคับต้องมีผู้ควบคุมทีม)';
      }
      if (!form.mentorPhone.trim()) {
        nextErrors.mentorPhone = 'กรุณาระบุเบอร์โทรศัพท์ผู้ควบคุมทีม';
      }
    }

    if (targetStep === 2) {
      if (!form.robotName.trim()) nextErrors.robotName = 'กรุณาตั้งชื่อหุ่นยนต์ประจำทีม';
    }

    if (targetStep === 3) {
      if (!uploadLater && (!form.uploadedFiles || form.uploadedFiles.length === 0)) {
        nextErrors.uploadedFiles =
          'กรุณาแนบเอกสารอย่างน้อย 1 ไฟล์ หรือติ๊ก "ส่งเอกสารเพิ่มเติมภายหลังด้วยรหัสทีม"';
      }

      if (!form.consents[0] || !form.consents[1] || !form.consents[2]) {
        nextErrors.consents = 'กรุณาติ๊กยอมรับเงื่อนไขความปลอดภัยและคำรับรองครบทั้ง 3 ข้อ';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const goNext = () => {
    if (validateStep(step)) {
      setStep((s) => Math.min(3, s + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => stepHeadingRef.current?.focus(), 80);
    }
  };

  const goPrev = () => {
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => stepHeadingRef.current?.focus(), 80);
  };

  const updateMember = (idx: number, field: keyof TeamMemberInput, value: string) => {
    setForm((prev) => {
      const next = [...prev.members];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, members: next };
    });
    clearFieldError(`member${idx}`);
    clearFieldError(`member${idx}Age`);
    clearFieldError(`member${idx}Phone`);
  };

  const addMemberSlot = () => {
    if (form.members.length < 4) {
      setForm((prev) => ({ ...prev, members: [...prev.members, { ...EMPTY_MEMBER }] }));
    }
  };

  const removeMemberSlot = (idx: number) => {
    if (form.members.length > 1 && idx >= 1) {
      setForm((prev) => ({ ...prev, members: prev.members.filter((_, i) => i !== idx) }));
    }
  };

  const handleFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    category: UploadedFilePayload['category']
  ) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    clearFieldError('uploadedFiles');

    const converted: UploadedFilePayload[] = [];
    let runningCount = (form.uploadedFiles || []).length;
    let runningBytes = (form.uploadedFiles || []).reduce((acc, f) => acc + (f.size || 0), 0);
    for (const file of files) {
      const check = await validateUploadFile(file, runningCount, runningBytes);
      if (!check.ok) {
        setErrors((prev) => ({
          ...prev,
          uploadedFiles: check.error,
        }));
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
    setForm((prev) => ({
      ...prev,
      uploadedFiles: [...(prev.uploadedFiles || []), ...converted],
    }));
    e.target.value = '';
  };

  const removeUploadedFile = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      uploadedFiles: (prev.uploadedFiles || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    for (let s = 0; s <= 3; s++) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }

    setIsSubmitting(true);
    const res = await registerTeamSubmission(form);
    setIsSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error || 'เกิดข้อผิดพลาดในการส่งใบสมัคร');
      return;
    }

    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setReceipt({
      teamCode: res.teamCode,
      teamName: form.teamName,
      school: form.school,
      robotName: form.robotName,
      email: form.email.trim(),
      driveFolderUrl: res.driveFolderUrl,
      syncedVia: res.syncedVia,
    });
    onRegistered();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isRegistrationOpenNow(config)) {
    return (
      <div className="bento-card" style={{ textAlign: 'center', padding: '3.5rem 1.5rem' }}>
        <h1 className="page-title">ขณะนี้ปิดรับสมัครแล้ว</h1>
        <p style={{ color: 'var(--text-muted)', marginBlock: '0.75rem 1.5rem' }}>
          ปิดรับสมัครเมื่อวันที่ 15 มกราคม 2570 เวลา 23:59 น. — ตรวจสอบรายชื่อทีม รับบัตรบาร์โค้ด และผลคะแนนสดได้ที่เมนูด้านบน
        </p>
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('teams')}>
          ดูรายชื่อทีมผู้สมัคร
        </button>
      </div>
    );
  }

  // RECEIPT WITH INDIVIDUAL QR BADGES (STUDENT = WHITE, MENTOR = BLACK)
  if (receipt) {
    return (
      <div style={{ maxWidth: '64rem', marginInline: 'auto' }} role="status" aria-live="polite">
        <div style={{ textAlign: 'center', marginBlockEnd: '1.5rem' }}>
          <span className="status-pill status-verified" style={{ marginBlockEnd: '0.6rem' }}>
            <CheckCircle2 size={15} aria-hidden="true" />
            บันทึกข้อมูลใบสมัครเรียบร้อยแล้ว
          </span>
          <h1 style={{ fontSize: '1.75rem', margin: '0.35rem 0 0.35rem' }}>
            ออกบัตรประจำตัวบาร์โค้ดสำเร็จ
          </h1>
          <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)', margin: 0 }}>
            รหัสทีม <strong className="mono" style={{ color: 'var(--brand-red)' }}>{receipt.teamCode}</strong> • แยกบัตรนักเรียน/นักศึกษา (สีขาว) และอาจารย์ผู้ควบคุมทีม (สีดำ) พร้อมยิงบาร์โค้ดเช็คชื่อหน้างานได้ทันที
          </p>
        </div>

        <div className="spam-notice-card" role="note" aria-label="แจ้งเตือนการตรวจสอบอีเมลและจดหมายขยะ">
          <span className="spam-notice-icon" aria-hidden="true">
            <MailWarning size={20} />
          </span>
          <div style={{ fontSize: '0.9rem', lineHeight: 1.55 }}>
            <div style={{ fontWeight: 700, color: 'var(--status-warn)', marginBlockEnd: '0.2rem' }}>
              แจ้งเตือนสำคัญ: หากไม่เห็นอีเมลแจ้งเตือน ให้ไปเช็คที่ "จดหมายขยะ" (Spam / Junk Mail)
            </div>
            <div style={{ color: 'var(--text-secondary)' }}>
              ระบบจะส่งอีเมลแจ้งเตือนและสถานะการตรวจสอบเอกสารไปยังอีเมล{' '}
              {receipt.email ? <strong className="mono">{receipt.email}</strong> : 'ที่ท่านลงทะเบียนไว้'}{' '}
              หากไม่พบในกล่องจดหมายเข้า (Inbox) กรุณาตรวจสอบในโฟลเดอร์ <strong>จดหมายขยะ (Spam / Junk Mail)</strong> หรือโฟลเดอร์โปรโมชันด้วย
            </div>
          </div>
        </div>

        <div className="bento-card" style={{ padding: '1.5rem', marginBlockEnd: '1.25rem' }}>
          <PersonBadgeDeck
            teamCode={receipt.teamCode}
            teamName={receipt.teamName}
            school={receipt.school}
            province={form.province}
            robotName={receipt.robotName}
            mentorName={form.mentorName}
            members={form.members}
          />
        </div>

        <div
          className="bento-card"
          style={{
            marginBlockEnd: '1.25rem',
            padding: '1rem 1.2rem',
            fontSize: '0.86rem',
            color: 'var(--text-secondary)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--text-primary)', marginBlockEnd: '0.35rem' }}>
            <FolderOpen size={16} style={{ color: 'var(--brand-red)' }} aria-hidden="true" />
            สร้างโฟลเดอร์ทีมใน Google Drive ของผู้จัดงานแล้ว
          </div>
          <div>
            โฟลเดอร์ชื่อ <code className="mono" style={{ fontWeight: 700 }}>{receipt.teamCode}_{receipt.teamName}</code> ถูกจัดเก็บไว้ในระบบอย่างปลอดภัย (สิทธิ์ดูอย่างเดียว) หากต้องการส่งไฟล์เพิ่มหรือดาวน์โหลดบัตรประจำตัวย้อนหลัง สามารถใช้ <strong>รหัสทีม ({receipt.teamCode}) + เบอร์โทรติดต่อหลัก</strong> ได้ที่หน้า <strong>รายชื่อทีม</strong>
          </div>
        </div>

        <div style={{ marginBlockEnd: '1.35rem' }}>
          <LineContactCard variant="compact" />
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '0.75rem',
          }}
        >
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('teams')}>
            ดูทำเนียบทีม / ส่งเอกสารเพิ่ม
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setReceipt(null);
              setUploadLater(false);
              setForm({
                ...INITIAL_FORM,
                attachmentMode: 'upload',
              });
              setStep(0);
            }}
          >
            สมัครทีมเพิ่มเติม
          </button>
        </div>
      </div>
    );
  }

  const stepLabels = [
    { num: '01', title: 'ข้อมูลทีม' },
    { num: '02', title: 'สมาชิก & โค้ช' },
    { num: '03', title: 'หุ่นยนต์' },
    { num: '04', title: 'เอกสาร & ยืนยัน' },
  ];

  const filledMembersCount = form.members.filter((m) => m.fullName.trim() !== '').length;
  const readinessPct = Math.round(
    (([
      Boolean(form.teamName.trim() && form.school.trim() && form.email.trim()),
      filledMembersCount >= 1 && Boolean(form.mentorName.trim() && form.mentorPhone.trim()),
      Boolean(form.robotName.trim()),
      (uploadLater || (form.uploadedFiles?.length || 0) > 0) &&
        form.consents.every(Boolean),
    ].filter(Boolean).length /
      4) *
      100)
  );

  return (
    <div>
      <EditorialPageHeader
        indexCode="02"
        eyebrow="ONLINE REGISTRATION"
        title="ลงทะเบียนทีมเข้าแข่งขัน"
        subtitle="กรอกข้อมูลครบ 4 ขั้นตอน บันทึกตรงเข้าสู่ Google Form และ Google Sheets ของสาขาโดยอัตโนมัติ"
        actions={
          <a
            href={GOOGLE_FORM_SHORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            <ExternalLink size={15} aria-hidden="true" />
            Google Form สำรอง
          </a>
        }
      />

      {/* Step Pills */}
      <nav aria-label="ขั้นตอนการกรอกใบสมัคร" style={{ maxWidth: '54rem' }}>
        <ol className="step-pills">
          {stepLabels.map((s, idx) => {
            const isCurrent = idx === step;
            const isDone = idx < step;
            return (
              <li
                key={s.num}
                className={`step-pill ${isDone ? 'is-done' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                  {isDone ? `✓ STEP ${s.num}` : `STEP ${s.num}`}
                </span>
                <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{s.title}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="register-layout">
      <form onSubmit={handleSubmit} noValidate>
        {/* Honeypot anti-bot field (hidden from real users) */}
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
          <label htmlFor="reg-website-hp">Website</label>
          <input
            id="reg-website-hp"
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            value={form._hp || ''}
            onChange={(e) => setForm({ ...form, _hp: e.target.value })}
          />
        </div>
        {/* STEP 0 */}
        <div hidden={step !== 0}>
          <div className="form-surface">
            <h2
              ref={step === 0 ? stepHeadingRef : undefined}
              tabIndex={-1}
              style={{ fontSize: '1.25rem', marginBlockEnd: '1.35rem' }}
            >
              ส่วนที่ 1: ข้อมูลทีมและสถานศึกษา
            </h2>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="reg-teamName" className="field-label">
                  ชื่อทีม (Team Name)<span className="req-star">*</span>
                </label>
                <input
                  id="reg-teamName"
                  type="text"
                  className="text-input"
                  placeholder="ตั้งชื่อสั้นๆ จำง่าย และสุภาพ"
                  value={form.teamName}
                  aria-invalid={Boolean(errors.teamName)}
                  onChange={(e) => {
                    setForm({ ...form, teamName: e.target.value });
                    clearFieldError('teamName');
                  }}
                />
                {errors.teamName && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.teamName}
                  </span>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="reg-category" className="field-label">
                  ระดับการศึกษาที่สมัคร<span className="req-star">*</span>
                </label>
                <select
                  id="reg-category"
                  className="select-input"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="ระดับมัธยมศึกษาตอนปลาย (ม.ปลาย)">ระดับมัธยมศึกษาตอนปลาย (ม.4–ม.6)</option>
                  <option value="ระดับ ปวช.">ระดับประกาศนียบัตรวิชาชีพ (ปวช.)</option>
                  <option value="ระดับ ปวส.">ระดับประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.)</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="reg-school" className="field-label">
                โรงเรียน / สถานศึกษา<span className="req-star">*</span>
              </label>
              <input
                id="reg-school"
                type="text"
                className="text-input"
                placeholder="เช่น โรงเรียนปิยะมหาราชาลัย"
                value={form.school}
                aria-invalid={Boolean(errors.school)}
                onChange={(e) => {
                  setForm({ ...form, school: e.target.value });
                  clearFieldError('school');
                }}
              />
              {errors.school && (
                <span className="field-error" role="alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  {errors.school}
                </span>
              )}
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="reg-province" className="field-label">
                  จังหวัด<span className="req-star">*</span>
                </label>
                <input
                  id="reg-province"
                  type="text"
                  className="text-input"
                  value={form.province}
                  aria-invalid={Boolean(errors.province)}
                  onChange={(e) => {
                    setForm({ ...form, province: e.target.value });
                    clearFieldError('province');
                  }}
                />
                {errors.province && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.province}
                  </span>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="reg-district" className="field-label">
                  อำเภอ<span className="req-star">*</span>
                </label>
                <input
                  id="reg-district"
                  type="text"
                  className="text-input"
                  placeholder="เช่น เมืองนครพนม"
                  value={form.district}
                  aria-invalid={Boolean(errors.district)}
                  onChange={(e) => {
                    setForm({ ...form, district: e.target.value });
                    clearFieldError('district');
                  }}
                />
                {errors.district && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.district}
                  </span>
                )}
              </div>
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label htmlFor="reg-phone" className="field-label">
                  เบอร์โทรศัพท์ติดต่อหลัก<span className="req-star">*</span>
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  inputMode="tel"
                  className="text-input"
                  placeholder="08X-XXX-XXXX"
                  value={form.primaryPhone}
                  aria-invalid={Boolean(errors.primaryPhone)}
                  onChange={(e) => {
                    setForm({ ...form, primaryPhone: e.target.value });
                    clearFieldError('primaryPhone');
                  }}
                />
                {errors.primaryPhone && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.primaryPhone}
                  </span>
                )}
              </div>

              <div className="field-group">
                <label htmlFor="reg-email" className="field-label">
                  อีเมลติดต่อหลัก<span className="req-star">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="text-input"
                  placeholder="team@school.ac.th"
                  value={form.email}
                  aria-invalid={Boolean(errors.email)}
                  onChange={(e) => {
                    setForm({ ...form, email: e.target.value });
                    clearFieldError('email');
                  }}
                />
                {errors.email && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.email}
                  </span>
                )}
              </div>
            </div>

            <div className="field-group" style={{ marginBlockEnd: 0 }}>
              <label htmlFor="reg-line" className="field-label">Line ID หรือช่องทางติดต่อสำรอง (ถ้ามี)</label>
              <input
                id="reg-line"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                className="text-input"
                placeholder="Line ID หรือ Facebook"
                value={form.lineId}
                onChange={(e) => setForm({ ...form, lineId: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* STEP 1 */}
        <div hidden={step !== 1}>
          <div className="form-surface">
            <h2
              ref={step === 1 ? stepHeadingRef : undefined}
              tabIndex={-1}
              style={{ fontSize: '1.25rem', marginBlockEnd: '0.4rem' }}
            >
              ส่วนที่ 2: สมาชิกในทีม (ไม่เกิน 4 คน, อายุ 16–20 ปี) &amp; ผู้ควบคุมทีม
            </h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBlockEnd: '1.25rem' }}>
              กรอกแยกช่องได้เลย ระบบจะจัดฟอร์แมตคั่นด้วย <code className="mono">|</code> ส่งเข้า Google Form ให้อัตโนมัติ (ต้องมีอาจารย์ผู้ควบคุมทีม 1 ท่าน)
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {form.members.map((m, idx) => {
                const isReq = idx === 0;
                return (
                  <div
                    key={idx}
                    style={{
                      padding: '1.15rem',
                      borderRadius: '20px',
                      background: 'var(--bg-canvas)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBlockEnd: '0.85rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <strong>สมาชิกคนที่ {idx + 1}</strong>
                        {isReq && <span className="chip chip-red">บังคับ</span>}
                      </div>
                      {!isReq && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--status-danger)' }}
                          onClick={() => removeMemberSlot(idx)}
                        >
                          <Trash2 size={14} aria-hidden="true" /> ลบ
                        </button>
                      )}
                    </div>

                    <div className="form-grid-2">
                      <div className="field-group" style={{ marginBlockEnd: '0.75rem' }}>
                        <label htmlFor={`m-name-${idx}`} className="field-label">
                          ชื่อ-นามสกุล{isReq && <span className="req-star">*</span>}
                        </label>
                        <input
                          id={`m-name-${idx}`}
                          type="text"
                          className="text-input"
                          style={{ background: '#ffffff' }}
                          placeholder="เช่น นายธนภัทร ใจดี"
                          value={m.fullName}
                          aria-invalid={Boolean(errors[`member${idx}`])}
                          onChange={(e) => updateMember(idx, 'fullName', e.target.value)}
                        />
                        {errors[`member${idx}`] && (
                          <span className="field-error" role="alert">
                            <AlertCircle size={14} aria-hidden="true" />
                            {errors[`member${idx}`]}
                          </span>
                        )}
                      </div>

                      <div className="field-group" style={{ marginBlockEnd: '0.75rem' }}>
                        <label htmlFor={`m-grade-${idx}`} className="field-label">ชั้นการศึกษา</label>
                        <select
                          id={`m-grade-${idx}`}
                          className="select-input"
                          style={{ background: '#ffffff' }}
                          value={m.grade}
                          onChange={(e) => updateMember(idx, 'grade', e.target.value)}
                        >
                          <optgroup label="มัธยมศึกษาตอนปลาย">
                            <option value="ม.4">มัธยมศึกษาปีที่ 4 (ม.4)</option>
                            <option value="ม.5">มัธยมศึกษาปีที่ 5 (ม.5)</option>
                            <option value="ม.6">มัธยมศึกษาปีที่ 6 (ม.6)</option>
                          </optgroup>
                          <optgroup label="ประกาศนียบัตรวิชาชีพ (ปวช.)">
                            <option value="ปวช.1">ปวช. ปีที่ 1 (ปวช.1)</option>
                            <option value="ปวช.2">ปวช. ปีที่ 2 (ปวช.2)</option>
                            <option value="ปวช.3">ปวช. ปีที่ 3 (ปวช.3)</option>
                          </optgroup>
                          <optgroup label="ประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.)">
                            <option value="ปวส.1">ปวส. ปีที่ 1 (ปวส.1)</option>
                            <option value="ปวส.2">ปวส. ปีที่ 2 (ปวส.2)</option>
                          </optgroup>
                        </select>
                      </div>
                    </div>

                    <div className="form-grid-2" style={{ marginBlockEnd: '0.75rem' }}>
                      <div className="field-group" style={{ marginBlockEnd: 0 }}>
                        <label htmlFor={`m-age-${idx}`} className="field-label">
                          อายุ (ปี){isReq && <span className="req-star">*</span>}
                        </label>
                        <input
                          id={`m-age-${idx}`}
                          type="number"
                          min={15}
                          max={20}
                          inputMode="numeric"
                          className="text-input mono"
                          style={{ background: '#ffffff' }}
                          placeholder="15–20"
                          value={m.age || ''}
                          aria-invalid={Boolean(errors[`member${idx}Age`])}
                          onChange={(e) => updateMember(idx, 'age', e.target.value)}
                        />
                        {errors[`member${idx}Age`] && (
                          <span className="field-error" role="alert">
                            <AlertCircle size={14} aria-hidden="true" />
                            {errors[`member${idx}Age`]}
                          </span>
                        )}
                      </div>

                      <div className="field-group" style={{ marginBlockEnd: 0 }}>
                        <label htmlFor={`m-phone-${idx}`} className="field-label">
                          เบอร์ติดต่อฉุกเฉิน{isReq && <span className="req-star">*</span>}
                        </label>
                        <input
                          id={`m-phone-${idx}`}
                          type="tel"
                          className="text-input"
                          style={{ background: '#ffffff' }}
                          placeholder="เบอร์ผู้ปกครอง / ฉุกเฉิน"
                          value={m.emergencyPhone}
                          aria-invalid={Boolean(errors[`member${idx}Phone`])}
                          onChange={(e) => updateMember(idx, 'emergencyPhone', e.target.value)}
                        />
                        {errors[`member${idx}Phone`] && (
                          <span className="field-error" role="alert">
                            <AlertCircle size={14} aria-hidden="true" />
                            {errors[`member${idx}Phone`]}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="field-group" style={{ marginBlockEnd: 0 }}>
                      <label htmlFor={`m-med-${idx}`} className="field-label">แพ้ยา / โรคประจำตัว</label>
                      <input
                        id={`m-med-${idx}`}
                        type="text"
                        className="text-input"
                        style={{ background: '#ffffff' }}
                        placeholder='ระบุ หรือ "ไม่มี"'
                        value={m.medicalNote}
                        onChange={(e) => updateMember(idx, 'medicalNote', e.target.value)}
                      />
                    </div>

                    {m.fullName.trim() && (
                      <div className="mono" style={{ marginTop: 8, fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        → {formatMemberForGoogleForm(m)}
                      </div>
                    )}
                  </div>
                );
              })}

              {form.members.length < 4 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={addMemberSlot}
                >
                  <Plus size={15} aria-hidden="true" /> เพิ่มสมาชิกคนที่ {form.members.length + 1}
                </button>
              )}
            </div>

            <div style={{ marginBlockStart: '1.75rem', paddingBlockStart: '1.5rem', borderBlockStart: '1px solid var(--hairline)' }}>
              <h3 style={{ fontSize: '1.05rem', marginBlockEnd: '1rem' }}>
                อาจารย์ผู้ควบคุมทีม / โค้ช (บังคับ 1 ท่าน)
              </h3>
              <div className="field-group">
                <label htmlFor="reg-mentorName" className="field-label">
                  ชื่อ-นามสกุล ผู้ควบคุมทีม<span className="req-star">*</span>
                </label>
                <input
                  id="reg-mentorName"
                  type="text"
                  className="text-input"
                  placeholder="ระบุชื่อ-นามสกุล อาจารย์ผู้ควบคุมทีม"
                  value={form.mentorName}
                  aria-invalid={Boolean(errors.mentorName)}
                  onChange={(e) => {
                    setForm({ ...form, mentorName: e.target.value });
                    clearFieldError('mentorName');
                  }}
                />
                {errors.mentorName && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {errors.mentorName}
                  </span>
                )}
              </div>

              <div className="form-grid-2">
                <div className="field-group" style={{ marginBlockEnd: 0 }}>
                  <label htmlFor="reg-mentorPhone" className="field-label">
                    เบอร์โทรศัพท์ผู้ควบคุมทีม<span className="req-star">*</span>
                  </label>
                  <input
                    id="reg-mentorPhone"
                    type="tel"
                    className="text-input"
                    value={form.mentorPhone}
                    aria-invalid={Boolean(errors.mentorPhone)}
                    onChange={(e) => {
                      setForm({ ...form, mentorPhone: e.target.value });
                      clearFieldError('mentorPhone');
                    }}
                  />
                  {errors.mentorPhone && (
                    <span className="field-error" role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      {errors.mentorPhone}
                    </span>
                  )}
                </div>

                <div className="field-group" style={{ marginBlockEnd: 0 }}>
                  <label htmlFor="reg-mentorEmail" className="field-label">อีเมลผู้ควบคุมทีม (ถ้ามี)</label>
                  <input
                    id="reg-mentorEmail"
                    type="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    className="text-input"
                    value={form.mentorEmail}
                    onChange={(e) => setForm({ ...form, mentorEmail: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STEP 2 */}
        <div hidden={step !== 2}>
          <div className="form-surface">
            <h2
              ref={step === 2 ? stepHeadingRef : undefined}
              tabIndex={-1}
              style={{ fontSize: '1.25rem', marginBlockEnd: '1.25rem' }}
            >
              ส่วนที่ 3: ข้อมูลหุ่นยนต์ประจำทีม
            </h2>

            <div className="field-group">
              <label htmlFor="reg-robotName" className="field-label">
                ชื่อหุ่นยนต์ (Robot Name)<span className="req-star">*</span>
              </label>
              <input
                id="reg-robotName"
                type="text"
                className="text-input"
                placeholder="เช่น NAGA-MK1"
                value={form.robotName}
                aria-invalid={Boolean(errors.robotName)}
                onChange={(e) => {
                  setForm({ ...form, robotName: e.target.value });
                  clearFieldError('robotName');
                }}
              />
              <span className="field-hint">ชื่อนี้จะแสดงบนตารางคะแนนสดและป้ายประจำสนามแข่ง</span>
              {errors.robotName && (
                <span className="field-error" role="alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  {errors.robotName}
                </span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="reg-boardType" className="field-label">
                บอร์ดควบคุมที่เลือกใช้ (ชุดผู้จัดเตรียมให้)<span className="req-star">*</span>
              </label>
              <select
                id="reg-boardType"
                className="select-input"
                value={form.boardType || 'Arduino UNO R3'}
                onChange={(e) =>
                  setForm({
                    ...form,
                    boardType: e.target.value as 'Arduino UNO R3' | 'micro:bit',
                  })
                }
              >
                <option value="Arduino UNO R3">Arduino UNO R3</option>
                <option value="micro:bit">micro:bit</option>
              </select>
              <span className="field-hint">ผู้จัดเตรียมชุดหุ่นยนต์และบอร์ดไว้ให้ตามกติกาข้อ 5.2 (ห้ามนำบอร์ด/เซนเซอร์ส่วนตัวติดเพิ่ม)</span>
            </div>

            <div style={{ padding: '1.15rem', borderRadius: '18px', background: 'var(--bg-canvas)', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--text-primary)' }}>ความพร้อมทางเทคนิคตามกติกาใหม่:</strong>
              <ul style={{ margin: '0.45rem 0 0', paddingInlineStart: '1.2rem' }}>
                <li>ขนาดหุ่นยนต์ไม่เกิน 25 × 25 ซม. (สูงไม่จำกัด) ลงกล่องตรวจขนาดได้ก่อนแข่ง</li>
                <li>ทำงานอัตโนมัติ 100% ห้ามใช้รีโมตหรืออุปกรณ์ไร้สายทุกชนิด</li>
                <li>เมื่อตรวจจับสิ่งกีดขวางต้องส่งเสียง Beep 1 ครั้ง (ดังในระยะ 1.5 ม.) ก่อนหลบไม่ให้ล้ม</li>
                <li>ใช้แหล่งจ่ายไฟไม่เกิน 9V ตามชุดหุ่นยนต์ที่ผู้จัดเตรียมให้</li>
              </ul>
            </div>
          </div>
        </div>

        {/* STEP 3 */}
        <div hidden={step !== 3}>
          <div className="form-surface">
            <h2
              ref={step === 3 ? stepHeadingRef : undefined}
              tabIndex={-1}
              style={{ fontSize: '1.25rem', marginBlockEnd: '1.15rem' }}
            >
              ส่วนที่ 4: แนบเอกสารและยืนยันคำรับรอง
            </h2>

            <div style={{ marginBlockEnd: '1.25rem' }}>
              <div className="upload-zone">
                <UploadCloud size={28} style={{ color: 'var(--brand-red)', marginBottom: 6 }} aria-hidden="true" />
                <div style={{ fontWeight: 700, marginBlockEnd: '0.35rem' }}>
                  แนบเอกสารยืนยันสถานภาพนักเรียน / นักศึกษา (PDF / JPG / PNG ไม่เกิน 8MB ต่อไฟล์)
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBlockEnd: '1rem' }}>
                  เลือกแนบอย่างใดอย่างหนึ่ง: <strong>บัตรนักเรียน / บัตรนักศึกษา</strong> หรือ <strong>ใบรับรองความเป็นนักเรียน-นักศึกษา / ใบ ปพ.7</strong> (เก็บเข้าโฟลเดอร์ <code className="mono">รหัสทีม_{form.teamName.trim() || 'ชื่อทีม'}</code> อัตโนมัติ)
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.5rem' }}>
                  <label className="btn btn-secondary btn-sm">
                    + บัตรนักเรียน / บัตรนักศึกษา
                    <input type="file" accept=".pdf,image/*" multiple hidden onChange={(e) => handleFileSelect(e, 'id_card')} />
                  </label>
                  <label className="btn btn-secondary btn-sm">
                    + ใบรับรองสถานภาพ / ปพ.7
                    <input type="file" accept=".pdf,image/*" multiple hidden onChange={(e) => handleFileSelect(e, 'school_letter')} />
                  </label>
                </div>
              </div>

              {form.uploadedFiles && form.uploadedFiles.length > 0 && (
                <ul style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0 0', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {form.uploadedFiles.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.55rem 0.9rem',
                        borderRadius: '14px',
                        background: 'var(--bg-canvas)',
                        fontSize: '0.85rem',
                      }}
                    >
                      <span>
                        <strong className="mono">[{FILE_CATEGORY_LABELS[f.category]}]</strong> {f.name} ({Math.round(f.size / 1024)} KB)
                      </span>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeUploadedFile(idx)}>
                        ลบ
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <label className="checkbox-row" style={{ marginBlockStart: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={uploadLater}
                  onChange={(e) => {
                    setUploadLater(e.target.checked);
                    clearFieldError('uploadedFiles');
                  }}
                />
                <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  ยังไม่มีไฟล์ครบตอนนี้ — ขอสร้างโฟลเดอร์ทีมไว้ก่อน แล้วจะกลับมาส่งเอกสารเพิ่มทีหลังด้วย <strong>รหัสทีม</strong>
                </span>
              </label>

              {!config.scriptUrl.trim() && (
                <div style={{ marginBlockStart: '0.75rem', padding: '0.75rem 1rem', borderRadius: '14px', background: 'var(--status-warn-bg)', fontSize: '0.82rem', color: 'var(--status-warn)' }}>
                  <strong>โหมดทดสอบในเครื่อง:</strong> ระบบยังไม่ได้เชื่อม Google Apps Script URL (เชื่อมได้ที่หน้าสตาฟ → แท็บเชื่อมระบบ) เมื่อเชื่อมแล้วไฟล์ทั้งหมดจะถูกอัปโหลดเข้า Google Drive ของสาขาโดยอัตโนมัติ
                </div>
              )}

              {errors.uploadedFiles && (
                <span className="field-error" role="alert" style={{ marginTop: 8 }}>
                  <AlertCircle size={14} aria-hidden="true" />
                  {errors.uploadedFiles}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <div className="field-label">
                คำรับรองและเงื่อนไขความปลอดภัย<span className="req-star">*</span>
              </div>
              {[
                'ข้าพเจ้าและทีมงานขอรับรองว่าข้อมูลทั้งหมดเป็นความจริง และยินยอมปฏิบัติตามกติกาการแข่งขัน รวมถึงคำตัดสินของคณะกรรมการถือเป็นที่สิ้นสุด',
                'ทีมงานจะใช้งานชุดหุ่นยนต์และแหล่งจ่ายไฟ (ไม่เกิน 9V) ที่ผู้จัดเตรียมให้อย่างระมัดระวัง ไม่ดัดแปลงหรือทำให้สนามและสิ่งกีดขวางเสียหาย',
                'ยินยอมให้ผู้จัดงานบันทึกภาพถ่ายและวิดีโอของสมาชิกและหุ่นยนต์ เพื่อใช้ในการเผยแพร่และประชาสัมพันธ์กิจกรรม',
              ].map((text, idx) => (
                <label key={idx} className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={form.consents[idx]}
                    onChange={(e) => {
                      const next = [...form.consents] as [boolean, boolean, boolean];
                      next[idx] = e.target.checked;
                      setForm({ ...form, consents: next });
                      clearFieldError('consents');
                    }}
                  />
                  <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{text}</span>
                </label>
              ))}
              {errors.consents && (
                <span className="field-error" role="alert">
                  <AlertCircle size={14} aria-hidden="true" />
                  {errors.consents}
                </span>
              )}
            </div>

            {submitError && (
              <div role="alert" style={{ marginTop: 14, padding: '0.85rem 1rem', borderRadius: 14, background: 'var(--status-danger-bg)', color: 'var(--status-danger)', fontWeight: 600 }}>
                {submitError}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {step > 0 ? (
            <button type="button" className="btn btn-secondary" onClick={goPrev}>
              <ArrowLeft size={17} aria-hidden="true" /> ย้อนกลับ
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button type="button" className="btn btn-dark" onClick={goNext}>
              ถัดไป ({step + 2}/4) <ArrowRight size={17} aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              <Send size={17} aria-hidden="true" />
              {isSubmitting ? 'กำลังส่งใบสมัคร...' : 'ยืนยันส่งใบสมัคร'}
            </button>
          )}
        </div>
      </form>

      {/* LIVE BOARDING-PASS TEAM TICKET PREVIEW */}
      <aside className="sticky-pass" aria-label="ตัวอย่างบัตรประจำตัวทีมแบบเรียลไทม์">
        <TeamPassTicket
          teamName={form.teamName}
          school={form.school}
          province={form.province}
          robotName={form.robotName}
          memberCount={filledMembersCount}
          mentorName={form.mentorName}
          readinessPct={readinessPct}
        />
        <div style={{ marginBlockStart: '1rem' }}>
          <LineContactCard variant="compact" />
        </div>
      </aside>
      </div>
    </div>
  );
};
