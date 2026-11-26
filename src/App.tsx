import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  ChevronDown,
  ClipboardCheck,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Shield,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { AdminSetupView } from './components/AdminSetupView.tsx';
import { AssistantView } from './components/AssistantView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { InterventionsView } from './components/InterventionsView.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LoginView } from './components/LoginView.tsx';
import { PredictionsView } from './components/PredictionsView.tsx';
import { ResetPasswordView } from './components/ResetPasswordView.tsx';
import { StudentProfileView } from './components/StudentProfileView.tsx';
import { StudentsView } from './components/StudentsView.tsx';
import { UsersView } from './components/UsersView.tsx';
import {
  extractErrorMessage,
  fetchAuthStatus,
  fetchCurrentUser,
  fetchInterventions,
  fetchRecentPredictions,
  fetchStudents,
  getAuthToken,
  setAuthToken,
} from './lib/api.ts';
import type {
  AuthUser,
  InterventionRecord,
  PredictionRecord,
  StudentRecord,
} from './types/index.ts';

type ActiveTab =
  | 'dashboard'
  | 'students'
  | 'profile'
  | 'predictions'
  | 'interventions'
  | 'assistant'
  | 'users';

type AppRoute = '/' | '/login' | '/setup' | '/reset-password' | '/dashboard';

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/login') return '/login';
  if (clean === '/setup') return '/setup';
  if (clean === '/reset-password') return '/reset-password';
  if (clean === '/dashboard' || clean.startsWith('/dashboard/')) return '/dashboard';
  return '/';
}

interface AuthStatusState {
  initialized: boolean;
  adminExists: boolean;
  userCount: number;
  recoveryKeyRequired: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? normalizeRoute(window.location.pathname) : '/'
  );
  const [authStatus, setAuthStatus] = useState<AuthStatusState | null>(null);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [loginPrefillEmail, setLoginPrefillEmail] = useState<string>('');
  const [restoringSession, setRestoringSession] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const notificationsRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [interventions, setInterventions] = useState<InterventionRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const refreshAllData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    setDataError(null);
    try {
      const [sList, pList, iList] = await Promise.all([
        fetchStudents(),
        fetchRecentPredictions(100),
        fetchInterventions(),
      ]);
      setStudents(sList);
      setPredictions(pList);
      setInterventions(iList);
    } catch (err) {
      setDataError(extractErrorMessage(err, 'Unable to load school portal data.'));
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  const navigate = useCallback((target: AppRoute, options?: { replace?: boolean }) => {
    setRoute(target);
    if (typeof window !== 'undefined') {
      const current = normalizeRoute(window.location.pathname);
      if (current !== target) {
        if (options?.replace) {
          window.history.replaceState(null, '', target);
        } else {
          window.history.pushState(null, '', target);
        }
        window.scrollTo(0, 0);
      }
    }
  }, []);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const s = await fetchAuthStatus();
      setAuthStatusError(null);
      setAuthStatus({
        initialized: Boolean(s.initialized),
        adminExists: Boolean(s.adminExists ?? s.initialized),
        userCount: s.userCount,
        recoveryKeyRequired: Boolean(s.recoveryKeyRequired),
      });
    } catch (err) {
      setAuthStatusError(extractErrorMessage(err, 'Unable to reach school authentication service.'));
    }
  }, []);

  useEffect(() => {
    function handlePopState() {
      setRoute(normalizeRoute(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    let active = true;
    const token = getAuthToken();

    Promise.allSettled([
      fetchAuthStatus(),
      token ? fetchCurrentUser() : Promise.resolve(null),
    ])
      .then(([statusResult, userResult]) => {
        if (!active) return;

        if (statusResult.status === 'fulfilled') {
          const s = statusResult.value;
          const exists = Boolean(s.adminExists ?? s.initialized);
          setAuthStatusError(null);
          setAuthStatus({
            initialized: Boolean(s.initialized),
            adminExists: exists,
            userCount: s.userCount,
            recoveryKeyRequired: Boolean(s.recoveryKeyRequired),
          });
        } else {
          setAuthStatusError(
            extractErrorMessage(statusResult.reason, 'Unable to check authentication status.')
          );
        }

        if (userResult.status === 'fulfilled' && userResult.value) {
          setUser(userResult.value);
        } else if (token) {
          setAuthToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setRestoringSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (restoringSession) return;

    if (user) {
      if (route === '/login' || route === '/setup' || route === '/reset-password') {
        navigate('/dashboard', { replace: true });
      }
      return;
    }

    if (authStatus && !authStatus.adminExists) {
      if (route === '/login' || route === '/reset-password' || route === '/dashboard') {
        navigate('/setup', { replace: true });
      }
      return;
    }

    if (route === '/dashboard') {
      navigate('/login', { replace: true });
      return;
    }

    if (route === '/setup' && authStatus?.adminExists) {
      navigate('/login', { replace: true });
    }
  }, [restoringSession, user, route, authStatus, navigate]);

  useEffect(() => {
    if (user) {
      refreshAllData();
    }
  }, [user, refreshAllData]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node;
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setNotificationsOpen(false);
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const currentDateLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const notificationItems = useMemo(() => {
    const highRiskAlerts = students
      .filter((s) => s.currentRiskLevel === 'High Risk')
      .slice(0, 4)
      .map((s) => ({
        id: `risk-${s._id}`,
        title: s.name,
        detail: `${s.className} · Attendance ${s.attendanceRate.toFixed(0)}%`,
        tag: 'High Risk',
        tone: 'red' as const,
        onClick: () => {
          setNotificationsOpen(false);
          handleSelectStudent(s.studentId);
        },
      }));

    const escalatedAlerts = interventions
      .filter((i) => i.status === 'Escalated' || i.status === 'Planned')
      .slice(0, 3)
      .map((i) => ({
        id: `iv-${i._id}`,
        title: `${i.studentName} · ${i.interventionType}`,
        detail: `Assigned to ${i.assignedTo}`,
        tag: i.status,
        tone: i.status === 'Escalated' ? ('red' as const) : ('amber' as const),
        onClick: () => {
          setNotificationsOpen(false);
          handleNavigate('interventions');
        },
      }));

    return [...highRiskAlerts, ...escalatedAlerts];
  }, [students, interventions]);

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setStudents([]);
    setPredictions([]);
    setInterventions([]);
    setSelectedStudentId(null);
    setNotificationsOpen(false);
    setProfileMenuOpen(false);
    setActiveTab('dashboard');
    void refreshAuthStatus();
    navigate('/login', { replace: true });
  }

  function handleAuthenticated(authUser: AuthUser) {
    setLoginNotice(null);
    setLoginPrefillEmail('');
    setUser(authUser);
    setAuthStatusError(null);
    setAuthStatus((prev) => ({
      initialized: true,
      adminExists: true,
      userCount: Math.max(prev?.userCount ?? 0, 1),
      recoveryKeyRequired: prev?.recoveryKeyRequired ?? false,
    }));
    navigate('/dashboard', { replace: true });
  }

  function handleSelectStudent(studentId: string) {
    setSelectedStudentId(studentId);
    setActiveTab('profile');
    setMobileNavOpen(false);
  }

  function handleNavigate(tab: ActiveTab) {
    setActiveTab(tab);
    setMobileNavOpen(false);
  }

  if (restoringSession) {
    return (
      <div className="min-h-screen bg-blue-900 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-blue-800" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-blue-100">Loading School Portal...</p>
        </div>
      </div>
    );
  }

  if (route === '/') {
    return (
      <LandingPage
        isAuthenticated={Boolean(user)}
        onOpenLogin={() => {
          setLoginNotice(null);
          navigate(authStatus && !authStatus.adminExists ? '/setup' : '/login');
        }}
        onOpenDashboard={() => navigate('/dashboard')}
      />
    );
  }

  if (!user) {
    if (route === '/setup') {
      return (
        <AdminSetupView
          onAuthenticated={handleAuthenticated}
          onGoToLogin={() => {
            void refreshAuthStatus();
            navigate('/login');
          }}
          onBackToHome={() => navigate('/')}
        />
      );
    }

    if (route === '/reset-password') {
      return (
        <ResetPasswordView
          recoveryKeyRequired={Boolean(authStatus?.recoveryKeyRequired)}
          onResetSuccess={(resetEmail, message) => {
            setLoginPrefillEmail(resetEmail);
            setLoginNotice(message);
            void refreshAuthStatus();
            navigate('/login', { replace: true });
          }}
          onBackToLogin={() => {
            setLoginNotice(null);
            navigate('/login');
          }}
          onBackToHome={() => navigate('/')}
        />
      );
    }

    return (
      <LoginView
        adminExists={authStatus?.adminExists ?? null}
        authStatusError={authStatusError}
        initialEmail={loginPrefillEmail}
        initialNotice={loginNotice}
        onRetryStatus={() => void refreshAuthStatus()}
        onAuthenticated={handleAuthenticated}
        onGoToSetup={() => navigate('/setup')}
        onGoToResetPassword={() => {
          setLoginNotice(null);
          navigate('/reset-password');
        }}
        onBackToHome={() => navigate('/')}
      />
    );
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof Home;
    adminOnly?: boolean;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'predictions', label: 'Risk Prediction', icon: Activity },
    { id: 'interventions', label: 'Interventions', icon: ClipboardCheck },
    { id: 'assistant', label: 'School Assistant', icon: Sparkles },
    { id: 'users', label: 'Staff & Role Access', icon: Shield, adminOnly: true },
  ];

  const roleLabel = user.role === 'Admin' ? 'School Administrator' : 'Teacher';
  const visibleNavItems = navItems.filter((item) => !item.adminOnly || user.role === 'Admin');

  return (
    <div className="relative min-h-screen bg-[#F4F7FE] text-[#0F2454] flex flex-col overflow-x-clip">
      {/* Subtle decorative bottom wave across workspace background */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 160"
        className="pointer-events-none fixed bottom-0 left-0 right-0 w-full h-36 opacity-55 z-0"
        preserveAspectRatio="none"
      >
        <path
          d="M0,120 C260,55 520,140 840,95 C1120,55 1290,115 1440,65 L1440,160 L0,160 Z"
          fill="#E5EEFD"
        />
        <path
          d="M0,140 C360,95 680,155 1040,110 C1230,86 1350,120 1440,95 L1440,160 L0,160 Z"
          fill="#DCE8FC"
          fillOpacity="0.65"
        />
      </svg>

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E5ECF8] shadow-[0_1px_6px_rgba(15,36,84,0.03)]">
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 lg:gap-7 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-xl border border-[#E2EAF8] bg-white text-[#0F2454] hover:bg-[#EFF4FC] cursor-pointer"
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => handleNavigate('dashboard')}
              className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#1D6FF2] to-[#0B46C8] shadow-[0_2px_8px_rgba(20,90,232,0.28)] flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="font-display font-bold text-base text-[#0F2454] block leading-tight">
                  EduShield
                </span>
                <span className="text-[11px] text-[#64789C] block leading-tight mt-0.5">
                  Student Retention
                </span>
              </div>
            </button>

            <nav className="hidden lg:flex items-center gap-1" aria-label="Primary Navigation">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeTab === item.id || (activeTab === 'profile' && item.id === 'students');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-gradient-to-r from-[#145AE8] to-[#0B46C8] text-white font-semibold shadow-[0_2px_8px_rgba(20,90,232,0.28)]'
                        : 'text-[#35507D] hover:bg-[#EFF4FC] hover:text-[#0F2454]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#4B638E]'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Notification Bell */}
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setProfileMenuOpen(false);
                }}
                aria-label="Open student risk notifications"
                aria-expanded={notificationsOpen}
                className="relative p-2.5 rounded-xl border border-[#E2EAF8] bg-white text-[#0F2454] hover:bg-[#F8FAFF] transition-colors cursor-pointer shadow-[0_1px_4px_rgba(15,36,84,0.04)]"
              >
                <Bell className="w-4 h-4 text-[#35507D]" aria-hidden="true" />
                {notificationItems.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center ring-2 ring-white">
                    {notificationItems.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E2EAF8] bg-white shadow-xl z-40 overflow-hidden text-[#0F2454]">
                  <div className="px-4 py-3 border-b border-[#EEF3FB] flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F2454]">Priority Alerts</span>
                    <span className="text-[11px] font-medium text-[#64789C] font-mono-tabular">
                      {notificationItems.length} active
                    </span>
                  </div>
                  {notificationItems.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[#64789C]">
                      No urgent student alerts right now.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#EEF3FB] max-h-72 overflow-y-auto">
                      {notificationItems.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={item.onClick}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#F7FAFF] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#0F2454] truncate">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#64789C] truncate mt-0.5">
                                {item.detail}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                item.tone === 'red'
                                  ? 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]'
                                  : 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]'
                              }`}
                            >
                              {item.tone === 'red' && (
                                <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                              )}
                              {item.tag}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setNotificationsOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                className="flex items-center gap-2 rounded-xl border border-[#E2EAF8] bg-white px-2.5 py-1.5 hover:bg-[#F8FAFF] transition-colors cursor-pointer shadow-[0_1px_4px_rgba(15,36,84,0.04)]"
              >
                <span className="w-7 h-7 rounded-full bg-[#1D6FF2] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {getInitials(user.name)}
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-[#0F2454] whitespace-nowrap max-w-36 truncate">
                  {user.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64789C] shrink-0" aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E2EAF8] bg-white shadow-xl z-40 overflow-hidden text-[#0F2454]">
                  <div className="px-4 py-3 border-b border-[#EEF3FB]">
                    <p className="text-xs font-bold text-[#0F2454] truncate">{user.name}</p>
                    <p className="text-[11px] text-[#4B638E] truncate mt-0.5">{roleLabel}</p>
                    <p className="text-[11px] text-[#64789C] truncate">{user.email}</p>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#0F2454] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-[#1D6FF2]" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Navigation Panel */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-[#E5ECF8] bg-white px-4 py-3 space-y-1.5 shadow-md">
            <nav aria-label="Mobile Navigation" className="space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  activeTab === item.id || (activeTab === 'profile' && item.id === 'students');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                      isActive
                        ? 'bg-gradient-to-r from-[#145AE8] to-[#0B46C8] text-white font-semibold'
                        : 'text-[#35507D] hover:bg-[#EFF4FC]'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#4B638E]'}`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
        {dataError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm font-medium text-[#DC2626]"
          >
            {dataError}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            userName={user.name}
            currentDateLabel={currentDateLabel}
            students={students}
            interventions={interventions}
            loading={loadingData}
            onRefresh={refreshAllData}
            onSelectStudent={handleSelectStudent}
            onNavigate={(tab) => handleNavigate(tab)}
          />
        )}

        {activeTab === 'students' && (
          <StudentsView
            students={students}
            currentUser={user}
            loading={loadingData}
            onRefresh={refreshAllData}
            onSelectStudent={handleSelectStudent}
          />
        )}

        {activeTab === 'profile' && selectedStudentId && (
          <StudentProfileView
            studentId={selectedStudentId}
            onBack={() => handleNavigate('students')}
            onGlobalRefresh={refreshAllData}
          />
        )}

        {activeTab === 'predictions' && (
          <PredictionsView
            students={students}
            predictions={predictions}
            onRefresh={refreshAllData}
            onSelectStudent={handleSelectStudent}
          />
        )}

        {activeTab === 'interventions' && (
          <InterventionsView
            students={students}
            interventions={interventions}
            loading={loadingData}
            onRefresh={refreshAllData}
            onSelectStudent={handleSelectStudent}
          />
        )}

        {activeTab === 'assistant' && <AssistantView students={students} />}

        {activeTab === 'users' && user.role === 'Admin' && <UsersView />}
      </main>
    </div>
  );
}
