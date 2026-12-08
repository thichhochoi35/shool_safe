import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Bell,
  Briefcase,
  Camera,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Lock,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Settings,
  Shield,
  Sliders,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import {
  RBAC_PERMISSIONS,
  SCREENS,
  type ScreenDefinition,
} from './shared/registry.ts';
import type {
  FeatureStatusDocument,
  UserAccount,
} from './shared/types.ts';
import { ROLE_LABELS } from './shared/types.ts';
import { apiClient } from './client/apiClient.ts';
import { FeatureScreenBanner } from './client/components/ScreenShell.tsx';
import { OfflineScreen, PWAInstallButton, useOnlineStatus } from './client/usePWA.tsx';
import { playAlertTone } from './client/utils.ts';
import {
  AlertCenterScreen,
  AlertDetailVerifyScreen,
  CaseDetailScreen,
  CasesListScreen,
  DashboardScreen,
  FullscreenAlarmScreen,
  ManualReportScreen,
} from './client/screens/OperationsScreens.tsx';
import {
  DeviceNotificationSettingsScreen,
  DutyCheckinScreen,
  DutyHandoverScreen,
  DutyScheduleScreen,
  LoginAuthScreen,
} from './client/screens/AuthAndDutyScreens.tsx';
import {
  CameraDetailFormScreen,
  CameraListScreen,
  EventsListAndDetailScreen,
  LiveStreamScreen,
  QualityMonitorScreen,
  ZonesAndPrivacyMaskScreen,
} from './client/screens/SurveillanceScreens.tsx';
import {
  AiConfigScreens,
  ApprovalsScreen,
  AuditLogScreen,
  DatasetsAndReplayScreen,
  DrillsScreen,
  ErrorStatesScreen,
  LabelingScreens,
  ReportsScreen,
  SystemOpsScreens,
  UsersRolesScreen,
} from './client/screens/AiAndAdminScreens.tsx';
import { FeatureRegistryAndGovernanceScreen } from './client/screens/ProjectGovernanceScreens.tsx';

type NavGroupKey = 'ops' | 'cases' | 'surveillance' | 'ai' | 'admin' | 'gov';

const NAV_GROUPS: Array<{ key: NavGroupKey; label: string; screens: string[] }> = [
  { key: 'ops', label: 'Trực ban & Cảnh báo', screens: ['SCR-02', 'SCR-03', 'SCR-04', 'SCR-05', 'SCR-06', 'SCR-10', 'SCR-11'] },
  { key: 'cases', label: 'Vụ việc & Sự cố', screens: ['SCR-07', 'SCR-08', 'SCR-09'] },
  { key: 'surveillance', label: 'Camera & Vùng giám sát', screens: ['SCR-12', 'SCR-13', 'SCR-14', 'SCR-15', 'SCR-16', 'SCR-17', 'SCR-18'] },
  { key: 'ai', label: 'Gán nhãn & Mô hình AI', screens: ['SCR-19', 'SCR-20', 'SCR-21', 'SCR-22', 'SCR-23', 'SCR-24', 'SCR-25'] },
  { key: 'admin', label: 'Phê duyệt, Hệ thống & Báo cáo', screens: ['SCR-26', 'SCR-34', 'SCR-27', 'SCR-28', 'SCR-29', 'SCR-30', 'SCR-31', 'SCR-32', 'SCR-33', 'SCR-37', 'SCR-01', 'SCR-36'] },
  { key: 'gov', label: 'Quản trị Dự án (182 mã)', screens: ['SCR-35'] },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const [authLoading, setAuthLoading] = useState(true);
  const [initialized, setInitialized] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeScreen, setActiveScreen] = useState<string>('SCR-02');
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [featureStatus, setFeatureStatus] = useState<FeatureStatusDocument | null>(null);
  const [sseDisconnected, setSseDisconnected] = useState(false);
  const [lastHeartbeatMs, setLastHeartbeatMs] = useState<number>(() => Date.now());
  const [dutyRoomMode, setDutyRoomMode] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [fontScale, setFontScale] = useState<'100%' | '115%' | '130%'>('100%');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  const showToast = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  // Apply Dark Mode & WCAG Font Scale
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.style.fontSize = fontScale;
  }, [fontScale]);

  // Load feature-status.json at startup & every 60s (Design Brief Rule 6)
  const loadFeatureStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/feature-status', { credentials: 'include' });
      if (!res.ok) throw new Error('Cannot load feature-status');
      const doc = (await res.json()) as FeatureStatusDocument;
      setFeatureStatus(doc);
      apiClient.setFeatureStatus(doc);
    } catch {
      setFeatureStatus(null);
      apiClient.setFeatureStatus(null);
    }
  }, []);

  useEffect(() => {
    loadFeatureStatus();
    const timer = setInterval(loadFeatureStatus, 60000);
    return () => clearInterval(timer);
  }, [loadFeatureStatus]);

  // Initial auth bootstrap & session probe
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const statusRes = await apiClient.http.request<{ initialized: boolean }>('GET', '/auth/status');
        if (!active) return;
        setInitialized(statusRes.initialized);
        if (statusRes.initialized) {
          try {
            const me = await apiClient.http.request<{ user: UserAccount }>('GET', '/me');
            if (!active) return;
            setCurrentUser(me.user);
          } catch {
            if (active) setCurrentUser(null);
          }
        }
      } catch {
        // fallback cleanly
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Real-time SSE stream with >30s heartbeat timeout (Rule 5.17)
  useEffect(() => {
    if (!currentUser || !isOnline) return;
    const es = new EventSource('/api/v1/stream', { withCredentials: true });
    setLastHeartbeatMs(Date.now());
    setSseDisconnected(false);

    const markBeat = () => {
      setLastHeartbeatMs(Date.now());
      setSseDisconnected(false);
    };

    es.addEventListener('heartbeat', markBeat);
    es.addEventListener('feature.status', () => {
      markBeat();
      loadFeatureStatus();
      setRefreshTrigger((n) => n + 1);
    });
    es.addEventListener('alert.created', (evt) => {
      markBeat();
      setRefreshTrigger((n) => n + 1);
      try {
        const payload = JSON.parse((evt as MessageEvent).data) as { id?: string; level?: number };
        if (payload.level === 1) {
          playAlertTone(1);
          if (payload.id) setSelectedId(payload.id);
          setActiveScreen('SCR-05');
        } else if (payload.level === 2) {
          playAlertTone(2);
        }
      } catch {
        // ignore malformed payload
      }
    });
    es.addEventListener('alert.updated', () => {
      markBeat();
      setRefreshTrigger((n) => n + 1);
    });
    es.addEventListener('status.camera', () => {
      markBeat();
      setRefreshTrigger((n) => n + 1);
    });
    es.addEventListener('status.ai', () => {
      markBeat();
      setRefreshTrigger((n) => n + 1);
    });
    es.addEventListener('approval.requested', () => {
      markBeat();
      setRefreshTrigger((n) => n + 1);
    });
    es.addEventListener('approval.decided', () => {
      markBeat();
      setRefreshTrigger((n) => n + 1);
    });
    es.onerror = () => {
      // EventSource automatically reconnects using Last-Event-ID; heartbeat timer tracks >30s outage
    };

    return () => {
      es.close();
    };
  }, [currentUser, isOnline, loadFeatureStatus]);

  useEffect(() => {
    if (!currentUser) return;
    const iv = setInterval(() => {
      if (Date.now() - lastHeartbeatMs > 30000) {
        setSseDisconnected(true);
      }
    }, 5000);
    return () => clearInterval(iv);
  }, [currentUser, lastHeartbeatMs]);

  const navigate = useCallback((screenId: string, contextId?: string) => {
    setActiveScreen(screenId);
    if (contextId !== undefined) setSelectedId(contextId);
    setSidebarOpen(false);
  }, []);

  const getFeatureState = useCallback(
    (code: string) => apiClient.getFeatureState(code),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [featureStatus]
  );

  const screenMeta: ScreenDefinition = useMemo(
    () => SCREENS.find((s) => s.id === activeScreen) ?? SCREENS[1],
    [activeScreen]
  );

  const canAccessScreen = useCallback(
    (screen: ScreenDefinition, user: UserAccount): boolean => {
      if (screen.id === 'SCR-01' || screen.id === 'SCR-36') return true;
      if (screen.id === 'SCR-35') return user.role === 'R1' || user.role === 'R5';
      if (screen.roles.length === 0) return true;
      return screen.roles.includes(user.role);
    },
    []
  );

  const hasShadowSignals = true; // Rule 5.2: VID-01, AUD-06, AUD-07 remain in SHADOW mode

  const handleLogout = async () => {
    try {
      await apiClient.http.request('POST', '/auth/logout', {});
    } catch {
      // clear client session anyway
    }
    setCurrentUser(null);
    setActiveScreen('SCR-02');
    showToast('Đã đăng xuất an toàn');
  };

  if (!isOnline) {
    return <OfflineScreen />;
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-sm">
        Đang kiểm tra phiên đăng nhập và tải sổ trạng thái chức năng...
      </div>
    );
  }

  if (!initialized || !currentUser) {
    return (
      <>
        <LoginAuthScreen
          initialized={initialized}
          currentUser={currentUser}
          onAuthSuccess={(user) => {
            setInitialized(true);
            setCurrentUser(user);
            setActiveScreen(user.role === 'R3' ? 'SCR-19' : 'SCR-02');
            loadFeatureStatus();
          }}
          onToast={showToast}
        />
        {toast && (
          <div className={`fixed bottom-4 right-4 z-50 rounded-lg px-4 py-3 text-sm font-medium shadow-lg ${toast.isError ? 'bg-red-700 text-white' : 'bg-slate-900 text-white'}`}>
            {toast.msg}
          </div>
        )}
      </>
    );
  }

  const opsProps = {
    currentUser,
    sseDisconnected,
    dutyRoomMode,
    onToggleDutyRoom: () => setDutyRoomMode((v) => !v),
    onNavigate: navigate,
    selectedId,
    getFeatureState,
    onToast: showToast,
    refreshTrigger,
  };

  const survProps = {
    currentUser,
    sseDisconnected,
    selectedId,
    onNavigate: navigate,
    onToast: showToast,
    refreshTrigger,
  };

  const adminProps = {
    currentUser,
    onNavigate: navigate,
    onToast: showToast,
    refreshTrigger,
  };

  const renderActiveScreen = () => {
    if (!canAccessScreen(screenMeta, currentUser)) {
      return (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-6 space-y-3">
          <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold">
            <Lock className="w-5 h-5" />
            <span>403 · Không đủ quyền truy cập {screenMeta.id} ({screenMeta.title})</span>
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Vai trò hiện tại ({currentUser.role} · {ROLE_LABELS[currentUser.role]}) không nằm trong danh sách vai trò được cấp quyền cho màn hình này ({screenMeta.roles.join(', ')}).
            Theo quy tắc bảo mật, kiểm soát truy cập thật được thực thi trên máy chủ.
          </p>
          <button
            type="button"
            onClick={() => navigate('SCR-02')}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold"
          >
            Quay về Dashboard (SCR-02)
          </button>
        </div>
      );
    }

    switch (activeScreen) {
      case 'SCR-01':
        return (
          <LoginAuthScreen
            initialized={initialized}
            currentUser={currentUser}
            onAuthSuccess={(user) => {
              setCurrentUser(user);
              setRefreshTrigger((n) => n + 1);
            }}
            onToast={showToast}
          />
        );
      case 'SCR-02':
        return <DashboardScreen {...opsProps} />;
      case 'SCR-03':
        return <AlertCenterScreen {...opsProps} />;
      case 'SCR-04':
        return <AlertDetailVerifyScreen {...opsProps} />;
      case 'SCR-05':
        return <FullscreenAlarmScreen {...opsProps} />;
      case 'SCR-06':
        return <DutyCheckinScreen onToast={showToast} />;
      case 'SCR-07':
        return <CasesListScreen {...opsProps} />;
      case 'SCR-08':
        return <CaseDetailScreen {...opsProps} />;
      case 'SCR-09':
        return <ManualReportScreen {...opsProps} />;
      case 'SCR-10':
        return <DutyHandoverScreen onToast={showToast} />;
      case 'SCR-11':
        return <DutyScheduleScreen refreshTrigger={refreshTrigger} />;
      case 'SCR-12':
        return <CameraListScreen {...survProps} />;
      case 'SCR-13':
        return <CameraDetailFormScreen {...survProps} />;
      case 'SCR-14':
        return <LiveStreamScreen {...survProps} />;
      case 'SCR-15':
        return <ZonesAndPrivacyMaskScreen {...survProps} />;
      case 'SCR-16':
        return <QualityMonitorScreen {...survProps} />;
      case 'SCR-17':
      case 'SCR-18':
        return <EventsListAndDetailScreen {...survProps} />;
      case 'SCR-19':
        return <LabelingScreens {...adminProps} mode="queue" />;
      case 'SCR-20':
        return <LabelingScreens {...adminProps} mode="missed" />;
      case 'SCR-21':
        return <DatasetsAndReplayScreen {...adminProps} mode="metrics" />;
      case 'SCR-22':
        return <DatasetsAndReplayScreen {...adminProps} mode="replay" />;
      case 'SCR-23':
        return <AiConfigScreens {...adminProps} tab="models" />;
      case 'SCR-24':
        return <AiConfigScreens {...adminProps} tab="rules" />;
      case 'SCR-25':
        return <AiConfigScreens {...adminProps} tab="keywords" />;
      case 'SCR-26':
        return <ApprovalsScreen {...adminProps} />;
      case 'SCR-27':
        return <SystemOpsScreens {...adminProps} tab="storage" />;
      case 'SCR-28':
        return <SystemOpsScreens {...adminProps} tab="health" />;
      case 'SCR-29':
        return <SystemOpsScreens {...adminProps} tab="incidents" />;
      case 'SCR-30':
        return <DrillsScreen {...adminProps} />;
      case 'SCR-31':
        return <ReportsScreen {...adminProps} />;
      case 'SCR-32':
        return <UsersRolesScreen {...adminProps} />;
      case 'SCR-33':
        return <AuditLogScreen {...adminProps} />;
      case 'SCR-34':
        return <ApprovalsScreen {...adminProps} filterDownloadOnly />;
      case 'SCR-35':
        return (
          <FeatureRegistryAndGovernanceScreen
            featureStatus={featureStatus}
            onReloadFeatureStatus={loadFeatureStatus}
            onNavigate={navigate}
            onToast={showToast}
          />
        );
      case 'SCR-36':
        return <ErrorStatesScreen onNavigate={navigate} />;
      case 'SCR-37':
        return <DeviceNotificationSettingsScreen onToast={showToast} />;
      default:
        return <DashboardScreen {...opsProps} />;
    }
  };

  return (
    <div className={`min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col ${dutyRoomMode ? 'text-base' : ''}`}>
      {/* Top Bar: 3 clean zones (Wordmark | Quick Nav | Actions & Controls) */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 flex items-center justify-between gap-3">
        {/* Zone 1: Brand + Mobile Menu */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Mở danh mục màn hình"
            className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => navigate('SCR-02')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-sky-600 text-white flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4" />
            </div>
            <div className="leading-tight truncate">
              <div className="font-bold text-sm tracking-tight">SchoolWatch VN</div>
              <div className="text-[10px] font-mono text-slate-500">
                {featureStatus?.environment || 'PILOT'} · {ROLE_LABELS[currentUser.role]} ({currentUser.role})
              </div>
            </div>
          </button>
        </div>

        {/* Zone 2: Concise Quick Links */}
        <nav aria-label="Điều hướng nhanh" className="hidden md:flex items-center gap-1">
          {[
            { id: 'SCR-02', label: 'Tổng quan' },
            { id: 'SCR-03', label: 'Cảnh báo' },
            { id: 'SCR-07', label: 'Vụ việc' },
            { id: 'SCR-12', label: 'Camera' },
            ...(currentUser.role === 'R1' || currentUser.role === 'R5' ? [{ id: 'SCR-35', label: 'Sổ 182 CN' }] : []),
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                activeScreen === item.id
                  ? 'bg-slate-900 dark:bg-sky-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Controls (Font scale WCAG, Theme, PWA, Role/Logout) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px] font-mono">
            {(['100%', '115%', '130%'] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                aria-label={`Cỡ chữ ${sz}`}
                className={`px-1.5 py-1 rounded ${fontScale === sz ? 'bg-slate-900 dark:bg-sky-600 text-white' : 'text-slate-500'}`}
              >
                {sz === '100%' ? 'A' : sz === '115%' ? 'A+' : 'A++'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? 'Chuyển giao diện sáng' : 'Chuyển giao diện tối'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={() => navigate('SCR-05')}
            className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold whitespace-nowrap"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>Báo động</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Đăng xuất"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar: All 37 Screens mapped cleanly with RBAC indicators */}
        <aside
          className={`${
            sidebarOpen ? 'fixed inset-y-0 left-0 z-40 w-72 block' : 'hidden lg:block lg:w-72'
          } shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-y-auto p-3 pb-24 lg:pb-6`}
        >
          <div className="mb-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
            <div className="font-bold truncate">{currentUser.full_name}</div>
            <div className="text-slate-500 font-mono">
              {currentUser.role} · {RBAC_PERMISSIONS[currentUser.role].slice(0, 3).join(', ')}...
            </div>
          </div>

          <div className="space-y-4">
            {NAV_GROUPS.map((grp) => (
              <div key={grp.key}>
                <div className="px-2 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {grp.label}
                </div>
                <div className="space-y-0.5">
                  {grp.screens.map((sid) => {
                    const scr = SCREENS.find((s) => s.id === sid);
                    if (!scr) return null;
                    const allowed = canAccessScreen(scr, currentUser);
                    const active = activeScreen === scr.id;
                    return (
                      <button
                        key={scr.id}
                        type="button"
                        onClick={() => navigate(scr.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                          active
                            ? 'bg-slate-900 dark:bg-sky-600 text-white font-semibold'
                            : allowed
                            ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'text-slate-400 dark:text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span className="truncate">
                          <span className="font-mono text-[10px] opacity-70 mr-1.5">{scr.id}</span>
                          {scr.title}
                        </span>
                        {!allowed ? (
                          <Lock className="w-3 h-3 shrink-0 opacity-60" />
                        ) : active ? (
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Screen Workspace */}
        <main className="flex-1 min-w-0 p-4 md:p-6 pb-24 lg:pb-8 max-w-7xl mx-auto w-full">
          <FeatureScreenBanner
            screenId={screenMeta.id}
            featureCodes={screenMeta.featureCodes}
            hasShadowSignals={hasShadowSignals}
            sseDisconnected={sseDisconnected}
            getFeatureState={getFeatureState}
          />
          {renderActiveScreen()}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (<15% height, >=44px touch targets) */}
      <nav
        aria-label="Thanh điều hướng di động"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur grid grid-cols-5 h-16"
      >
        {[
          { id: 'SCR-02', label: 'Tổng quan', Icon: Activity },
          { id: 'SCR-03', label: 'Cảnh báo', Icon: Bell },
          { id: 'SCR-07', label: 'Vụ việc', Icon: Briefcase },
          { id: 'SCR-09', label: 'Báo gấp', Icon: PlusCircle },
          { id: 'SCR-06', label: 'Nhận ca', Icon: UserCheck },
        ].map(({ id, label, Icon }) => {
          const active = activeScreen === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => navigate(id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-sky-600 dark:text-sky-400 font-bold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Non-intrusive Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-5 right-4 z-50 max-w-md rounded-xl px-4 py-3 text-sm font-medium shadow-xl border ${
            toast.isError
              ? 'bg-red-900 border-red-700 text-white'
              : 'bg-slate-900 border-slate-700 text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
