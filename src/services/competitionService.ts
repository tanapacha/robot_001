import { GOOGLE_FORM_RESPONSE_URL } from '../data/rulesData';
import {
  escapeHtml,
  isAllowedScriptUrl,
  openSafePrintWindow,
  sanitizeCsvCell,
} from '../utils/security';
import {
  AppealSubmission,
  CheckInRecord,
  CompetitionConfig,
  KnockoutSlot,
  LeagueMatch,
  MissionRecordScore,
  RegisteredTeam,
  RegistrationPayload,
  StaffMember,
  StaffSession,
  TeamMemberInput,
  VerificationStatus,
} from '../types';

const LS_CONFIG_KEY = 'cenpu_robotics_config_v1';
const LS_TEAMS_KEY = 'cenpu_robotics_teams_v1';
const LS_SCORES_KEY = 'cenpu_robotics_scores_v1';
const LS_LEAGUE_KEY = 'cenpu_robotics_league_v1';
const LS_KNOCKOUT_KEY = 'cenpu_robotics_knockout_v1';
const LS_APPEALS_KEY = 'cenpu_robotics_appeals_v1';
const LS_PUBLIC_SWR_KEY = 'cenpu_public_swr_v1';
const PUBLIC_SWR_TTL_MS = 15 * 60 * 1000; // 15 minutes staleness threshold (always refreshes in background)
const SS_STAFF_SESSION_KEY = 'edu_zero_error_staff_session_v1';
const SS_LOGIN_LOCK_KEY = 'edu_zero_error_login_lock_v1';
const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout
const SESSION_MAX_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours absolute max session lifetime
const MAX_LOGIN_FAILURES = 5;
const CLIENT_LOCKOUT_MS = 60 * 1000; // 60s client cooldown (paired with 5-min server lockout)

export function getStaffSession(): StaffSession | null {
  try {
    const raw = sessionStorage.getItem(SS_STAFF_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffSession;
    // บังคับเก็บเฉพาะ Signed HMAC Session Token (v1.*) เท่านั้น ไม่ยอมรับรหัสผ่านดิบใน sessionStorage
    if (!parsed || !parsed.adminKey || !parsed.adminKey.startsWith('v1.')) {
      sessionStorage.removeItem(SS_STAFF_SESSION_KEY);
      return null;
    }
    const now = Date.now();
    if (parsed.expiresAt && now > parsed.expiresAt) {
      sessionStorage.removeItem(SS_STAFF_SESSION_KEY);
      return null;
    }
    if (parsed.lastActiveAt && now - parsed.lastActiveAt > SESSION_IDLE_TIMEOUT_MS) {
      sessionStorage.removeItem(SS_STAFF_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function handleSessionExpiredResponse(data: unknown): void {
  if (data && typeof data === 'object' && (data as { sessionExpired?: boolean }).sessionExpired) {
    clearStaffSession();
  }
}

export function saveStaffSession(session: StaffSession): void {
  try {
    const now = Date.now();
    const enriched: StaffSession = {
      ...session,
      loginAt: session.loginAt || now,
      lastActiveAt: now,
      expiresAt: session.expiresAt || now + SESSION_MAX_TTL_MS,
    };
    sessionStorage.setItem(SS_STAFF_SESSION_KEY, JSON.stringify(enriched));
  } catch {
    // ignore
  }
}

export function touchStaffSession(): boolean {
  const current = getStaffSession();
  if (!current) return false;
  saveStaffSession({ ...current, lastActiveAt: Date.now() });
  return true;
}

export function clearStaffSession(): void {
  try {
    sessionStorage.removeItem(SS_STAFF_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function logoutStaffSession(token?: string, staffCode?: string): Promise<void> {
  const existing = getStaffSession();
  const effectiveToken = token || existing?.adminKey || '';
  const effectiveCode = staffCode || existing?.staffCode || '';
  clearStaffSession();
  const cfg = getConfig();
  if (effectiveToken && cfg.scriptUrl.trim() && isAllowedScriptUrl(cfg.scriptUrl)) {
    try {
      await fetch(cfg.scriptUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'logout',
          sessionToken: effectiveToken,
          staffCode: effectiveCode,
        }),
      });
    } catch {
      // best-effort server revocation
    }
  }
}

export function getLoginLockoutRemainingSec(): number {
  try {
    const raw = sessionStorage.getItem(SS_LOGIN_LOCK_KEY);
    if (!raw) return 0;
    const state = JSON.parse(raw) as { failures: number; lockedUntil: number };
    if (state.lockedUntil && Date.now() < state.lockedUntil) {
      return Math.ceil((state.lockedUntil - Date.now()) / 1000);
    }
    return 0;
  } catch {
    return 0;
  }
}

function recordFailedLoginAttempt(): number {
  try {
    const raw = sessionStorage.getItem(SS_LOGIN_LOCK_KEY);
    const prev = raw
      ? (JSON.parse(raw) as { failures: number; lockedUntil: number })
      : { failures: 0, lockedUntil: 0 };
    const failures = (prev.lockedUntil && Date.now() >= prev.lockedUntil ? 0 : prev.failures) + 1;
    const lockedUntil = failures >= MAX_LOGIN_FAILURES ? Date.now() + CLIENT_LOCKOUT_MS : 0;
    sessionStorage.setItem(SS_LOGIN_LOCK_KEY, JSON.stringify({ failures, lockedUntil }));
    return lockedUntil ? Math.ceil(CLIENT_LOCKOUT_MS / 1000) : 0;
  } catch {
    return 0;
  }
}

function clearLoginFailures(): void {
  try {
    sessionStorage.removeItem(SS_LOGIN_LOCK_KEY);
  } catch {
    // ignore
  }
}

function getActiveStaffCode(): string {
  const s = getStaffSession();
  return s?.staffCode && s.staffCode !== 'ADMIN' ? s.staffCode : '';
}

const CONSENT_TEXTS = [
  'ข้าพเจ้าและทีมงานขอรับรองว่าข้อมูลทั้งหมดเป็นความจริง และยินยอมปฏิบัติตามกติกาการแข่งขัน รวมถึงคำตัดสินของคณะกรรมการถือเป็นที่สิ้นสุด',
  'ทีมงานจะปฏิบัติตามมาตรการความปลอดภัยอย่างเคร่งครัด (เช่น การจัดเก็บและชาร์จแบตเตอรี่ LiPo อย่างปลอดภัย ไม่ใช้อุปกรณ์ที่ก่อให้เกิดความเสียหายต่อสนามหรืออันตรายต่อผู้ร่วมงาน)',
  'ยินยอมให้ผู้จัดงานบันทึกภาพถ่ายและวิดีโอของสมาชิกและหุ่นยนต์ เพื่อใช้ในการเผยแพร่และประชาสัมพันธ์กิจกรรม',
] as const;

const DEFAULT_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxLVofEkKN2ta1_9DWo7tOunIEROSgpzG6mIvoMgnuiXwBbk0a3XGa4gVxrqq5N5CWz/exec';

const DEFAULT_REGISTRATION_CLOSE_ISO = '2027-01-15T23:59:59+07:00';

export function isRegistrationOpenNow(cfg: CompetitionConfig): boolean {
  if (!cfg.registrationOpen) return false;
  const closeIso = cfg.closeAtIso || DEFAULT_REGISTRATION_CLOSE_ISO;
  const closeMs = new Date(closeIso).getTime();
  if (!Number.isNaN(closeMs) && Date.now() > closeMs) return false;
  return true;
}

export function getPinnedScriptUrl(): string {
  const envUrl = String(
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GOOGLE_SCRIPT_URL ||
      DEFAULT_SCRIPT_URL
  ).trim();
  return isAllowedScriptUrl(envUrl) ? envUrl : DEFAULT_SCRIPT_URL;
}

export function getConfig(): CompetitionConfig {
  // ล็อก scriptUrl ไว้กับค่าที่กำหนดตอน Build (.env) เสมอ เพื่อป้องกันการแก้ localStorage ขโมย Token/รหัสผ่าน
  const pinnedScriptUrl = getPinnedScriptUrl();
  const defaultConfig: CompetitionConfig = {
    scriptUrl: pinnedScriptUrl,
    registrationOpen: true,
    closeAtIso: DEFAULT_REGISTRATION_CLOSE_ISO,
    deadlineText: 'เปิดรับสมัครตั้งแต่วันนี้ – 15 มกราคม 2570 (เวลา 23:59 น.)',
    venueText: 'คณะครุศาสตร์ มหาวิทยาลัยนครพนม',
    announcementBanner: 'EDU ZERO ERROR ภารกิจไร้พลาด — ปิดรับสมัคร 15 ม.ค. 2570 • แข่งขัน 18 ม.ค. 2570',
  };
  try {
    const raw = localStorage.getItem(LS_CONFIG_KEY);
    if (!raw) return defaultConfig;
    const parsed = JSON.parse(raw) as Partial<CompetitionConfig>;
    return {
      ...defaultConfig,
      ...parsed,
      scriptUrl: pinnedScriptUrl,
    };
  } catch {
    return defaultConfig;
  }
}

export function saveConfig(cfg: CompetitionConfig): void {
  const safeCfg: CompetitionConfig = {
    ...cfg,
    scriptUrl: getPinnedScriptUrl(),
  };
  localStorage.setItem(LS_CONFIG_KEY, JSON.stringify(safeCfg));
}

export async function saveConfigAdmin(
  adminKey: string,
  cfg: CompetitionConfig
): Promise<{ ok: boolean; error?: string }> {
  const safeUrl = getPinnedScriptUrl();
  saveConfig({ ...cfg, scriptUrl: safeUrl });
  if (safeUrl) {
    try {
      const res = await fetch(safeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'saveConfig',
          sessionToken: adminKey,
          adminKey,
          staffCode: getActiveStaffCode(),
          config: { ...cfg, scriptUrl: safeUrl },
        }),
      });
      const data = await res.json();
      handleSessionExpiredResponse(data);
      return { ok: Boolean(data && data.ok), error: data?.error };
    } catch {
      return { ok: false, error: 'ไม่สามารถเชื่อมต่อ Google Apps Script ได้' };
    }
  }
  return { ok: true };
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function formatMemberForGoogleForm(m?: TeamMemberInput): string {
  if (!m || !m.fullName.trim()) return '';
  return [
    m.fullName.trim(),
    m.grade.trim() || '-',
    m.age?.trim() ? `อายุ ${m.age.trim()} ปี` : '-',
    m.emergencyPhone.trim() || '-',
    m.medicalNote.trim() || 'ไม่มี',
  ].join(' | ');
}

/**
 * ส่งข้อมูลตรงเข้า Google Form ตัวเดิม (1FAIpQLSey0FtY1...) ผ่าน POST no-cors
 * ใช้เมื่อยังไม่ได้เชื่อมต่อ Google Apps Script URL เพื่อให้ข้อมูลเข้า Google Form & Google Sheets ทันที
 */
export async function submitDirectToGoogleForm(
  payload: RegistrationPayload,
  finalDriveUrl: string
): Promise<boolean> {
  const params = new URLSearchParams();
  params.append('fvv', '1');
  params.append('pageHistory', '0,1,2,3');
  params.append('emailAddress', payload.email.trim());
  params.append('entry.1860922298', payload.teamName.trim());
  params.append('entry.2071514689', payload.school.trim());
  params.append('entry.1890262152', payload.category || 'ระดับ ม.ปลาย / ปวช. / ปวส.');
  params.append('entry.1750320577', payload.district.trim());
  params.append('entry.344111643', payload.province.trim());
  params.append('entry.676585647', payload.primaryPhone.trim());
  params.append('entry.1044767699', payload.lineId.trim());

  params.append('entry.273773288', formatMemberForGoogleForm(payload.members[0]));
  params.append('entry.1288011330', formatMemberForGoogleForm(payload.members[1]));
  params.append('entry.1234316231', formatMemberForGoogleForm(payload.members[2]));
  params.append('entry.587249961', formatMemberForGoogleForm(payload.members[3]));

  params.append('entry.1200912621', payload.mentorName.trim());
  params.append(
    'entry.1995796366',
    [payload.mentorPhone.trim(), payload.mentorEmail.trim()].filter(Boolean).join(' | ')
  );
  params.append('entry.11602977', payload.robotName.trim());
  params.append('entry.2029967776', finalDriveUrl.trim());

  CONSENT_TEXTS.forEach((text) => {
    params.append('entry.1412334167', text);
  });

  try {
    await fetch(GOOGLE_FORM_RESPONSE_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: params.toString(),
    });
    return true;
  } catch {
    return false;
  }
}

export interface CachedPublicBundle {
  savedAt: number;
  isStale: boolean;
  teams: RegisteredTeam[];
  recordScores: MissionRecordScore[];
  remoteConfig?: Partial<CompetitionConfig>;
}

interface StoredPublicSwrPayload {
  v: 1;
  savedAt: number;
  teams: RegisteredTeam[];
  recordScores: MissionRecordScore[];
  remoteConfig?: Partial<CompetitionConfig>;
}

function sanitizeTeamForPublicCache(team: RegisteredTeam): RegisteredTeam {
  return {
    id: team.id,
    teamCode: team.teamCode,
    submittedAt: team.submittedAt,
    teamName: team.teamName,
    school: team.school,
    district: team.district,
    province: team.province,
    category: team.category,
    robotName: team.robotName,
    boardType: team.boardType,
    memberCount: team.memberCount,
    mentorName: team.mentorName,
    status: team.status,
    statusNote: team.statusNote,
    group: team.group,
  };
}

function sanitizeRemoteConfigForPublicCache(
  remoteConfig?: Partial<CompetitionConfig>
): Partial<CompetitionConfig> | undefined {
  if (!remoteConfig || typeof remoteConfig !== 'object') return undefined;
  const clean: Partial<CompetitionConfig> = {};
  if (typeof remoteConfig.registrationOpen === 'boolean') {
    clean.registrationOpen = remoteConfig.registrationOpen;
  }
  if (typeof remoteConfig.closeAtIso === 'string') {
    clean.closeAtIso = remoteConfig.closeAtIso;
  }
  if (typeof remoteConfig.deadlineText === 'string') {
    clean.deadlineText = remoteConfig.deadlineText;
  }
  if (typeof remoteConfig.venueText === 'string') {
    clean.venueText = remoteConfig.venueText;
  }
  if (typeof remoteConfig.announcementBanner === 'string') {
    clean.announcementBanner = remoteConfig.announcementBanner;
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

export function getCachedPublicBundle(): CachedPublicBundle | null {
  try {
    const raw = localStorage.getItem(LS_PUBLIC_SWR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPublicSwrPayload>;
    if (
      !parsed ||
      parsed.v !== 1 ||
      !Array.isArray(parsed.teams) ||
      !Array.isArray(parsed.recordScores)
    ) {
      return null;
    }
    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : 0;
    const isStale = Date.now() - savedAt > PUBLIC_SWR_TTL_MS;
    return {
      savedAt,
      isStale,
      teams: parsed.teams.map(sanitizeTeamForPublicCache),
      recordScores: parsed.recordScores,
      remoteConfig: sanitizeRemoteConfigForPublicCache(parsed.remoteConfig),
    };
  } catch {
    return null;
  }
}

export function saveCachedPublicBundle(
  bundle: Pick<CompetitionBundle, 'teams' | 'recordScores' | 'remoteConfig'>
): void {
  try {
    const payload: StoredPublicSwrPayload = {
      v: 1,
      savedAt: Date.now(),
      teams: (bundle.teams || []).map(sanitizeTeamForPublicCache),
      recordScores: bundle.recordScores || [],
      remoteConfig: sanitizeRemoteConfigForPublicCache(bundle.remoteConfig),
    };
    localStorage.setItem(LS_PUBLIC_SWR_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface CompetitionBundle {
  teams: RegisteredTeam[];
  recordScores: MissionRecordScore[];
  leagueMatches: LeagueMatch[];
  knockoutSlots: KnockoutSlot[];
  appeals: AppealSubmission[];
  checkIns: CheckInRecord[];
  staffMembers: StaffMember[];
  source: 'apps_script' | 'local';
  rootDriveFolderUrl?: string;
  emailQuota?: number | null;
  remoteConfig?: Partial<CompetitionConfig>;
}

export async function fetchCompetitionData(adminKey = '', staffCode = ''): Promise<CompetitionBundle> {
  const cfg = getConfig();
  if (cfg.scriptUrl.trim() && isAllowedScriptUrl(cfg.scriptUrl)) {
    try {
      let res: Response;
      if (adminKey && adminKey.startsWith('v1.')) {
        // Send signed HMAC session token strictly in POST body (never in URL query parameters)
        res = await fetch(cfg.scriptUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'getAdminData',
            sessionToken: adminKey,
            adminKey,
            staffCode: staffCode || getActiveStaffCode(),
          }),
        });
      } else {
        const url = new URL(cfg.scriptUrl.trim());
        url.searchParams.set('action', 'publicData');
        res = await fetch(url.toString(), { method: 'GET' });
      }
      let data = await res.json();
      if (adminKey && data && !data.ok && data.sessionExpired) {
        handleSessionExpiredResponse(data);
        const pubUrl = new URL(cfg.scriptUrl.trim());
        pubUrl.searchParams.set('action', 'publicData');
        const pubRes = await fetch(pubUrl.toString(), { method: 'GET' });
        data = await pubRes.json();
      }
      if (data && data.ok) {
        const result: CompetitionBundle = {
          teams: data.teams || [],
          recordScores: data.recordScores || [],
          leagueMatches: data.leagueMatches || [],
          knockoutSlots: data.knockoutSlots || [],
          appeals: data.appeals || [],
          checkIns: data.checkIns || [],
          staffMembers: data.staffMembers || [],
          source: 'apps_script',
          rootDriveFolderUrl: data.rootDriveFolderUrl || '',
          emailQuota: typeof data.emailQuota === 'number' ? data.emailQuota : null,
          remoteConfig: data.config || undefined,
        };
        saveCachedPublicBundle(result);
        return result;
      }
    } catch {
      // Fallback cleanly to local storage if offline or URL invalid
    }
  }

  return {
    teams: readLocal<RegisteredTeam[]>(LS_TEAMS_KEY, []),
    recordScores: readLocal<MissionRecordScore[]>(LS_SCORES_KEY, []),
    leagueMatches: readLocal<LeagueMatch[]>(LS_LEAGUE_KEY, []),
    knockoutSlots: readLocal<KnockoutSlot[]>(LS_KNOCKOUT_KEY, []),
    appeals: readLocal<AppealSubmission[]>(LS_APPEALS_KEY, []),
    checkIns: [],
    staffMembers: [],
    source: 'local',
  };
}

export async function registerTeamSubmission(payload: RegistrationPayload): Promise<{
  ok: boolean;
  teamCode: string;
  driveFolderUrl: string;
  syncedVia: 'apps_script' | 'direct_google_form';
  error?: string;
}> {
  const cfg = getConfig();

  // 1. หากตั้งค่า Google Apps Script URL แล้ว -> อัปโหลดไฟล์เข้า Drive + บันทึก Sheet + ยิงเข้า Google Form เดิมครบในครั้งเดียว
  if (cfg.scriptUrl.trim()) {
    try {
      const res = await fetch(cfg.scriptUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'registerTeam', payload }),
      });
      const data = await res.json();
      if (data && data.ok) {
        return {
          ok: true,
          teamCode: data.teamCode,
          driveFolderUrl: data.driveFolderUrl || payload.driveFolderUrl,
          syncedVia: 'apps_script',
        };
      }
      return {
        ok: false,
        teamCode: '',
        driveFolderUrl: '',
        syncedVia: 'apps_script',
        error: data?.error || 'ไม่สามารถส่งข้อมูลไปยัง Google Apps Script ได้',
      };
    } catch (e) {
      return {
        ok: false,
        teamCode: '',
        driveFolderUrl: '',
        syncedVia: 'apps_script',
        error: `เชื่อมต่อ Google Apps Script ไม่สำเร็จ: ${String(e)}`,
      };
    }
  }

  // 2. กรณียังไม่ได้ใส่ Script URL -> ยิงตรงเข้า Google Form ตัวเดิม (บันทึกเข้า Google Sheet ของฟอร์มทันที) + เก็บในระบบหน้าเว็บ
  const finalDriveUrl =
    payload.driveFolderUrl.trim() ||
    `[อัปโหลดผ่านหน้าเว็บ ${payload.uploadedFiles?.length || 0} ไฟล์ — รอเชื่อมต่อ Apps Script Drive]`;

  await submitDirectToGoogleForm(payload, finalDriveUrl);

  const currentTeams = readLocal<RegisteredTeam[]>(LS_TEAMS_KEY, []);
  const currentScores = readLocal<MissionRecordScore[]>(LS_SCORES_KEY, []);

  const usedCodes = new Set<string>();
  let maxTeamNum = 0;
  for (const code of [...currentTeams.map((t) => t.teamCode), ...currentScores.map((s) => s.teamCode)]) {
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) continue;
    usedCodes.add(normalized);
    const match = normalized.match(/^CE70-(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxTeamNum) maxTeamNum = num;
    }
  }
  let nextIndex = maxTeamNum + 1;
  let teamCode = `CE70-${String(nextIndex).padStart(3, '0')}`;
  while (usedCodes.has(teamCode)) {
    nextIndex += 1;
    teamCode = `CE70-${String(nextIndex).padStart(3, '0')}`;
  }
  const validMembers = payload.members.filter((m) => m.fullName.trim() !== '');

  const newTeam: RegisteredTeam = {
    id: teamCode,
    teamCode,
    submittedAt: new Date().toISOString(),
    teamName: payload.teamName.trim(),
    school: payload.school.trim(),
    district: payload.district.trim(),
    province: payload.province.trim(),
    category: payload.category || 'ระดับ ม.ปลาย / ปวช. / ปวส.',
    robotName: payload.robotName.trim(),
    boardType: payload.boardType || '',
    memberCount: validMembers.length,
    mentorName: payload.mentorName.trim(),
    status: 'pending',
    group: '',
    email: payload.email.trim(),
    primaryPhone: payload.primaryPhone.trim(),
    driveFolderUrl: finalDriveUrl,
  };

  const newScore: MissionRecordScore = {
    teamId: teamCode,
    teamCode,
    teamName: newTeam.teamName,
    school: newTeam.school,
    robotName: newTeam.robotName,
    round1Score: null,
    round1TimeSec: null,
    round2Score: null,
    round2TimeSec: null,
    round3Score: null,
    round3TimeSec: null,
    bestScore: 0,
    bestTimeSec: null,
    suddenDeathScore: null,
    suddenDeathTimeSec: null,
  };

  localStorage.setItem(LS_TEAMS_KEY, JSON.stringify([newTeam, ...currentTeams]));
  localStorage.setItem(LS_SCORES_KEY, JSON.stringify([...currentScores, newScore]));

  return {
    ok: true,
    teamCode,
    driveFolderUrl: finalDriveUrl,
    syncedVia: 'direct_google_form',
  };
}

export async function verifyAdminPasscode(
  adminKey: string,
  staffCode = ''
): Promise<{
  ok: boolean;
  sessionToken?: string;
  expiresAt?: number;
  staffCode?: string;
  username?: string;
  fullName?: string;
  roleTitle?: string;
  isAdmin?: boolean;
  canCheckIn?: boolean;
  error?: string;
}> {
  const remainingSec = getLoginLockoutRemainingSec();
  if (remainingSec > 0) {
    return {
      ok: false,
      error: `พยายามเข้าสู่ระบบผิดหลายครั้งเกินกำหนด กรุณารอ ${remainingSec} วินาทีแล้วลองใหม่`,
    };
  }

  const cleanUser = staffCode.trim();
  const cleanPass = adminKey.trim();
  if (!cleanUser || !cleanPass) {
    return {
      ok: false,
      error: 'กรุณาระบุชื่อผู้ใช้และรหัสผ่านให้ครบถ้วน',
    };
  }

  const cfg = getConfig();
  if (!cfg.scriptUrl.trim() || !isAllowedScriptUrl(cfg.scriptUrl)) {
    return {
      ok: false,
      error: 'ยังไม่ได้ตั้งค่า Google Apps Script URL ที่ปลอดภัย ไม่สามารถยืนยันตัวตนได้',
    };
  }

  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'verifyAdmin',
        adminKey: cleanPass,
        staffCode: cleanUser,
      }),
    });
    const data = await res.json();
    if (
      data &&
      data.ok &&
      typeof data.sessionToken === 'string' &&
      data.sessionToken.startsWith('v1.')
    ) {
      clearLoginFailures();
      const isAdmin = Boolean(data.isAdmin);
      return {
        ok: true,
        sessionToken: data.sessionToken,
        expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : undefined,
        staffCode: data.staffCode || 'ADMIN',
        username: data.username || (data.staffCode || 'admin').toLowerCase(),
        fullName: data.fullName || 'ผู้ดูแลระบบหลัก',
        roleTitle: data.roleTitle || 'Head Organizer',
        isAdmin,
        canCheckIn: data.canCheckIn !== undefined ? Boolean(data.canCheckIn) : isAdmin,
      };
    }
    const lockSec = recordFailedLoginAttempt();
    return {
      ok: false,
      error:
        data?.error ||
        (lockSec > 0
          ? `รหัสผ่านไม่ถูกต้องครบ 5 ครั้ง ระบบล็อกชั่วคราว ${lockSec} วินาที`
          : 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'),
    };
  } catch {
    return {
      ok: false,
      error: 'ไม่สามารถเชื่อมต่อระบบยืนยันตัวตนได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
    };
  }
}

export async function addStaffMemberAdmin(
  adminKey: string,
  staff: {
    fullName: string;
    roleTitle: string;
    phone?: string;
    passcode?: string;
    username?: string;
    accessRole?: 'admin' | 'staff';
  }
): Promise<{ ok: boolean; staff?: StaffMember; error?: string }> {
  const cfg = getConfig();
  if (!cfg.scriptUrl.trim()) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อระบบ Google Apps Script' };
  }
  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'addStaffMember', sessionToken: adminKey, adminKey, staffCode: getActiveStaffCode(), staff }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    if (data && data.ok) return { ok: true, staff: data.staff };
    return { ok: false, error: data?.error || 'เพิ่มรายชื่อสตาฟไม่สำเร็จ' };
  } catch (err) {
    return { ok: false, error: `เชื่อมต่อระบบไม่สำเร็จ: ${String(err)}` };
  }
}

export async function deleteStaffMemberAdmin(
  adminKey: string,
  staffCode: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getConfig();
  if (!cfg.scriptUrl.trim()) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อระบบ Google Apps Script' };
  }
  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'deleteStaffMember', sessionToken: adminKey, adminKey, actorStaffCode: getActiveStaffCode(), staffCode }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return { ok: Boolean(data && data.ok), error: data?.error };
  } catch (err) {
    return { ok: false, error: `เชื่อมต่อระบบไม่สำเร็จ: ${String(err)}` };
  }
}

export async function updateTeamAdmin(
  adminKey: string,
  teamCode: string,
  patch: {
    status?: VerificationStatus;
    statusNote?: string;
    group?: 'A' | 'B' | 'C' | 'D' | '';
    notifyEmail?: boolean;
  }
): Promise<{ ok: boolean; emailSent?: boolean; emailError?: string }> {
  const cfg = getConfig();
  if (cfg.scriptUrl.trim()) {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updateTeamStatus', sessionToken: adminKey, adminKey, staffCode: getActiveStaffCode(), teamCode, ...patch }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return {
      ok: Boolean(data && data.ok),
      emailSent: Boolean(data && data.emailSent),
      emailError: data?.emailError || '',
    };
  }

  const teams = readLocal<RegisteredTeam[]>(LS_TEAMS_KEY, []);
  const updated = teams.map((t) => (t.teamCode === teamCode ? { ...t, ...patch } : t));
  localStorage.setItem(LS_TEAMS_KEY, JSON.stringify(updated));
  return { ok: true, emailSent: false };
}

export async function deleteTeamAdmin(
  adminKey: string,
  teamCode: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getConfig();
  if (cfg.scriptUrl.trim()) {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'deleteTeam', sessionToken: adminKey, adminKey, staffCode: getActiveStaffCode(), teamCode }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return { ok: Boolean(data && data.ok), error: data?.error };
  }
  const teams = readLocal<RegisteredTeam[]>(LS_TEAMS_KEY, []);
  localStorage.setItem(
    LS_TEAMS_KEY,
    JSON.stringify(teams.filter((t) => t.teamCode !== teamCode))
  );
  return { ok: true };
}

export async function broadcastScheduleEmailAdmin(
  adminKey: string,
  subject: string,
  message: string
): Promise<{ ok: boolean; sentCount?: number; failedCount?: number; lastError?: string; error?: string }> {
  const cfg = getConfig();
  if (!cfg.scriptUrl.trim()) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อระบบ Google Apps Script' };
  }
  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'broadcastScheduleEmail',
        sessionToken: adminKey,
        adminKey,
        staffCode: getActiveStaffCode(),
        subject,
        message,
      }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    if (data && data.ok) {
      return {
        ok: true,
        sentCount: Number(data.sentCount || 0),
        failedCount: Number(data.failedCount || 0),
        lastError: data.lastError || '',
      };
    }
    return { ok: false, error: data?.error || 'ไม่สามารถส่งอีเมลแจ้งเตือนได้' };
  } catch (err) {
    return { ok: false, error: `เชื่อมต่อระบบไม่สำเร็จ: ${String(err)}` };
  }
}

export function getRoundEntries(score: MissionRecordScore): { score: number; timeSec: number | null }[] {
  const entries: { score: number; timeSec: number | null }[] = [];
  if (score.round1Score !== null && score.round1Score !== undefined) {
    entries.push({ score: score.round1Score, timeSec: score.round1TimeSec ?? null });
  }
  if (score.round2Score !== null && score.round2Score !== undefined) {
    entries.push({ score: score.round2Score, timeSec: score.round2TimeSec ?? null });
  }
  if (score.round3Score !== null && score.round3Score !== undefined) {
    entries.push({ score: score.round3Score, timeSec: score.round3TimeSec ?? null });
  }
  return entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.timeSec ?? 999999) - (b.timeSec ?? 999999);
  });
}

export function compareMissionScores(a: MissionRecordScore, b: MissionRecordScore): number {
  if (a.disqualified && !b.disqualified) return 1;
  if (!a.disqualified && b.disqualified) return -1;
  if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
  const ta = a.bestTimeSec ?? 999999;
  const tb = b.bestTimeSec ?? 999999;
  if (ta !== tb) return ta - tb;

  // Tie-break ข้อ 14.2: คะแนนในรอบรองลงมา
  const aEntries = getRoundEntries(a);
  const bEntries = getRoundEntries(b);
  const aSecond = aEntries[1]?.score ?? -999999;
  const bSecond = bEntries[1]?.score ?? -999999;
  if (bSecond !== aSecond) return bSecond - aSecond;

  const aThird = aEntries[2]?.score ?? -999999;
  const bThird = bEntries[2]?.score ?? -999999;
  if (bThird !== aThird) return bThird - aThird;

  // Tie-break ข้อ 14.3: รอบพิเศษ (Sudden Death)
  const aSd = a.suddenDeathScore ?? -999999;
  const bSd = b.suddenDeathScore ?? -999999;
  if (bSd !== aSd) return bSd - aSd;
  return (a.suddenDeathTimeSec ?? 999999) - (b.suddenDeathTimeSec ?? 999999);
}

export async function updateMissionRecordAdmin(
  adminKey: string,
  score: MissionRecordScore
): Promise<boolean> {
  const entries = getRoundEntries(score);
  const bestScore = entries.length > 0 ? entries[0].score : 0;
  const bestTimeSec = entries.length > 0 ? entries[0].timeSec : null;
  const normalized: MissionRecordScore = { ...score, bestScore, bestTimeSec };

  const cfg = getConfig();
  if (cfg.scriptUrl.trim()) {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updateRecordScore', sessionToken: adminKey, adminKey, staffCode: getActiveStaffCode(), score: normalized }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return Boolean(data && data.ok);
  }

  const scores = readLocal<MissionRecordScore[]>(LS_SCORES_KEY, []);
  const exists = scores.some((s) => s.teamCode === normalized.teamCode);
  const updated = exists
    ? scores.map((s) => (s.teamCode === normalized.teamCode ? normalized : s))
    : [...scores, normalized];
  localStorage.setItem(LS_SCORES_KEY, JSON.stringify(updated));
  return true;
}

export async function saveArenaStateAdmin(
  adminKey: string,
  leagueMatches: LeagueMatch[],
  knockoutSlots: KnockoutSlot[]
): Promise<boolean> {
  const cfg = getConfig();
  if (cfg.scriptUrl.trim()) {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'saveArenaState', sessionToken: adminKey, adminKey, staffCode: getActiveStaffCode(), leagueMatches, knockoutSlots }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return Boolean(data && data.ok);
  }

  localStorage.setItem(LS_LEAGUE_KEY, JSON.stringify(leagueMatches));
  localStorage.setItem(LS_KNOCKOUT_KEY, JSON.stringify(knockoutSlots));
  return true;
}

export async function submitMatchAppeal(appeal: {
  teamCode: string;
  teamName: string;
  contactPhone: string;
  matchRef: string;
  detail: string;
  _hp?: string;
}): Promise<{ ok: boolean; appealId: string; error?: string }> {
  const cfg = getConfig();
  if (cfg.scriptUrl.trim() && isAllowedScriptUrl(cfg.scriptUrl)) {
    try {
      const res = await fetch(cfg.scriptUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'submitAppeal', appeal }),
      });
      const data = await res.json();
      if (data && data.ok) return { ok: true, appealId: data.appealId };
      return { ok: false, appealId: '', error: data?.error || 'ไม่สามารถส่งคำร้องได้' };
    } catch {
      return { ok: false, appealId: '', error: 'ไม่สามารถเชื่อมต่อระบบรับคำร้องได้ กรุณาลองใหม่' };
    }
  }

  const appealId = `AP-${Date.now().toString().slice(-6)}`;
  const appeals = readLocal<AppealSubmission[]>(LS_APPEALS_KEY, []);
  const item: AppealSubmission = {
    id: appealId,
    createdAt: new Date().toISOString(),
    teamCode: appeal.teamCode,
    teamName: appeal.teamName,
    contactPhone: appeal.contactPhone,
    matchRef: appeal.matchRef,
    detail: appeal.detail,
    status: 'pending',
  };
  localStorage.setItem(LS_APPEALS_KEY, JSON.stringify([item, ...appeals]));
  return { ok: true, appealId };
}

export async function uploadTeamDocuments(params: {
  teamCode: string;
  verifyPhone: string;
  files: import('../types').UploadedFilePayload[];
}): Promise<{
  ok: boolean;
  teamCode?: string;
  teamName?: string;
  uploadedCount?: number;
  fileNames?: string[];
  error?: string;
}> {
  const cfg = getConfig();
  const teamQuery = params.teamCode.trim();
  const normalizedPhone = params.verifyPhone.replace(/\D/g, '');

  if (!teamQuery) {
    return { ok: false, error: 'กรุณาระบุชื่อทีม' };
  }
  if (normalizedPhone.length < 9) {
    return { ok: false, error: 'กรุณาระบุเบอร์โทรศัพท์ติดต่อหลักหรือเบอร์โค้ชให้ถูกต้อง' };
  }
  if (!params.files.length) {
    return { ok: false, error: 'กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์' };
  }

  if (cfg.scriptUrl.trim()) {
    try {
      const res = await fetch(cfg.scriptUrl.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'uploadTeamFiles',
          teamCode: teamQuery,
          teamName: teamQuery,
          verifyPhone: params.verifyPhone.trim(),
          files: params.files,
        }),
      });
      const data = await res.json();
      if (data && data.ok) {
        return {
          ok: true,
          teamCode: data.teamCode,
          teamName: data.teamName,
          uploadedCount: data.uploadedCount,
          fileNames: data.fileNames || [],
        };
      }
      return { ok: false, error: data?.error || 'ไม่สามารถอัปโหลดไฟล์เข้าโฟลเดอร์ทีมได้' };
    } catch (err) {
      return { ok: false, error: `เชื่อมต่อ Google Apps Script ไม่สำเร็จ: ${String(err)}` };
    }
  }

  // โหมดพรีวิว/ทดสอบในเครื่อง (ยังไม่เชื่อมต่อ Apps Script URL)
  const teams = readLocal<RegisteredTeam[]>(LS_TEAMS_KEY, []);
  const qLower = teamQuery.toLowerCase();
  const target = teams.find(
    (t) => t.teamCode.toLowerCase() === qLower || t.teamName.toLowerCase() === qLower
  );
  if (!target) {
    return { ok: false, error: `ไม่พบชื่อทีม "${teamQuery}" ในระบบ` };
  }
  if (target.primaryPhone) {
    const savedPhone = target.primaryPhone.replace(/\D/g, '').replace(/^0+/, '');
    const inputClean = normalizedPhone.replace(/^0+/, '');
    if (savedPhone && savedPhone !== inputClean) {
      return { ok: false, error: 'เบอร์โทรศัพท์ไม่ตรงกับข้อมูลที่ลงทะเบียนไว้ของทีมนี้' };
    }
  }
  const updated = teams.map((t) =>
    t.teamCode === target.teamCode
      ? {
          ...t,
          status: t.status === 'revision' ? ('pending' as VerificationStatus) : t.status,
          statusNote: `อัปโหลดเอกสารเพิ่ม ${params.files.length} ไฟล์ (โหมดทดสอบในเครื่อง)`,
        }
      : t
  );
  localStorage.setItem(LS_TEAMS_KEY, JSON.stringify(updated));
  return {
    ok: true,
    teamCode: target.teamCode,
    teamName: target.teamName,
    uploadedCount: params.files.length,
    fileNames: params.files.map((f) => f.name),
  };
}

export async function fetchTeamBadgesByCode(params: {
  teamCode: string;
  verifyPhone: string;
}): Promise<{
  ok: boolean;
  teamCode?: string;
  teamName?: string;
  school?: string;
  province?: string;
  robotName?: string;
  mentorName?: string;
  members?: TeamMemberInput[];
  error?: string;
}> {
  const cfg = getConfig();
  const teamQuery = params.teamCode.trim();
  const normalizedPhone = params.verifyPhone.replace(/\D/g, '');
  if (!teamQuery || normalizedPhone.length < 9) {
    return { ok: false, error: 'กรุณาระบุชื่อทีมและเบอร์โทรศัพท์ที่ลงทะเบียนไว้ให้ถูกต้อง' };
  }
  if (!cfg.scriptUrl.trim()) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อระบบ Google Apps Script' };
  }
  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'getTeamBadges',
        teamCode: teamQuery,
        teamName: teamQuery,
        verifyPhone: params.verifyPhone.trim(),
      }),
    });
    const data = await res.json();
    if (data && data.ok) {
      return {
        ok: true,
        teamCode: data.teamCode,
        teamName: data.teamName,
        school: data.school,
        province: data.province,
        robotName: data.robotName,
        mentorName: data.mentorName,
        members: data.members || [],
      };
    }
    return { ok: false, error: data?.error || 'ไม่พบข้อมูลบัตรของทีมนี้' };
  } catch (err) {
    return { ok: false, error: `เชื่อมต่อระบบไม่สำเร็จ: ${String(err)}` };
  }
}

export async function checkInBadgeAdmin(
  adminKey: string,
  badgeCode: string
): Promise<{
  ok: boolean;
  alreadyCheckedIn?: boolean;
  record?: CheckInRecord;
  error?: string;
}> {
  const cfg = getConfig();
  const cleanCode = badgeCode.trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: 'กรุณาระบุหรือสแกนรหัสบัตร' };
  }
  if (!cfg.scriptUrl.trim()) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อระบบ Google Apps Script' };
  }
  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'checkInBadge',
        sessionToken: adminKey,
        adminKey,
        staffCode: getActiveStaffCode(),
        badgeCode: cleanCode,
      }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    if (data && data.ok) {
      return {
        ok: true,
        alreadyCheckedIn: Boolean(data.alreadyCheckedIn),
        record: data.record,
      };
    }
    return { ok: false, error: data?.error || 'ไม่สามารถเช็คชื่อบัตรนี้ได้' };
  } catch (err) {
    return { ok: false, error: `เชื่อมต่อระบบไม่สำเร็จ: ${String(err)}` };
  }
}

export async function uncheckInBadgeAdmin(
  adminKey: string,
  badgeCode: string
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getConfig();
  const cleanCode = badgeCode.trim().toUpperCase();
  if (!cleanCode) {
    return { ok: false, error: 'กรุณาระบุรหัสบัตร' };
  }
  if (!cfg.scriptUrl.trim()) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อระบบ Google Apps Script' };
  }
  try {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'uncheckInBadge',
        sessionToken: adminKey,
        adminKey,
        staffCode: getActiveStaffCode(),
        badgeCode: cleanCode,
      }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return { ok: Boolean(data && data.ok), error: data?.error };
  } catch (err) {
    return { ok: false, error: `เชื่อมต่อระบบไม่สำเร็จ: ${String(err)}` };
  }
}

export function exportCheckInsToCsv(checkIns: CheckInRecord[]): void {
  downloadCsvFile(
    `CE-NPU-CheckIns-${new Date().toISOString().slice(0, 10)}.csv`,
    ['รหัสบัตร', 'รหัสทีม', 'ประเภท', 'ชื่อ-นามสกุล', 'ระดับชั้น/ตำแหน่ง', 'ชื่อทีม', 'โรงเรียน', 'เวลาเช็คชื่อ'],
    checkIns.map((c) => [
      c.badgeCode,
      c.teamCode,
      c.role === 'mentor'
        ? 'อาจารย์ผู้ควบคุมทีม (บัตรสีดำ)'
        : c.role === 'staff'
        ? 'ทีมงาน / สตาฟ (บัตรสตาฟ)'
        : 'นักเรียนผู้เข้าแข่งขัน (บัตรสีขาว)',
      c.personName,
      c.grade,
      c.teamName,
      c.school,
      c.checkedInAt ? new Date(c.checkedInAt).toLocaleString('th-TH') : '',
    ])
  );
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function testBackendConnection(
  scriptUrl: string,
  adminToken = ''
): Promise<{
  ok: boolean;
  sheetName?: string;
  rootDriveFolderUrl?: string;
  error?: string;
}> {
  const trimmed = scriptUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'กรุณาวาง Google Apps Script Web App URL ก่อนทดสอบ' };
  }
  if (!isAllowedScriptUrl(trimmed)) {
    return {
      ok: false,
      error: 'URL ไม่ถูกต้องหรือไม่ปลอดภัย — อนุญาตเฉพาะ https://script.google.com/macros/s/.../exec เท่านั้น',
    };
  }
  const effectiveToken = adminToken || getStaffSession()?.adminKey || '';
  if (!effectiveToken || !effectiveToken.startsWith('v1.')) {
    return {
      ok: false,
      error: 'กรุณาเข้าสู่ระบบผู้ดูแลระบบก่อนทดสอบการเชื่อมต่อ',
    };
  }
  try {
    const res = await fetch(trimmed, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'ping',
        sessionToken: effectiveToken,
        adminKey: effectiveToken,
        staffCode: getActiveStaffCode(),
      }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    if (data && data.ok) {
      return {
        ok: true,
        sheetName: data.sheetName || 'Google Sheets',
        rootDriveFolderUrl: data.rootDriveFolderUrl || '',
      };
    }
    return { ok: false, error: data?.error || 'การตอบกลับจาก Apps Script ไม่ถูกต้อง' };
  } catch (err) {
    return { ok: false, error: `ไม่สามารถเชื่อมต่อได้: ${String(err)}` };
  }
}

export async function updateAppealStatusAdmin(
  adminKey: string,
  appealId: string,
  status: 'pending' | 'resolved'
): Promise<boolean> {
  const cfg = getConfig();
  if (cfg.scriptUrl.trim()) {
    const res = await fetch(cfg.scriptUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updateAppealStatus', sessionToken: adminKey, adminKey, staffCode: getActiveStaffCode(), appealId, status }),
    });
    const data = await res.json();
    handleSessionExpiredResponse(data);
    return Boolean(data && data.ok);
  }

  const appeals = readLocal<AppealSubmission[]>(LS_APPEALS_KEY, []);
  const next = appeals.map((a) => (a.id === appealId ? { ...a, status } : a));
  localStorage.setItem(LS_APPEALS_KEY, JSON.stringify(next));
  return true;
}

function csvCell(v: unknown): string {
  return sanitizeCsvCell(v);
}

function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]): void {
  const bom = '\uFEFF';
  const lines = [
    headers.map(csvCell).join(','),
    ...rows.map((r) => r.map(csvCell).join(',')),
  ];
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTeamsToCsv(teams: RegisteredTeam[]): void {
  const statusLabel = (s: VerificationStatus) =>
    s === 'verified' ? 'เอกสารครบถ้วน' : s === 'revision' ? 'ขอแก้ไขเอกสาร' : 'รอตรวจสอบ';
  downloadCsvFile(
    `CE-NPU-Teams-${new Date().toISOString().slice(0, 10)}.csv`,
    ['รหัสทีม', 'ชื่อทีม', 'โรงเรียน', 'จังหวัด', 'ชื่อหุ่นยนต์', 'จำนวนสมาชิก', 'อาจารย์ผู้ควบคุม', 'กลุ่มลีก', 'สถานะเอกสาร', 'เบอร์ติดต่อ', 'ลิงก์ Google Drive'],
    teams.map((t) => [
      t.teamCode,
      t.teamName,
      t.school,
      t.province,
      t.robotName,
      t.memberCount,
      t.mentorName,
      t.group ? `Group ${t.group}` : '-',
      statusLabel(t.status),
      t.primaryPhone || '',
      t.driveFolderUrl || '',
    ])
  );
}

export function exportScoresToCsv(scores: MissionRecordScore[]): void {
  const sorted = [...scores].sort(compareMissionScores);
  downloadCsvFile(
    `CE-NPU-Scoreboard-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      'อันดับ',
      'รหัสทีม',
      'ชื่อทีม',
      'โรงเรียน',
      'ชื่อหุ่นยนต์',
      'รอบ 1 (แต้ม)',
      'รอบ 1 (วินาที)',
      'รอบ 2 (แต้ม)',
      'รอบ 2 (วินาที)',
      'รอบ 3 (แต้ม)',
      'รอบ 3 (วินาที)',
      'คะแนนดีที่สุด',
      'เวลาดีที่สุด (วินาที)',
      'Sudden Death (แต้ม)',
      'สถานะ',
    ],
    sorted.map((s, idx) => [
      s.disqualified ? 'DQ' : idx + 1,
      s.teamCode,
      s.teamName,
      s.school,
      s.robotName,
      s.round1Score ?? '',
      s.round1TimeSec ?? '',
      s.round2Score ?? '',
      s.round2TimeSec ?? '',
      s.round3Score ?? '',
      s.round3TimeSec ?? '',
      s.bestScore,
      s.bestTimeSec ?? '',
      s.suddenDeathScore ?? '',
      s.disqualified ? 'ตัดสิทธิ์ (DQ)' : 'ปกติ',
    ])
  );
}

export function openPrintableTeamSheet(teams: RegisteredTeam[]): void {
  const rowsHtml = teams
    .map(
      (t, i) => `
      <tr>
        <td style="text-align:center">${i + 1}</td>
        <td style="font-family:monospace;font-weight:700">${escapeHtml(t.teamCode)}</td>
        <td><strong>${escapeHtml(t.teamName)}</strong><br/><small style="color:#555">${escapeHtml(t.robotName)}</small></td>
        <td>${escapeHtml(t.school)}<br/><small style="color:#555">${escapeHtml(t.province)}</small></td>
        <td>${escapeHtml(t.mentorName)}<br/><small style="color:#555">${escapeHtml(t.primaryPhone || '-')}</small></td>
        <td style="text-align:center">${t.group ? `Group ${escapeHtml(t.group)}` : '-'}</td>
        <td style="width:120px"></td>
      </tr>`
    )
    .join('');

  openSafePrintWindow(
    `<!doctype html>
  <html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>ใบเซ็นชื่อลงทะเบียนทีมเข้าแข่งขัน — EDU ZERO ERROR ภารกิจไร้พลาด</title>
    <style>
      body { font-family: 'IBM Plex Sans Thai', -apple-system, sans-serif; padding: 24px; color: #111; }
      h1 { font-size: 18px; margin: 0 0 4px; }
      p { font-size: 12px; color: #555; margin: 0 0 16px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #cbd5e1; padding: 8px; vertical-align: top; text-align: left; }
      th { background: #f1f5f9; font-weight: 700; }
      @media print { button { display: none; } body { padding: 0; } }
    </style>
  </head>
  <body>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <div>
        <h1>ใบลงทะเบียนรายงานตัวผู้เข้าแข่งขัน — EDU ZERO ERROR ภารกิจไร้พลาด</h1>
        <p>สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม • วันที่ 18 มกราคม 2570 • จำนวน ${teams.length} ทีม</p>
      </div>
      <button type="button" data-print-trigger style="padding:8px 16px;background:#d71920;color:#fff;border:0;border-radius:8px;cursor:pointer;font-weight:700;">พิมพ์เอกสาร</button>
    </div>
    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center">#</th>
          <th style="width:88px">รหัสทีม</th>
          <th>ชื่อทีม / หุ่นยนต์</th>
          <th>สถานศึกษา</th>
          <th>อาจารย์ผู้ควบคุม / โทร</th>
          <th style="width:72px;text-align:center">สายกลุ่ม</th>
          <th style="width:120px;text-align:center">ลายเซ็นรายงานตัว</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </body>
  </html>`,
    960,
    720
  );
}
