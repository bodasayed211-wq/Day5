import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BarChart3,
  Bell,
  ClipboardList,
  Globe,
  Menu,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RefreshCw,
  Settings,
  Share2,
  Shield,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import {collection, doc, limit, onSnapshot, query} from 'firebase/firestore';
import {AuthGate} from './components/AuthGate';
import {FollowUpView} from './components/FollowUpView';
import {GridMasterView} from './components/GridMasterView';
import {LiveBoardView} from './components/LiveBoardView';
import {OfflineIndicator} from './components/OfflineIndicator';
import {OpsAlertsAndReportsView} from './components/OpsAlertsAndReportsView';
import {PortalView} from './components/PortalView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SmartMonitorModal} from './components/SmartMonitorModal';
import {useAuthMember} from './hooks/useAuthMember';
import {db} from './lib/firebase';
import {getTranslator, type Lang} from './lib/i18n';
import {
  buildGpsTelemetryMap,
  buildOperationalExceptions,
  buildTeamLeaderboard,
  formatShiftSummaryText,
  isExceptionActive,
  loadAlertRules,
  loadAlertStates,
  playGentleAlertChime,
  saveAlertRules,
  saveAlertStates,
  type AlertRules,
  type AlertStateMap,
} from './lib/opsIntelligence';
import {
  loadSmartMonitorSettings,
  saveSmartMonitorSettings,
  type SmartMonitorSettings,
} from './lib/smartMonitor';
import {normalizeDriverKey, toMillis} from './lib/utils';
import type {
  AccentTheme,
  LiveDashboardDoc,
  MemberLocation,
  NavSection,
  PortalHost,
  PortalRelayRequest,
  Shipment,
  StationZone,
} from './types/ops';

export default function App() {
  const {user, member, isAdmin, loading, authError, hasFeature, displayLabel} = useAuthMember();

  const [lang, setLang] = useState<Lang>(() => {
    const saved = localStorage.getItem('opsgrid_lang');
    return saved === 'ar' ? 'ar' : 'en';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('opsgrid_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [accentTheme, setAccentTheme] = useState<AccentTheme>(() => {
    const saved = localStorage.getItem('opsgrid_accent_theme');
    if (saved === 'amber' || saved === 'crimson' || saved === 'cobalt' || saved === 'emerald') {
      return saved;
    }
    return 'emerald';
  });

  const [defaultTargetRate, setDefaultTargetRate] = useState<number>(() => {
    const saved = Number(localStorage.getItem('opsgrid_target_rate'));
    return Number.isFinite(saved) && saved > 0 ? saved : 92.7;
  });

  const [activeNav, setActiveNav] = useState<NavSection>('fdds');
  const [gridMasterTab, setGridMasterTab] = useState<'admin' | 'host' | 'settings'>('admin');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('opsgrid_sidebar_collapsed') === 'true';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [copiedQuickReport, setCopiedQuickReport] = useState(false);

  // Admin-only standalone Smart Monitor state (directly accessible from top command bar & mobile dock)
  const [smartMonitorOpen, setSmartMonitorOpen] = useState(false);
  const [smartMonitorSettings, setSmartMonitorSettings] = useState<SmartMonitorSettings>(() =>
    loadSmartMonitorSettings(),
  );

  // Cross-module links & Smart Monitor focus handoff
  const [followUpDriverFilter, setFollowUpDriverFilter] = useState('');
  const [monitorFocusDriver, setMonitorFocusDriver] = useState<string | null>(null);

  // Local Alert Rules & Acknowledged/Snoozed State
  const [alertRules, setAlertRules] = useState<AlertRules>(() => loadAlertRules());
  const [alertStates, setAlertStates] = useState<AlertStateMap>(() => loadAlertStates());
  const seenCriticalAlertIdsRef = useRef<Set<string>>(new Set());

  // Shared live collections & boards
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [shipmentsLoading, setShipmentsLoading] = useState(true);
  const [portalHosts, setPortalHosts] = useState<PortalHost[]>([]);
  const [relayRequests, setRelayRequests] = useState<PortalRelayRequest[]>([]);
  const [relayRequestsError, setRelayRequestsError] = useState<string | null>(null);
  const [fddsDoc, setFddsDoc] = useState<LiveDashboardDoc | null>(null);
  const [fdpsDoc, setFdpsDoc] = useState<LiveDashboardDoc | null>(null);
  const [memberLocations, setMemberLocations] = useState<MemberLocation[]>([]);
  const [stationZone, setStationZone] = useState<StationZone | null>(null);
  const [pendingMembersCount, setPendingMembersCount] = useState(0);
  const [shipmentsError, setShipmentsError] = useState<string | null>(null);
  const [liveBoardError, setLiveBoardError] = useState<string | null>(null);
  const [portalHostsError, setPortalHostsError] = useState<string | null>(null);
  const [dismissedErrorKey, setDismissedErrorKey] = useState<string | null>(null);

  const t = getTranslator(lang);
  const actorEmail = user?.email || '';

  useEffect(() => {
    localStorage.setItem('opsgrid_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('opsgrid_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('opsgrid_accent_theme', accentTheme);
    document.documentElement.dataset.accent = accentTheme;
  }, [accentTheme]);

  useEffect(() => {
    localStorage.setItem('opsgrid_target_rate', String(defaultTargetRate));
  }, [defaultTargetRate]);

  useEffect(() => {
    localStorage.setItem('opsgrid_sidebar_collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  const isApproved = Boolean(user) && (isAdmin || member?.status === 'approved');

  const handleChangeSmartMonitorSettings = (next: SmartMonitorSettings) => {
    setSmartMonitorSettings(next);
    saveSmartMonitorSettings(next);
  };

  const handleChangeAlertRules = useCallback((next: AlertRules) => {
    setAlertRules(next);
    saveAlertRules(next);
  }, []);

  const handleAcknowledgeAlert = useCallback((id: string) => {
    setAlertStates((prev) => {
      const next = {...prev, [id]: {acknowledgedAtMs: Date.now()}};
      saveAlertStates(next);
      return next;
    });
  }, []);

  const handleSnoozeAlert = useCallback((id: string, minutes: number) => {
    setAlertStates((prev) => {
      const next = {...prev, [id]: {snoozedUntilMs: Date.now() + minutes * 60_000}};
      saveAlertStates(next);
      return next;
    });
  }, []);

  const handleRestoreAlert = useCallback((id: string) => {
    setAlertStates((prev) => {
      const next = {...prev};
      delete next[id];
      saveAlertStates(next);
      return next;
    });
  }, []);

  const handleClearAllAlertStates = useCallback(() => {
    setAlertStates({});
    saveAlertStates({});
  }, []);

  const canReadPortalHosts = isAdmin || hasFeature('portal') || hasFeature('portal_spectator');
  const canReadRelayRequests = canReadPortalHosts || hasFeature('sheet');
  const canViewSmartMonitor = isAdmin || hasFeature('monitor');

  useEffect(() => {
    if (!isApproved) {
      setShipments([]);
      setPortalHosts([]);
      setRelayRequests([]);
      setFddsDoc(null);
      setFdpsDoc(null);
      setPendingMembersCount(0);
      setRelayRequestsError(null);
      setPortalHostsError(null);
      setLiveBoardError(null);
      setShipmentsError(null);
      setShipmentsLoading(false);
      return;
    }

    setShipmentsLoading(true);
    setShipmentsError(null);
    setLiveBoardError(null);
    setPortalHostsError(null);
    setRelayRequestsError(null);
    setDismissedErrorKey(null);

    const unsubShipments = onSnapshot(
      query(collection(db, 'shipments'), limit(500)),
      (snap) => {
        setShipmentsError(null);
        const list: Shipment[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Shipment, 'id'>),
        }));
        setShipments(list);
        setShipmentsLoading(false);
      },
      (err) => {
        setShipmentsError(`shipments: ${err.message || 'Firestore connection error'}`);
        setShipmentsLoading(false);
      },
    );

    let unsubHosts = () => {};
    if (canReadPortalHosts) {
      unsubHosts = onSnapshot(
        query(collection(db, 'portalHosts'), limit(100)),
        (snap) => {
          setPortalHostsError(null);
          const list: PortalHost[] = snap.docs.map((d) => ({
            uid: d.id,
            ...(d.data() as Omit<PortalHost, 'uid'>),
          }));
          setPortalHosts(list);
        },
        (err) => {
          setPortalHostsError(`portalHosts: ${err.message || 'Failed to read portalHosts'}`);
        },
      );
    } else {
      setPortalHosts([]);
    }

    let unsubRelay = () => {};
    if (canReadRelayRequests) {
      unsubRelay = onSnapshot(
        query(collection(db, 'portalRelayRequests'), limit(80)),
        (snap) => {
          setRelayRequestsError(null);
          const list: PortalRelayRequest[] = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PortalRelayRequest, 'id'>),
            }))
            .sort(
              (a, b) =>
                toMillis(b.createdAt || b.updatedAt) - toMillis(a.createdAt || a.updatedAt),
            );
          setRelayRequests(list);
        },
        (err) => {
          setRelayRequestsError(
            `portalRelayRequests: ${err.message || 'Failed to load portalRelayRequests'}`,
          );
        },
      );
    } else {
      setRelayRequests([]);
    }

    const unsubFdds = onSnapshot(
      doc(db, 'liveDashboard', 'fdds'),
      (snap) => {
        setLiveBoardError(null);
        setFddsDoc(snap.exists() ? (snap.data() as LiveDashboardDoc) : null);
      },
      (err) => {
        setLiveBoardError(`liveDashboard/fdds: ${err.message || 'Permission error'}`);
      },
    );

    const unsubFdps = onSnapshot(
      doc(db, 'liveDashboard', 'fdps'),
      (snap) => {
        setLiveBoardError(null);
        setFdpsDoc(snap.exists() ? (snap.data() as LiveDashboardDoc) : null);
      },
      (err) => {
        setLiveBoardError(`liveDashboard/fdps: ${err.message || 'Permission error'}`);
      },
    );

    let unsubPending = () => {};
    if (isAdmin) {
      unsubPending = onSnapshot(
        query(collection(db, 'teamMembers'), limit(200)),
        (snap) => {
          let count = 0;
          snap.docs.forEach((d) => {
            if ((d.data() as {status?: string}).status === 'pending') count++;
          });
          setPendingMembersCount(count);
        },
        () => {},
      );
    } else {
      setPendingMembersCount(0);
    }

    // Lightweight live GPS + station zone listeners matching native Firestore rules
    const locUnsubs: Array<() => void> = [];
    let unsubZone = () => {};
    if (canViewSmartMonitor && user?.uid) {
      unsubZone = onSnapshot(
        doc(db, 'stationZones', 'primary'),
        (snap) => {
          setStationZone(snap.exists() ? ({id: snap.id, ...(snap.data() as Omit<StationZone, 'id'>)}) : null);
        },
        () => {},
      );
      if (isAdmin) {
        locUnsubs.push(
          onSnapshot(
            collection(db, 'memberLocations'),
            (snap) => {
              const list: MemberLocation[] = snap.docs.map((d) => ({
                uid: d.id,
                ...(d.data() as Omit<MemberLocation, 'uid'>),
              }));
              setMemberLocations(list);
            },
            () => {},
          ),
        );
      } else {
        const scopedUids = Array.from(
          new Set([user.uid, ...(Array.isArray(member?.monitorTargetUids) ? member.monitorTargetUids : [])].filter(Boolean)),
        );
        const byUid: Record<string, MemberLocation> = {};
        for (const uid of scopedUids) {
          locUnsubs.push(
            onSnapshot(
              doc(db, 'memberLocations', uid),
              (snap) => {
                if (snap.exists()) {
                  byUid[uid] = {uid: snap.id, ...(snap.data() as Omit<MemberLocation, 'uid'>)};
                } else {
                  delete byUid[uid];
                }
                setMemberLocations(Object.values(byUid));
              },
              () => {},
            ),
          );
        }
      }
    } else {
      setMemberLocations([]);
      setStationZone(null);
    }

    return () => {
      unsubShipments();
      unsubHosts();
      unsubRelay();
      unsubFdds();
      unsubFdps();
      unsubPending();
      unsubZone();
      locUnsubs.forEach((fn) => fn());
    };
  }, [isApproved, isAdmin, canReadPortalHosts, canReadRelayRequests, canViewSmartMonitor, user?.uid, member?.monitorTargetUids, refreshTick]);

  const activeFollowUpCount = useMemo(
    () => shipments.filter((s) => !(isAdmin && s.hiddenForAdmin)).length,
    [shipments, isAdmin],
  );

  const driverFollowUpCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of shipments) {
      if (isAdmin && s.hiddenForAdmin) continue;
      const key = normalizeDriverKey(s.driverName);
      if (!key) continue;
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [shipments, isAdmin]);

  const gpsTelemetryMap = useMemo(
    () => buildGpsTelemetryMap(memberLocations, stationZone, alertRules),
    [memberLocations, stationZone, alertRules],
  );

  const exceptions = useMemo(
    () =>
      buildOperationalExceptions({
        fddsDoc,
        fdpsDoc,
        shipments,
        isAdmin,
        gpsMap: gpsTelemetryMap,
        rules: alertRules,
      }),
    [fddsDoc, fdpsDoc, shipments, isAdmin, gpsTelemetryMap, alertRules],
  );

  const activeExceptions = useMemo(
    () => exceptions.filter((e) => isExceptionActive(e, alertStates)),
    [exceptions, alertStates],
  );

  const activeCriticalCount = useMemo(
    () => activeExceptions.filter((e) => e.severity === 'critical').length,
    [activeExceptions],
  );

  const leaderboard = useMemo(
    () =>
      buildTeamLeaderboard({
        fddsDoc,
        fdpsDoc,
        shipments,
        isAdmin,
        gpsMap: gpsTelemetryMap,
        targetRate: Number(fddsDoc?.targetRatePct ?? fddsDoc?.targetRate ?? defaultTargetRate),
      }),
    [fddsDoc, fdpsDoc, shipments, isAdmin, gpsTelemetryMap, defaultTargetRate],
  );

  // Deduplicated optional sound / browser notification for new critical alerts
  useEffect(() => {
    const newCriticals = activeExceptions.filter(
      (e) => e.severity === 'critical' && !seenCriticalAlertIdsRef.current.has(e.id),
    );
    if (newCriticals.length === 0) return;
    // Skip alerting on initial load snapshot; only alert on subsequent arrivals
    const isInitialSeed = seenCriticalAlertIdsRef.current.size === 0;
    newCriticals.forEach((e) => seenCriticalAlertIdsRef.current.add(e.id));
    if (isInitialSeed) return;

    if (alertRules.soundEnabled) playGentleAlertChime();
    if (
      alertRules.browserNotifyEnabled &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      const top = newCriticals[0];
      try {
        new Notification(lang === 'ar' ? `تنبيه DAY5: ${top.driverName}` : `DAY5 Alert: ${top.driverName}`, {
          body: lang === 'ar' ? `${top.titleAr} — ${top.metricLabel}` : `${top.titleEn} — ${top.metricLabel}`,
        });
      } catch {
        // ignore notification errors
      }
    }
  }, [activeExceptions, alertRules.soundEnabled, alertRules.browserNotifyEnabled, lang]);

  const handleRefreshAll = useCallback(() => {
    setRefreshing(true);
    setRefreshTick((v) => v + 1);
    window.setTimeout(() => setRefreshing(false), 750);
  }, []);

  const handleShareQuickReport = useCallback(() => {
    const text = formatShiftSummaryText({
      lang,
      fddsDoc,
      fdpsDoc,
      defaultTargetRate,
      activeFollowUpCount,
      exceptions: activeExceptions,
      leaderboard,
    });
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedQuickReport(true);
    window.setTimeout(() => setCopiedQuickReport(false), 1800);
  }, [lang, fddsDoc, fdpsDoc, defaultTargetRate, activeFollowUpCount, activeExceptions, leaderboard]);

  const navItems = useMemo(() => {
    const items: Array<{id: NavSection; label: string; icon: React.ReactNode; visible: boolean}> = [
      {
        id: 'fdds',
        label: t('navFdds'),
        icon: <TrendingUp className="w-4 h-4 shrink-0" />,
        visible: hasFeature('fdds'),
      },
      {
        id: 'fdps',
        label: t('navFdps'),
        icon: <BarChart3 className="w-4 h-4 shrink-0" />,
        visible: hasFeature('fdps'),
      },
      {
        id: 'followup',
        label: t('navFollowUp'),
        icon: <ClipboardList className="w-4 h-4 shrink-0" />,
        visible: hasFeature('sheet'),
      },
      {
        id: 'alerts',
        label: lang === 'ar' ? 'التنبيهات والتقارير' : 'Alerts & Reports',
        icon: <Bell className="w-4 h-4 shrink-0" />,
        visible: true,
      },
      {
        id: 'portal',
        label: t('navPortal'),
        icon: <Monitor className="w-4 h-4 shrink-0" />,
        visible: hasFeature('portal') || hasFeature('portal_spectator'),
      },
      {
        id: 'gridmaster',
        label: isAdmin ? t('navGridMaster') : t('navSettings'),
        icon: isAdmin ? <Shield className="w-4 h-4 shrink-0" /> : <Settings className="w-4 h-4 shrink-0" />,
        visible: true,
      },
    ];
    return items.filter((item) => item.visible);
  }, [t, lang, hasFeature, isAdmin]);

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === activeNav)) {
      setActiveNav(navItems[0].id);
    }
  }, [navItems, activeNav]);

  const handleJumpToFollowUp = useCallback((driverName: string) => {
    setFollowUpDriverFilter(driverName);
    setActiveNav('followup');
  }, []);

  const handleLocateDriverOnMap = useCallback(
    (driverName: string) => {
      if (!canViewSmartMonitor) return;
      setMonitorFocusDriver(driverName);
      setSmartMonitorOpen(true);
    },
    [canViewSmartMonitor],
  );

  const mobileDockItems = useMemo(() => {
    const preferred: NavSection[] = ['fdds', 'followup', 'alerts'];
    const ordered = preferred
      .map((id) => navItems.find((item) => item.id === id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    if (ordered.length >= 3) return ordered.slice(0, canViewSmartMonitor ? 3 : 4);
    return navItems.slice(0, canViewSmartMonitor ? 3 : 4);
  }, [navItems, canViewSmartMonitor]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--ops-bg)] text-[var(--ops-muted)] text-sm font-display">
        {t('loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthGate
          mode="login"
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
          theme={theme}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        />
        <OfflineIndicator label={t('offlineBanner')} />
      </>
    );
  }

  if (!isAdmin && member?.status === 'pending') {
    return (
      <>
        <AuthGate
          mode="pending"
          member={member}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
          theme={theme}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        />
        <OfflineIndicator label={t('offlineBanner')} />
      </>
    );
  }

  if (!isAdmin && member?.status !== 'approved') {
    return (
      <>
        <AuthGate
          mode="restricted"
          member={member}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
          theme={theme}
          onToggleTheme={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
        />
        <OfflineIndicator label={t('offlineBanner')} />
      </>
    );
  }

  const activeNavLabel = navItems.find((item) => item.id === activeNav)?.label || t('appName');

  return (
    <div className="min-h-screen flex bg-[var(--ops-bg)] text-[var(--ops-ink)]">
      {/* Primary Side Navigation Rail (Desktop >= 1024px) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen border-e border-[var(--ops-line)] bg-[var(--ops-surface)] transition-[width] duration-200 ease-out z-30 ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[252px]'
        }`}
      >
        {/* Sidebar Brand Header + Collapse Toggle */}
        <div
          className={`h-16 border-b border-[var(--ops-line)] flex items-center shrink-0 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveNav(navItems[0]?.id || 'fdds')}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            title={t('appName')}
          >
            <img
              src="/icon.svg"
              alt="DAY5"
              className="w-8 h-8 rounded-xl border border-[var(--ops-line)] shrink-0"
            />
            {!sidebarCollapsed && (
              <span className="font-display text-[17px] font-bold tracking-tight text-[var(--ops-ink)] whitespace-nowrap truncate">
                {t('appName')}
              </span>
            )}
          </button>

          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="p-1.5 rounded-lg text-[var(--ops-muted)] hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer shrink-0"
              title={lang === 'ar' ? 'طي القائمة الجانبية' : 'Collapse sidebar'}
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Expand button when collapsed */}
        {sidebarCollapsed && (
          <div className="px-2 pt-3 flex justify-center">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="w-full flex items-center justify-center p-2 rounded-xl border border-[var(--ops-line)] text-[var(--ops-muted)] hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
              title={lang === 'ar' ? 'توسيع القائمة الجانبية' : 'Expand sidebar'}
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Side Tabs */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto"
        >
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'gridmaster') {
                    setGridMasterTab(isAdmin ? 'admin' : 'settings');
                  }
                  setActiveNav(item.id);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2.5 px-3.5 py-2.5'
                } rounded-xl text-[13px] transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--ops-primary-container)] text-[var(--ops-on-container)] font-semibold'
                    : 'text-[var(--ops-muted)] hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)]/75 font-medium'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className={active ? 'text-[var(--ops-primary)]' : 'opacity-85'}>
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!sidebarCollapsed && item.id === 'followup' && activeFollowUpCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] opacity-80 shrink-0">
                    {activeFollowUpCount}
                  </span>
                )}
                {!sidebarCollapsed && item.id === 'alerts' && activeExceptions.length > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold shrink-0 ${
                      activeCriticalCount > 0 ? 'text-rose-500' : 'text-amber-500'
                    }`}
                  >
                    {activeExceptions.length}
                  </span>
                )}
                {!sidebarCollapsed &&
                  item.id === 'gridmaster' &&
                  isAdmin &&
                  pendingMembersCount > 0 && (
                    <span className="font-mono tabular-nums text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                      {pendingMembersCount}
                    </span>
                  )}
              </button>
            );
          })}

          {/* Smart Monitor Live Action inside Side Rail (Admin or granted members) */}
          {canViewSmartMonitor && (
            <div className="pt-3 mt-3 border-t border-[var(--ops-line)]">
              <button
                type="button"
                onClick={() => setSmartMonitorOpen(true)}
                title={t('navSmartMonitor')}
                className={`w-full inline-flex items-center ${
                  sidebarCollapsed ? 'justify-center p-2.5' : 'justify-between gap-2 px-3.5 py-2.5'
                } rounded-xl ops-primary-btn text-[13px] font-semibold whitespace-nowrap cursor-pointer shadow-sm`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Radio className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{t('navSmartMonitor')}</span>}
                </span>
                {!sidebarCollapsed && (
                  <span className="font-mono text-[10px] tracking-wider opacity-90 shrink-0">
                    LIVE
                  </span>
                )}
              </button>
            </div>
          )}
        </nav>

        {/* Sidebar Account & Role Footer */}
        <div className="p-3 border-t border-[var(--ops-line)] shrink-0">
          <button
            type="button"
            onClick={() => {
              setGridMasterTab('settings');
              setActiveNav('gridmaster');
            }}
            title={displayLabel}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center p-2' : 'justify-between gap-2 px-3 py-2'
            } rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/45 hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer`}
          >
            {sidebarCollapsed ? (
              <Settings className="w-4 h-4 text-[var(--ops-primary)]" />
            ) : (
              <>
                <div className="min-w-0 text-start">
                  <div className="text-[12.5px] font-semibold text-[var(--ops-ink)] truncate">
                    {displayLabel}
                  </div>
                  <div className="text-[11px] ops-muted truncate">
                    {isAdmin ? t('roleAdmin') : t('roleMember')}
                  </div>
                </div>
                <Settings className="w-4 h-4 text-[var(--ops-primary)] shrink-0" />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Right Workspace Column: Slim Top Command Bar + Main Viewport */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 h-14 lg:h-16 border-b border-[var(--ops-line)] bg-[var(--ops-surface)]/92 backdrop-blur-md shrink-0 print:hidden">
          <div className="h-full max-w-[1440px] mx-auto px-4 lg:px-6 flex items-center justify-between gap-4">
            {/* Start Zone: Mobile Drawer Trigger + Brand (mobile) + Current Section Title */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ms-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 text-[var(--ops-ink)] cursor-pointer shrink-0"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setActiveNav(navItems[0]?.id || 'fdds')}
                className="lg:hidden flex items-center gap-2 cursor-pointer shrink-0"
              >
                <img
                  src="/icon.svg"
                  alt="DAY5"
                  className="w-7 h-7 rounded-xl border border-[var(--ops-line)] shrink-0"
                />
                <span className="font-display text-[15px] font-bold tracking-tight text-[var(--ops-ink)]">
                  {t('appName')}
                </span>
              </button>

              <div className="hidden lg:flex items-center gap-2.5 min-w-0 text-[13px]">
                <span className="ops-muted whitespace-nowrap">{t('appName')}</span>
                <span className="ops-muted" aria-hidden="true">
                  /
                </span>
                <span className="font-display font-semibold text-[15px] text-[var(--ops-ink)] truncate">
                  {activeNavLabel}
                </span>
              </div>
            </div>

            {/* End Zone: Quick Utility Controls & Mobile Smart Monitor */}
            <div className="flex items-center gap-1.5 shrink-0">
              {canViewSmartMonitor && (
                <button
                  type="button"
                  onClick={() => setSmartMonitorOpen(true)}
                  className="lg:hidden inline-flex items-center gap-1.5 rounded-xl ops-primary-btn px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  title={t('navSmartMonitor')}
                >
                  <Radio className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('navSmartMonitor')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleShareQuickReport}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 hover:bg-[var(--ops-surface-variant)] px-2.5 py-2 text-[12px] font-medium text-[var(--ops-ink)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={t('copyReport')}
              >
                <Share2 className="w-3.5 h-3.5 text-[var(--ops-primary)]" />
                <span className="hidden md:inline">
                  {copiedQuickReport ? t('copied') : t('copyReport')}
                </span>
              </button>

              <button
                type="button"
                onClick={handleRefreshAll}
                className="p-2 rounded-xl border border-transparent hover:border-[var(--ops-line)] hover:bg-[var(--ops-surface-variant)] text-[var(--ops-muted)] hover:text-[var(--ops-ink)] transition-colors cursor-pointer"
                title={t('refresh')}
                aria-label={t('refresh')}
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? 'animate-ops-spin text-[var(--ops-primary)]' : ''}`}
                />
              </button>

              <PWAInstallButton label={t('installApp')} compact lang={lang} />

              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--ops-line)] px-2.5 py-1.5 text-[12px] font-semibold text-[var(--ops-muted)] hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label="Switch language"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{lang === 'en' ? 'AR' : 'EN'}</span>
              </button>

              <button
                type="button"
                onClick={() => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))}
                className="p-2 rounded-xl border border-[var(--ops-line)] text-[var(--ops-muted)] hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] transition-colors cursor-pointer"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Slide-Over Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 w-[280px] max-w-[85vw] bg-[var(--ops-surface)] border-e border-[var(--ops-line)] flex flex-col h-full">
              <div className="h-16 px-4 border-b border-[var(--ops-line)] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/icon.svg"
                    alt="DAY5"
                    className="w-7 h-7 rounded-xl border border-[var(--ops-line)]"
                  />
                  <span className="font-display text-base font-bold">{t('appName')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-xl text-[var(--ops-muted)] hover:bg-[var(--ops-surface-variant)] cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {canViewSmartMonitor && (
                <div className="p-3 border-b border-[var(--ops-line)]">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setSmartMonitorOpen(true);
                    }}
                    className="w-full inline-flex items-center justify-between gap-2 rounded-xl ops-primary-btn px-4 py-3 text-[13px] font-semibold cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Radio className="w-4 h-4" />
                      <span>{t('navSmartMonitor')}</span>
                    </span>
                    <span className="font-mono text-[10px] tracking-wider opacity-90">LIVE</span>
                  </button>
                </div>
              )}

              <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const active = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'gridmaster') {
                          setGridMasterTab(isAdmin ? 'admin' : 'settings');
                        }
                        setActiveNav(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[13px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--ops-primary-container)] text-[var(--ops-on-container)] font-semibold'
                          : 'text-[var(--ops-muted)] hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'followup' && activeFollowUpCount > 0 && (
                        <span className="font-mono tabular-nums text-[11px]">{activeFollowUpCount}</span>
                      )}
                      {item.id === 'gridmaster' && isAdmin && pendingMembersCount > 0 && (
                        <span className="font-mono tabular-nums text-[11px] font-bold text-amber-500">
                          {pendingMembersCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              <div className="p-3 border-t border-[var(--ops-line)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold truncate">{displayLabel}</div>
                  <div className="text-[11px] ops-muted truncate">
                    {isAdmin ? t('roleAdmin') : t('roleMember')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGridMasterTab('settings');
                    setActiveNav('gridmaster');
                    setMobileMenuOpen(false);
                  }}
                  className="p-2 rounded-xl border border-[var(--ops-line)] text-[var(--ops-muted)] hover:text-[var(--ops-ink)] cursor-pointer"
                  title={t('tabSettings')}
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Workspace */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 pt-5 pb-24 lg:px-6 lg:py-6">
          {(() => {
            const activeBannerError =
              activeNav === 'portal'
                ? shipmentsError || authError || portalHostsError || relayRequestsError
                : activeNav === 'followup'
                  ? shipmentsError || liveBoardError || authError
                  : activeNav === 'fdds' || activeNav === 'fdps'
                    ? liveBoardError || authError
                    : authError;
            if (!activeBannerError || dismissedErrorKey === activeBannerError) return null;
            return (
              <div className="mb-5 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-[13px] text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-mono break-all">{activeBannerError}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleRefreshAll}
                    className="rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    {lang === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissedErrorKey(activeBannerError)}
                    className="p-1 rounded-lg hover:bg-red-500/20 cursor-pointer"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

        {activeNav === 'fdds' && (
          <LiveBoardView
            boardType="fdds"
            lang={lang}
            canUploadRateSheet={isAdmin || hasFeature('rate_sheet')}
            defaultTargetRate={defaultTargetRate}
            actorUid={user.uid}
            actorName={displayLabel}
            actorEmail={actorEmail}
            driverFollowUpCounts={driverFollowUpCounts}
            onJumpToFollowUp={handleJumpToFollowUp}
            exceptions={activeExceptions}
            canLocateOnMap={canViewSmartMonitor}
            onLocateDriver={handleLocateDriverOnMap}
            onOpenAlerts={() => setActiveNav('alerts')}
          />
        )}

        {activeNav === 'fdps' && (
          <LiveBoardView
            boardType="fdps"
            lang={lang}
            canUploadRateSheet={isAdmin || hasFeature('rate_sheet')}
            defaultTargetRate={defaultTargetRate}
            actorUid={user.uid}
            actorName={displayLabel}
            actorEmail={actorEmail}
            driverFollowUpCounts={driverFollowUpCounts}
            onJumpToFollowUp={handleJumpToFollowUp}
            exceptions={activeExceptions}
            canLocateOnMap={canViewSmartMonitor}
            onLocateDriver={handleLocateDriverOnMap}
            onOpenAlerts={() => setActiveNav('alerts')}
          />
        )}

        {activeNav === 'followup' && (
          <FollowUpView
            shipments={shipments}
            relayRequests={relayRequests}
            fddsDoc={fddsDoc}
            fdpsDoc={fdpsDoc}
            loading={shipmentsLoading}
            lang={lang}
            isAdmin={isAdmin}
            actorUid={user.uid}
            actorName={displayLabel}
            actorEmail={actorEmail}
            actorEmailVerified={Boolean(user.emailVerified)}
            memberStatus={member?.status || ''}
            memberRole={member?.role || ''}
            driverFilter={followUpDriverFilter}
            onChangeDriverFilter={setFollowUpDriverFilter}
            exceptions={activeExceptions}
            canLocateOnMap={canViewSmartMonitor}
            onLocateDriver={handleLocateDriverOnMap}
            onOpenAlerts={() => setActiveNav('alerts')}
          />
        )}

        {activeNav === 'alerts' && (
          <OpsAlertsAndReportsView
            lang={lang}
            fddsDoc={fddsDoc}
            fdpsDoc={fdpsDoc}
            defaultTargetRate={defaultTargetRate}
            activeFollowUpCount={activeFollowUpCount}
            exceptions={exceptions}
            leaderboard={leaderboard}
            alertRules={alertRules}
            onChangeAlertRules={handleChangeAlertRules}
            alertStates={alertStates}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onSnoozeAlert={handleSnoozeAlert}
            onRestoreAlert={handleRestoreAlert}
            onClearAllAlertStates={handleClearAllAlertStates}
            canLocateOnMap={canViewSmartMonitor}
            onLocateDriver={handleLocateDriverOnMap}
            onJumpToFollowUp={handleJumpToFollowUp}
          />
        )}

        {activeNav === 'portal' && (
          <PortalView
            lang={lang}
            isAdmin={isAdmin}
            canControlPortal={isAdmin || hasFeature('portal')}
            assignedHostUid={member?.portalHostUid}
            actorUid={user.uid}
            actorName={displayLabel}
            actorEmail={actorEmail}
            portalHosts={portalHosts}
          />
        )}

        {activeNav === 'gridmaster' && (
          <GridMasterView
            lang={lang}
            onChangeLang={setLang}
            theme={theme}
            onChangeTheme={setTheme}
            accentTheme={accentTheme}
            onChangeAccentTheme={setAccentTheme}
            defaultTargetRate={defaultTargetRate}
            onChangeTargetRate={setDefaultTargetRate}
            isAdmin={isAdmin}
            actorUid={user.uid}
            actorName={displayLabel}
            actorEmail={actorEmail}
            portalHosts={portalHosts}
            initialTab={gridMasterTab}
            smartMonitorSettings={smartMonitorSettings}
            onChangeSmartMonitorSettings={handleChangeSmartMonitorSettings}
            onOpenSmartMonitor={() => {
              if (canViewSmartMonitor) setSmartMonitorOpen(true);
            }}
          />
        )}
        </main>
      </div>

      {/* Mobile Dock Navigation Bar (< 1024px — thumb-zone >=44px hitboxes, <=15% sticky height cap) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-[62px] border-t border-[var(--ops-line)] bg-[var(--ops-surface)]/95 backdrop-blur-md px-1.5 flex items-center justify-around print:hidden">
        {mobileDockItems.map((item) => {
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'gridmaster') setGridMasterTab(isAdmin ? 'admin' : 'settings');
                setActiveNav(item.id);
              }}
              className={`min-w-[48px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-medium whitespace-nowrap cursor-pointer relative ${
                active ? 'text-[var(--ops-primary)] font-semibold' : 'text-[var(--ops-muted)]'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-[68px]">
                {item.id === 'alerts' ? (lang === 'ar' ? 'التنبيهات' : 'Alerts') : item.label}
              </span>
              {item.id === 'alerts' && activeExceptions.length > 0 && (
                <span
                  className={`font-mono text-[9px] font-bold leading-none absolute top-0.5 end-1.5 ${
                    activeCriticalCount > 0 ? 'text-rose-500' : 'text-amber-500'
                  }`}
                >
                  {activeExceptions.length}
                </span>
              )}
            </button>
          );
        })}

        {canViewSmartMonitor && (
          <button
            type="button"
            onClick={() => setSmartMonitorOpen(true)}
            className="min-w-[52px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-xl ops-primary-btn text-[10px] font-semibold whitespace-nowrap cursor-pointer"
          >
            <Radio className="w-4 h-4" />
            <span>{lang === 'ar' ? 'الرادار' : 'Monitor'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setGridMasterTab('settings');
            setActiveNav('gridmaster');
          }}
          className={`min-w-[48px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-medium whitespace-nowrap cursor-pointer ${
            activeNav === 'gridmaster' ? 'text-[var(--ops-primary)] font-semibold' : 'text-[var(--ops-muted)]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>{t('tabSettings')}</span>
        </button>
      </nav>

      {/* Smart Monitor Workspace (Admin or members granted monitor) */}
      {canViewSmartMonitor && smartMonitorOpen && (
        <SmartMonitorModal
          lang={lang}
          actorUid={user.uid}
          actorName={displayLabel}
          actorEmail={actorEmail}
          isAdmin={isAdmin}
          allowedTargetUids={member?.monitorTargetUids ?? null}
          allowedTargetNames={member?.monitorTargetNames ?? null}
          shipments={shipments}
          settings={smartMonitorSettings}
          onChangeSettings={handleChangeSmartMonitorSettings}
          initialFocusDriver={monitorFocusDriver}
          onClearInitialFocus={() => setMonitorFocusDriver(null)}
          onClose={() => {
            setMonitorFocusDriver(null);
            setSmartMonitorOpen(false);
          }}
        />
      )}

      <OfflineIndicator label={t('offlineBanner')} />
    </div>
  );
}
