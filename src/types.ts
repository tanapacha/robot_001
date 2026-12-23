export type PageId = 'home' | 'rules' | 'register' | 'teams' | 'scoreboard' | 'admin';

export interface TeamMemberInput {
  fullName: string;
  age: string;
  grade: string;
  emergencyPhone: string;
  medicalNote: string;
}

export interface UploadedFilePayload {
  name: string;
  mimeType: string;
  size: number;
  base64: string;
  category: 'id_card' | 'school_letter' | 'robot_photo' | 'other';
}

export interface RegistrationPayload {
  teamCode?: string;
  email: string;
  teamName: string;
  school: string;
  category: string;
  district: string;
  province: string;
  primaryPhone: string;
  lineId: string;
  members: TeamMemberInput[];
  mentorName: string;
  mentorPhone: string;
  mentorEmail: string;
  robotName: string;
  boardType?: 'Arduino UNO R3' | 'micro:bit' | '';
  attachmentMode: 'upload' | 'drive_link';
  driveFolderUrl: string;
  uploadedFiles?: UploadedFilePayload[];
  consents: [boolean, boolean, boolean];
  _hp?: string;
}

export type VerificationStatus = 'verified' | 'pending' | 'revision';

export interface RegisteredTeam {
  id: string;
  teamCode: string;
  submittedAt: string;
  teamName: string;
  school: string;
  district: string;
  province: string;
  category: string;
  robotName: string;
  boardType?: 'Arduino UNO R3' | 'micro:bit' | '';
  memberCount: number;
  mentorName: string;
  status: VerificationStatus;
  statusNote?: string;
  group?: 'A' | 'B' | 'C' | 'D' | '';
  // Public-safe badge fields (only for verified teams — no phone/email/medical data)
  badgeMembers?: TeamMemberInput[];
  // Admin-only fields (only returned/displayed when admin pin verified or local demo)
  primaryPhone?: string;
  email?: string;
  driveFolderUrl?: string;
  members?: TeamMemberInput[];
}

export type BadgeRole = 'student' | 'mentor' | 'staff';

export interface PersonBadge {
  badgeCode: string; // e.g. CE70-001-S1 or CE70-001-T1
  role: BadgeRole;
  personName: string;
  subtitle: string; // e.g. ม.5 or อาจารย์ผู้ควบคุมทีม
  teamCode: string;
  teamName: string;
  school: string;
  province?: string;
  robotName: string;
}

export interface CheckInRecord {
  badgeCode: string;
  teamCode: string;
  role: BadgeRole;
  personName: string;
  grade: string;
  teamName: string;
  school: string;
  checkedInAt: string;
}

export interface StaffMember {
  staffCode: string;
  username?: string;
  fullName: string;
  roleTitle: string;
  phone?: string;
  hasPasscode?: boolean;
  accessRole?: 'admin' | 'staff';
  createdAt?: string;
}

export interface StaffSession {
  adminKey: string;
  staffCode: string;
  username?: string;
  fullName: string;
  roleTitle: string;
  isAdmin: boolean;
  canCheckIn: boolean;
  loginAt?: number;
  expiresAt?: number;
  lastActiveAt?: number;
}

export interface LeagueMatch {
  id: string;
  group: 'A' | 'B' | 'C' | 'D';
  roundLabel: string;
  teamAId: string;
  teamBId: string;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | 'DRAW' | null;
  status: 'scheduled' | 'live' | 'completed';
}

export interface KnockoutSlot {
  id: string;
  stage: 'quarter' | 'semi' | 'final' | 'third';
  label: string;
  teamAName: string;
  teamBName: string;
  scoreA: number | null;
  scoreB: number | null;
  winnerSide: 'A' | 'B' | null;
  isOvertime?: boolean;
}

export interface MissionRecordScore {
  teamId: string;
  teamCode: string;
  teamName: string;
  school: string;
  robotName: string;
  round1Score: number | null;
  round1TimeSec: number | null;
  round2Score: number | null;
  round2TimeSec: number | null;
  round3Score: number | null;
  round3TimeSec: number | null;
  bestScore: number;
  bestTimeSec: number | null;
  suddenDeathScore?: number | null;
  suddenDeathTimeSec?: number | null;
  disqualified?: boolean;
  note?: string;
}

export interface AppealSubmission {
  id: string;
  createdAt: string;
  teamCode: string;
  teamName: string;
  contactPhone: string;
  matchRef: string;
  detail: string;
  status: 'pending' | 'reviewing' | 'resolved';
}

export interface CompetitionConfig {
  scriptUrl: string;
  registrationOpen: boolean;
  closeAtIso?: string;
  deadlineText: string;
  venueText: string;
  announcementBanner: string;
}
