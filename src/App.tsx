import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  FileText,
  Home,
  MessageCircle,
  Moon,
  Send,
  Shield,
  Sun,
  Trophy,
  Users,
} from 'lucide-react';
import {
  AppealSubmission,
  CheckInRecord,
  CompetitionConfig,
  KnockoutSlot,
  LeagueMatch,
  MissionRecordScore,
  PageId,
  RegisteredTeam,
  StaffMember,
} from './types';
import {
  CachedPublicBundle,
  fetchCompetitionData,
  getCachedPublicBundle,
  getConfig,
  getStaffSession,
} from './services/competitionService';
import { LineQrDialog } from './components/LineContactCard';
import { SlidingSegmentedControl } from './components/SlidingSegmentedControl';
import { useScrollReveal } from './hooks/useScrollReveal';
import { HomePage } from './pages/HomePage';
import { GOOGLE_DOC_URL, GOOGLE_FORM_SHORT_URL } from './data/rulesData';

const RulesPage = lazy(() =>
  import('./pages/RulesPage').then((m) => ({ default: m.RulesPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const TeamsPage = lazy(() =>
  import('./pages/TeamsPage').then((m) => ({ default: m.TeamsPage }))
);
const ScoreboardPage = lazy(() =>
  import('./pages/ScoreboardPage').then((m) => ({ default: m.ScoreboardPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

const PageLoadFallback: React.FC = () => (
  <div
    className="bento-card"
    role="status"
    aria-live="polite"
    style={{
      padding: '3rem 1.5rem',
      textAlign: 'center',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '0.85rem',
      minHeight: '320px',
    }}
  >
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="16"
        cy="16"
        r="12"
        stroke="var(--hairline-strong)"
        strokeWidth="3"
      />
      <path
        d="M16 4a12 12 0 0 1 12 12"
        stroke="var(--brand-red)"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 16 16"
          to="360 16 16"
          dur="0.8s"
          repeatCount="indefinite"
        />
      </path>
    </svg>
    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
      กำลังโหลดหน้า...
    </div>
  </div>
);

function pageFromHash(): PageId {
  const h = window.location.hash.replace('#', '').split('?')[0].trim() as PageId;
  if (['home', 'rules', 'register', 'teams', 'scoreboard', 'admin'].includes(h)) {
    return h;
  }
  return 'home';
}

export const App: React.FC = () => {
  const initialCacheRef = useRef<CachedPublicBundle | null | undefined>(undefined);
  if (initialCacheRef.current === undefined) {
    initialCacheRef.current = getCachedPublicBundle();
  }
  const initialCache = initialCacheRef.current;
  const hasSyncedDataRef = useRef<boolean>(Boolean(initialCache));

  const [activePage, setActivePage] = useState<PageId>(pageFromHash);
  const [config, setConfig] = useState<CompetitionConfig>(() => {
    const base = getConfig();
    if (!initialCache?.remoteConfig) return base;
    return {
      ...base,
      ...initialCache.remoteConfig,
      scriptUrl: base.scriptUrl,
    };
  });
  const [teams, setTeams] = useState<RegisteredTeam[]>(() => initialCache?.teams ?? []);
  const [recordScores, setRecordScores] = useState<MissionRecordScore[]>(
    () => initialCache?.recordScores ?? []
  );
  const [leagueMatches, setLeagueMatches] = useState<LeagueMatch[]>([]);
  const [knockoutSlots, setKnockoutSlots] = useState<KnockoutSlot[]>([]);
  const [appeals, setAppeals] = useState<AppealSubmission[]>([]);
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [dataSource, setDataSource] = useState<'apps_script' | 'local'>(() =>
    initialCache ? 'apps_script' : 'local'
  );
  const [rootDriveFolderUrl, setRootDriveFolderUrl] = useState<string>('');
  const [emailQuota, setEmailQuota] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => !initialCache);
  const [headerHidden, setHeaderHidden] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const footerLineDialogRef = useRef<HTMLDialogElement>(null);
  const [theme, setTheme] = useState<'pearl' | 'obsidian'>(() => {
    try {
      const saved = localStorage.getItem('cenpu_glass_theme_v6');
      if (saved === 'obsidian' || saved === 'pearl') return saved;
    } catch {
      // ignore
    }
    return 'pearl';
  });

  useEffect(() => {
    if (theme === 'obsidian') {
      document.documentElement.setAttribute('data-theme', 'obsidian');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem('cenpu_glass_theme_v6', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'pearl' ? 'obsidian' : 'pearl'));

  useScrollReveal(`${activePage}-${teams.length}`);

  const loadData = useCallback(async (adminKey = '', staffCode = '', silent = false) => {
    if (!silent) {
      setIsLoading(true);
    }
    const saved = !adminKey ? getStaffSession() : null;
    const effectiveKey = adminKey || saved?.adminKey || '';
    const effectiveCode = staffCode || (saved?.staffCode !== 'ADMIN' ? saved?.staffCode || '' : '');
    const bundle = await fetchCompetitionData(effectiveKey, effectiveCode);
    if (bundle.source === 'apps_script') {
      hasSyncedDataRef.current = true;
    }
    const preserveHydratedCache =
      bundle.source === 'local' && bundle.teams.length === 0 && hasSyncedDataRef.current;
    if (!preserveHydratedCache) {
      setTeams(bundle.teams);
      setRecordScores(bundle.recordScores);
      setLeagueMatches(bundle.leagueMatches);
      setKnockoutSlots(bundle.knockoutSlots);
      setAppeals(bundle.appeals);
      setCheckIns(bundle.checkIns);
      setStaffMembers(bundle.staffMembers);
      setDataSource(bundle.source);
    }
    if (bundle.rootDriveFolderUrl) {
      setRootDriveFolderUrl(bundle.rootDriveFolderUrl);
    }
    if (bundle.emailQuota !== undefined) {
      setEmailQuota(bundle.emailQuota);
    }
    if (bundle.remoteConfig) {
      setConfig((prev) => ({
        ...prev,
        ...bundle.remoteConfig,
        scriptUrl: prev.scriptUrl,
      }));
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadData('', '', Boolean(initialCacheRef.current));
  }, [loadData]);

  useEffect(() => {
    const onHash = () => setActivePage(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const y = Math.max(0, Math.min(window.scrollY, maxScroll));
      setIsScrolled(y > 24);
      if (Math.abs(y - lastY) < 8) return;
      setHeaderHidden(y > lastY && y > 100);
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navigate = (page: PageId) => {
    const applyNav = () => {
      window.location.hash = page === 'home' ? '' : page;
      setActivePage(page);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => void;
    };
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (docWithVT.startViewTransition && !prefersReduced && page !== activePage) {
      docWithVT.startViewTransition(() => {
        applyNav();
      });
    } else {
      applyNav();
    }
  };

  const navOptions: { id: PageId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'ภาพรวม', shortLabel: 'หน้าแรก', icon: <Home size={18} aria-hidden="true" /> },
    { id: 'rules', label: 'กติกา', shortLabel: 'กติกา', icon: <FileText size={18} aria-hidden="true" /> },
    { id: 'register', label: 'สมัครแข่งขัน', shortLabel: 'สมัคร', icon: <Send size={18} aria-hidden="true" /> },
    { id: 'teams', label: `รายชื่อทีม (${teams.length})`, shortLabel: 'ทีมสมัคร', icon: <Users size={18} aria-hidden="true" /> },
    { id: 'scoreboard', label: 'ผลคะแนนสด', shortLabel: 'คะแนนสด', icon: <Trophy size={18} aria-hidden="true" /> },
  ];

  return (
    <>
      {/* AMBIENT MESH LIGHT CANVAS FOR LIQUID GLASS REFRACTION */}
      <div className="ambient-glass-canvas" aria-hidden="true">
        <span className="ambient-orb ambient-orb-1" />
        <span className="ambient-orb ambient-orb-2" />
        <span className="ambient-orb ambient-orb-3" />
      </div>

      <div className="app-shell-root">
        {/* FLOATING LIQUID GLASS CAPSULE HEADER */}
        <header
          className={`site-header ${headerHidden ? 'is-hidden' : ''} ${
            isScrolled ? 'is-scrolled' : ''
          }`}
        >
        <div className="container header-inner">
          <button
            type="button"
            className="brand-lockup"
            onClick={() => navigate('home')}
            aria-label="กลับสู่หน้าแรก EDU ZERO ERROR ภารกิจไร้พลาด สาขาวิชาคอมพิวเตอร์ศึกษา ม.นครพนม"
          >
            <div className="brand-logos">
              <img
                src="./logos/edu-npu-logo.png"
                alt=""
                className="brand-logo-clean"
                height={34}
              />
              <span className="brand-divider" aria-hidden="true" />
              <img
                src="./logos/ce-npu-logo.png"
                alt=""
                className="brand-logo-clean"
                height={34}
              />
            </div>
            <div className="brand-title-group">
              <span className="brand-kicker">CE • NPU 2570</span>
              <span className="brand-name">EDU ZERO ERROR</span>
            </div>
          </button>

          <SlidingSegmentedControl
            variant="nav"
            ariaLabel="เมนูหลัก"
            value={activePage}
            onChange={navigate}
            options={navOptions.map((n) => ({ id: n.id, label: n.label }))}
          />

          <div className="header-actions">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={
                theme === 'pearl'
                  ? 'สลับเป็นโหมด Obsidian Liquid Glass (มืด)'
                  : 'สลับเป็นโหมด Pearl Liquid Glass (สว่าง)'
              }
              title={theme === 'pearl' ? 'โหมด Obsidian Glass (มืด)' : 'โหมด Pearl Glass (สว่าง)'}
            >
              {theme === 'pearl' ? (
                <Moon size={16} aria-hidden="true" />
              ) : (
                <Sun size={16} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${activePage === 'admin' ? 'btn-dark' : 'btn-ghost'}`}
              aria-current={activePage === 'admin' ? 'page' : undefined}
              onClick={() => navigate('admin')}
              title="ระบบจัดการสำหรับกรรมการและสตาฟ"
            >
              <Shield size={15} aria-hidden="true" />
              <span>สตาฟ</span>
            </button>
            {activePage !== 'register' && (
              <button
                type="button"
                className="btn btn-primary btn-sm header-cta-desktop"
                onClick={() => navigate('register')}
              >
                สมัครเลย
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT (Full-bleed for Home Keynote Stage, Container for inner pages) */}
      <main style={{ flex: 1 }}>
        {activePage === 'home' ? (
          <HomePage
            onNavigate={navigate}
            teams={teams}
            recordScores={recordScores}
            config={config}
          />
        ) : (
          <div className="container main-page-wrap">
            <Suspense fallback={<PageLoadFallback />}>
              {activePage === 'rules' && <RulesPage onNavigate={navigate} />}
              {activePage === 'register' && (
                <RegisterPage
                  onNavigate={navigate}
                  onRegistered={() => loadData()}
                  config={config}
                />
              )}
              {activePage === 'teams' && (
                <TeamsPage
                  teams={teams}
                  isLoading={isLoading}
                  onRefresh={() => loadData()}
                  onNavigate={navigate}
                  dataSource={dataSource}
                />
              )}
              {activePage === 'scoreboard' && (
                <ScoreboardPage
                  teams={teams}
                  recordScores={recordScores}
                  leagueMatches={leagueMatches}
                  knockoutSlots={knockoutSlots}
                  isLoading={isLoading}
                  onRefresh={() => loadData()}
                />
              )}
              {activePage === 'admin' && (
                <AdminPage
                  teams={teams}
                  recordScores={recordScores}
                  leagueMatches={leagueMatches}
                  knockoutSlots={knockoutSlots}
                  appeals={appeals}
                  checkIns={checkIns}
                  staffMembers={staffMembers}
                  config={config}
                  dataSource={dataSource}
                  rootDriveFolderUrl={rootDriveFolderUrl}
                  emailQuota={emailQuota}
                  onConfigChange={setConfig}
                  onRefreshAll={(key) => loadData(key)}
                />
              )}
            </Suspense>
          </div>
        )}
      </main>

      {/* CO-BRANDED MINIMAL FOOTER */}
      <footer className="site-footer">
        <div
          className="container"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              <img
                src="./logos/edu-npu-logo.png"
                alt="คณะครุศาสตร์ มหาวิทยาลัยนครพนม"
                style={{ height: 38, width: 'auto', objectFit: 'contain' }}
              />
              <span className="brand-divider" aria-hidden="true" style={{ height: '1.6rem' }} />
              <img
                src="./logos/ce-npu-logo.png"
                alt="สาขาวิชาคอมพิวเตอร์ศึกษา มหาวิทยาลัยนครพนม"
                style={{ height: 38, width: 'auto', objectFit: 'contain' }}
              />
            </div>
            <div style={{ fontSize: '0.86rem', lineHeight: 1.45 }}>
              <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม
              </div>
              <div style={{ color: 'var(--text-muted)' }}>
                Open House 18 มกราคม 2570 • Mission-Based Robotics Competition
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '1.25rem',
              fontSize: '0.86rem',
            }}
          >
            <a
              href={GOOGLE_DOC_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--text-secondary)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              กติกาต้นฉบับ <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <a
              href={GOOGLE_FORM_SHORT_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: 'var(--text-secondary)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              Google Form <ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="btn btn-line btn-sm"
              onClick={() => footerLineDialogRef.current?.showModal()}
            >
              <MessageCircle size={14} aria-hidden="true" />
              LINE สอบถามการแข่งขัน
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('admin')}
            >
              จัดการระบบ &amp; กรอกคะแนน
            </button>
          </div>
        </div>
      </footer>

      <LineQrDialog dialogRef={footerLineDialogRef} />

      {/* FLOATING MOBILE BOTTOM DOCK */}
      <nav className="mobile-bottom-nav" aria-label="เมนูทางลัดบนมือถือ">
        {navOptions.map((item) => (
          <button
            key={item.id}
            type="button"
            className="mobile-nav-item"
            aria-current={activePage === item.id ? 'page' : undefined}
            onClick={() => navigate(item.id)}
          >
            {item.icon}
            <span>{item.shortLabel}</span>
          </button>
        ))}
      </nav>
    </div>
    </>
  );
};

export default App;
