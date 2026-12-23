import React, {useEffect, useMemo, useState} from 'react';
import {
  Activity,
  Archive,
  Check,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  Download,
  Globe,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Sun,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {db, signOutUser} from '../lib/firebase';
import {downloadChromeExtensionZip} from '../lib/extensionBuilder';
import {getTranslator, type Lang} from '../lib/i18n';
import {formatTimeAgo, logActivity, toMillis} from '../lib/utils';
import {PERMISSION_PRESETS} from '../lib/opsIntelligence';
import {type SmartMonitorSettings} from '../lib/smartMonitor';
import {
  ALL_FEATURES,
  DEFAULT_STANDARD_FEATURES,
  type AccentTheme,
  type ActivityLog,
  type FeatureKey,
  type MemberRole,
  type MemberStatus,
  type PortalHost,
  type TeamMember,
  type TeamTask,
} from '../types/ops';
import {PWAInstallButton} from './PWAInstallButton';

interface GridMasterViewProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: 'light' | 'dark';
  onChangeTheme: (theme: 'light' | 'dark') => void;
  accentTheme: AccentTheme;
  onChangeAccentTheme: (accent: AccentTheme) => void;
  defaultTargetRate: number;
  onChangeTargetRate: (rate: number) => void;
  isAdmin: boolean;
  actorUid: string;
  actorName: string;
  actorEmail?: string;
  portalHosts: PortalHost[];
  initialTab?: 'admin' | 'host' | 'settings';
  smartMonitorSettings: SmartMonitorSettings;
  onChangeSmartMonitorSettings: (next: SmartMonitorSettings) => void;
  onOpenSmartMonitor: () => void;
}

export const GridMasterView: React.FC<GridMasterViewProps> = ({
  lang,
  onChangeLang,
  theme,
  onChangeTheme,
  accentTheme,
  onChangeAccentTheme,
  defaultTargetRate,
  onChangeTargetRate,
  isAdmin,
  actorUid,
  actorName,
  actorEmail = '',
  portalHosts,
  initialTab,
  smartMonitorSettings,
  onChangeSmartMonitorSettings,
  onOpenSmartMonitor,
}) => {
  const t = getTranslator(lang);
  const [activeTab, setActiveTab] = useState<'admin' | 'host' | 'settings'>(
    initialTab || (isAdmin ? 'admin' : 'settings'),
  );

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Admin state
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [tasks, setTasks] = useState<TeamTask[]>([]);

  // Inline member editing
  const [editingMemberUid, setEditingMemberUid] = useState<string | null>(null);
  const [customNameDraft, setCustomNameDraft] = useState('');

  // New Task form (exact mobile schema: notes + items checklist)
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [archivingSheet, setArchivingSheet] = useState(false);
  const [archiveNotice, setArchiveNotice] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [permError, setPermError] = useState<string | null>(null);
  const [togglingTeamMonitor, setTogglingTeamMonitor] = useState(false);
  const [teamMonitorNotice, setTeamMonitorNotice] = useState<string | null>(null);
  const [targetPickerMode, setTargetPickerMode] = useState<
    {kind: 'member'; member: TeamMember} | {kind: 'all'} | null
  >(null);
  const [targetPickerDraft, setTargetPickerDraft] = useState<string[]>([]);
  const [targetPickerSearch, setTargetPickerSearch] = useState('');
  const [targetPickerEnableAccess, setTargetPickerEnableAccess] = useState(true);
  const [savingTargets, setSavingTargets] = useState(false);

  // Team Host state
  const [selectedHostUid, setSelectedHostUid] = useState<string>('');
  const [remoteText, setRemoteText] = useState('');
  const [commandSentNotice, setCommandSentNotice] = useState<string | null>(null);

  // Settings local draft
  const [rateDraft, setRateDraft] = useState<number>(defaultTargetRate);
  const [savedSettingsNotice, setSavedSettingsNotice] = useState(false);

  useEffect(() => {
    setRateDraft(defaultTargetRate);
  }, [defaultTargetRate]);

  useEffect(() => {
    if (!isAdmin) return;
    const unsubMembers = onSnapshot(
      query(collection(db, 'teamMembers'), limit(200)),
      (snap) => {
        const list: TeamMember[] = snap.docs.map((d) => ({
          uid: d.id,
          ...(d.data() as Omit<TeamMember, 'uid'>),
        }));
        list.sort((a, b) => {
          if (a.status === 'pending' && b.status !== 'pending') return -1;
          if (b.status === 'pending' && a.status !== 'pending') return 1;
          return (a.customName || a.displayName || a.email || '').localeCompare(
            b.customName || b.displayName || b.email || '',
          );
        });
        setMembers(list);
      },
      (err) => {
        setArchiveNotice(`teamMembers: ${err.message || 'Permission denied'}`);
      },
    );

    const unsubLogs = onSnapshot(
      query(collection(db, 'activityLogs'), limit(60)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<ActivityLog, 'id'> & {timestamp?: unknown};
            return {
              id: d.id,
              ...raw,
              createdAt: raw.createdAt || (raw.timestamp as ActivityLog['createdAt']) || null,
            };
          })
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))
          .slice(0, 40);
        setLogs(list);
      },
      () => {},
    );

    const unsubTasks = onSnapshot(
      query(collection(db, 'teamTasks'), limit(60)),
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<TeamTask, 'id'> & {timestamp?: unknown};
            return {
              id: d.id,
              ...raw,
              createdAt: raw.createdAt || (raw.timestamp as TeamTask['createdAt']) || null,
            };
          })
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setTasks(list);
      },
      () => {},
    );

    return () => {
      unsubMembers();
      unsubLogs();
      unsubTasks();
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!selectedHostUid && portalHosts.length > 0) {
      setSelectedHostUid(portalHosts[0].uid);
    }
  }, [portalHosts, selectedHostUid]);

  const selectedHost = useMemo(
    () => portalHosts.find((h) => h.uid === selectedHostUid) || portalHosts[0] || null,
    [portalHosts, selectedHostUid],
  );

  // Member management handlers
  const handleSetMemberStatus = async (m: TeamMember, status: MemberStatus) => {
    const updates: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (status === 'approved' && (!m.allowedFeatures || m.allowedFeatures.length === 0)) {
      updates.allowedFeatures = DEFAULT_STANDARD_FEATURES;
    }
    await updateDoc(doc(db, 'teamMembers', m.uid), updates);
    const action =
      status === 'approved'
        ? m.status === 'blocked'
          ? 'UNBLOCK'
          : 'APPROVE'
        : status === 'kicked'
          ? 'KICK'
          : 'BLOCK';
    await logActivity(actorUid, actorName, action, m.email || m.uid, `Status -> ${status}`, actorEmail);
  };

  const handleToggleRole = async (m: TeamMember) => {
    const nextRole: MemberRole = m.role === 'admin' ? 'member' : 'admin';
    await updateDoc(doc(db, 'teamMembers', m.uid), {
      role: nextRole,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actorUid, actorName, 'PERMISSIONS', m.email || m.uid, `Role -> ${nextRole}`, actorEmail);
  };

  const getEffectiveMonitorAccess = (m: TeamMember): boolean => {
    if (m.role === 'admin') return true;
    return Array.isArray(m.allowedFeatures) && m.allowedFeatures.includes('monitor');
  };

  const getEffectiveMonitorTargets = (m: TeamMember): string[] => {
    return Array.isArray(m.monitorTargetUids)
      ? m.monitorTargetUids.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
  };

  const buildMonitorTargetNames = (uids: string[]): Record<string, string> => {
    const map: Record<string, string> = {};
    for (const uid of uids.slice(0, 50)) {
      const target = members.find((mem) => mem.uid === uid);
      const label =
        target?.customName ||
        target?.nickname ||
        target?.displayName ||
        target?.email ||
        uid;
      map[uid] = label.trim().slice(0, 80) || uid.slice(0, 80);
    }
    return map;
  };

  const handleToggleFeature = async (m: TeamMember, feat: FeatureKey) => {
    setPermError(null);
    const current = Array.isArray(m.allowedFeatures)
      ? m.allowedFeatures
      : [...DEFAULT_STANDARD_FEATURES];
    const isEnabling = !current.includes(feat);
    const next = isEnabling
      ? Array.from(new Set([...current, feat]))
      : current.filter((f) => f !== feat);
    try {
      await updateDoc(doc(db, 'teamMembers', m.uid), {
        allowedFeatures: next.slice(0, 12),
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        actorUid,
        actorName,
        'PERMISSIONS',
        m.email || m.uid,
        `${feat} -> ${isEnabling ? 'on' : 'off'}`,
        actorEmail,
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update permissions';
      setPermError(msg);
    }
  };

  const handleApplyPermissionPreset = async (m: TeamMember, presetId: string) => {
    const preset = PERMISSION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setPermError(null);
    try {
      await updateDoc(doc(db, 'teamMembers', m.uid), {
        allowedFeatures: preset.features.slice(0, 12),
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        actorUid,
        actorName,
        'PERMISSIONS',
        m.email || m.uid,
        `preset -> ${preset.id}`,
        actorEmail,
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to apply permission preset';
      setPermError(msg);
    }
  };

  const approvedTeamMembers = useMemo(
    () => members.filter((m) => m.status === 'approved' && m.role !== 'admin'),
    [members],
  );

  const teamSmartMonitorEnabled = useMemo(
    () =>
      approvedTeamMembers.length > 0 &&
      approvedTeamMembers.every((m) => getEffectiveMonitorAccess(m)),
    [approvedTeamMembers],
  );

  const handleToggleSmartMonitorForAll = async (enable: boolean) => {
    if (approvedTeamMembers.length === 0) return;
    setTogglingTeamMonitor(true);
    setPermError(null);
    setTeamMonitorNotice(null);
    try {
      const batch = writeBatch(db);
      for (const m of approvedTeamMembers) {
        const current = Array.isArray(m.allowedFeatures)
          ? m.allowedFeatures
          : [...DEFAULT_STANDARD_FEATURES];
        const next = enable
          ? Array.from(new Set([...current, 'monitor' as FeatureKey]))
          : current.filter((f) => f !== 'monitor');
        batch.update(doc(db, 'teamMembers', m.uid), {
          allowedFeatures: next.slice(0, 12),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await logActivity(
        actorUid,
        actorName,
        'PERMISSIONS',
        'teamMembers',
        enable ? 'monitor enabled for team' : 'monitor hidden for team',
        actorEmail,
      );
      setTeamMonitorNotice(
        enable
          ? lang === 'ar'
            ? `تم إظهار سمارت مونيتور لـ ${approvedTeamMembers.length} عضو في Firebase.`
            : `Smart Monitor enabled in Firebase for ${approvedTeamMembers.length} member(s).`
          : lang === 'ar'
            ? 'تم إخفاء سمارت مونيتور عن التيم في Firebase.'
            : 'Smart Monitor hidden from team in Firebase.',
      );
      window.setTimeout(() => setTeamMonitorNotice(null), 3500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update Smart Monitor access';
      setPermError(msg);
    } finally {
      setTogglingTeamMonitor(false);
    }
  };

  const openMemberTargetPicker = (m: TeamMember) => {
    setPermError(null);
    setTargetPickerMode({kind: 'member', member: m});
    setTargetPickerDraft([...getEffectiveMonitorTargets(m)]);
    setTargetPickerSearch('');
    setTargetPickerEnableAccess(true);
  };

  const openTeamTargetPicker = () => {
    setPermError(null);
    setTargetPickerMode({kind: 'all'});
    const first = approvedTeamMembers[0];
    const firstTargets = first ? getEffectiveMonitorTargets(first) : [];
    const allSame =
      approvedTeamMembers.length > 0 &&
      approvedTeamMembers.every((m) => {
        const list = getEffectiveMonitorTargets(m);
        return (
          list.length === firstTargets.length &&
          list.every((uid) => firstTargets.includes(uid))
        );
      });
    setTargetPickerDraft(allSame ? [...firstTargets] : []);
    setTargetPickerSearch('');
    setTargetPickerEnableAccess(true);
  };

  const toggleDraftTarget = (uid: string) => {
    setTargetPickerDraft((prev) => {
      if (prev.includes(uid)) return prev.filter((id) => id !== uid);
      if (prev.length >= 50) return prev;
      return [...prev, uid];
    });
  };

  const filteredTargetCandidates = useMemo(() => {
    const q = targetPickerSearch.trim().toLowerCase();
    return members.filter((m) => {
      if (!q) return true;
      const hay = `${m.customName || ''} ${m.nickname || ''} ${m.displayName || ''} ${m.email || ''} ${m.role || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [members, targetPickerSearch]);

  const handleSaveSmartMonitorTargets = async (overrideTargets?: string[] | null) => {
    if (!targetPickerMode) return;
    const rawList = overrideTargets === undefined ? targetPickerDraft : overrideTargets;
    const normalized =
      Array.isArray(rawList) && rawList.length > 0
        ? Array.from(new Set(rawList.filter((v) => typeof v === 'string' && v.trim().length > 0))).slice(0, 50)
        : null;
    const targetNames = normalized ? buildMonitorTargetNames(normalized) : null;

    setSavingTargets(true);
    setPermError(null);
    setTeamMonitorNotice(null);

    try {
      const recipients =
        targetPickerMode.kind === 'member' ? [targetPickerMode.member] : approvedTeamMembers;
      if (recipients.length === 0) {
        setTargetPickerMode(null);
        return;
      }

      const batch = writeBatch(db);
      for (const recipient of recipients) {
        const updatePayload: Record<string, unknown> = {
          monitorTargetUids: normalized,
          monitorTargetNames: targetNames,
          updatedAt: serverTimestamp(),
        };
        if (targetPickerEnableAccess) {
          const current = Array.isArray(recipient.allowedFeatures)
            ? recipient.allowedFeatures
            : [...DEFAULT_STANDARD_FEATURES];
          if (!current.includes('monitor')) {
            updatePayload.allowedFeatures = Array.from(
              new Set([...current, 'monitor' as FeatureKey]),
            ).slice(0, 12);
          }
        }
        batch.update(doc(db, 'teamMembers', recipient.uid), updatePayload);
      }
      await batch.commit();

      const targetDesc =
        normalized === null
          ? 'self only'
          : `${normalized.length} selected target(s)`;
      await logActivity(
        actorUid,
        actorName,
        'PERMISSIONS',
        targetPickerMode.kind === 'member'
          ? targetPickerMode.member.email || targetPickerMode.member.uid
          : 'teamMembers',
        `monitor targets -> ${targetDesc}`,
        actorEmail,
      );

      setTeamMonitorNotice(
        normalized === null
          ? lang === 'ar'
            ? 'تم مسح الأهداف (يراقب نفسه فقط)'
            : 'Targets cleared (members monitor self only).'
          : lang === 'ar'
            ? `تم حفظ ${normalized.length} شخص للمراقبة في Firebase.`
            : `Saved ${normalized.length} monitored target(s) in Firebase.`,
      );
      window.setTimeout(() => setTeamMonitorNotice(null), 4000);
      setTargetPickerMode(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save monitor targets';
      setPermError(msg);
    } finally {
      setSavingTargets(false);
    }
  };

  const handleAssignPortalHost = async (m: TeamMember, hostUid: string) => {
    const host = portalHosts.find((h) => h.uid === hostUid);
    await updateDoc(doc(db, 'teamMembers', m.uid), {
      portalHostUid: hostUid,
      portalHostName: host?.displayName || host?.hostName || '',
      updatedAt: serverTimestamp(),
    });
  };

  const handleSaveCustomName = async (m: TeamMember) => {
    await updateDoc(doc(db, 'teamMembers', m.uid), {
      customName: customNameDraft.trim(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actorUid, actorName, 'RENAME', m.email || m.uid, customNameDraft.trim(), actorEmail);
    setEditingMemberUid(null);
  };

  // Archive / Clear Follow-Up Shipments & increment each creator's archivedShipmentsCount
  const handleArchiveFollowUpSheet = async () => {
    setArchivingSheet(true);
    setArchiveNotice(null);
    try {
      const snap = await getDocs(collection(db, 'shipments'));
      if (snap.empty) {
        setArchiveNotice(lang === 'ar' ? 'شيت الفولو أب فارغ بالفعل.' : 'Follow-Up sheet is already empty.');
        setConfirmArchive(false);
        return;
      }

      const countsByCreator = new Map<string, number>();
      const batch = writeBatch(db);
      let deletedCount = 0;

      for (const d of snap.docs) {
        const data = d.data() as {createdByUid?: string};
        if (data.createdByUid) {
          countsByCreator.set(data.createdByUid, (countsByCreator.get(data.createdByUid) || 0) + 1);
        }
        batch.delete(doc(db, 'shipments', d.id));
        deletedCount++;
        if (deletedCount >= 400) break;
      }

      await batch.commit();

      // Increment archivedShipmentsCount per creator
      for (const [creatorUid, count] of countsByCreator.entries()) {
        try {
          await updateDoc(doc(db, 'teamMembers', creatorUid), {
            archivedShipmentsCount: increment(count),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if member doc doesn't exist
        }
      }

      await logActivity(
        actorUid,
        actorName,
        'DELETE',
        'shipments',
        `Archived ${deletedCount} follow-up shipments`,
        actorEmail,
      );
      setArchiveNotice(
        lang === 'ar'
          ? `تمت أرشفة وتصفير ${deletedCount} شحنة وتحديث عداد الأرشفة لكل عضو.`
          : `Archived ${deletedCount} shipments and updated member archive counters.`,
      );
      setConfirmArchive(false);
    } finally {
      setArchivingSheet(false);
    }
  };

  // Exact mobile teamTasks schema
  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const assignee = members.find((m) => m.uid === taskAssignee);
    const items = (taskDesc.trim() ? taskDesc.split(/[\n,;]+/) : [taskTitle.trim()])
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 25)
      .map((txt, idx) => ({
        id: `item_${Date.now()}_${idx}`,
        text: txt,
        done: false,
      }));

    await addDoc(collection(db, 'teamTasks'), {
      title: taskTitle.trim(),
      assigneeUid: taskAssignee || 'all',
      assigneeName: assignee
        ? assignee.customName || assignee.displayName || assignee.email
        : t('everyone'),
      createdByUid: actorUid,
      createdByName: actorName,
      status: 'pending',
      acknowledged: false,
      items: items.length > 0 ? items : [{id: `item_${Date.now()}`, text: taskTitle.trim(), done: false}],
      notes: taskDesc.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actorUid, actorName, 'ADD', 'teamTasks', taskTitle.trim(), actorEmail);
    setTaskTitle('');
    setTaskDesc('');
    setTaskAssignee('');
  };

  const handleCompleteTask = async (task: TeamTask) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    await updateDoc(doc(db, 'teamTasks', task.id), {
      status: nextStatus,
      acknowledged: true,
      completedAt: nextStatus === 'completed' ? serverTimestamp() : null,
      updatedAt: serverTimestamp(),
    });
  };

  const handleDeleteTask = async (id: string) => {
    await deleteDoc(doc(db, 'teamTasks', id));
  };

  // Exact mobile remoteCommands schema
  const handleSendRemoteCommand = async (
    type: 'TAP' | 'SCROLL' | 'SEARCH' | 'INPUT' | 'BACK' | 'RELOAD' | 'HOME' | 'HEARTBEAT',
    text = '',
  ) => {
    if (!selectedHost) return;
    await addDoc(collection(db, 'portalHosts', selectedHost.uid, 'remoteCommands'), {
      senderUid: actorUid,
      senderName: actorName,
      type,
      xPct: 0,
      yPct: 0,
      deltaY: 0,
      text,
      handled: false,
      createdAt: serverTimestamp(),
    });
    setCommandSentNotice(`${type} → ${selectedHost.displayName || selectedHost.hostName || selectedHost.uid}`);
    setTimeout(() => setCommandSentNotice(null), 2500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('gridMasterTitle')}
        </h1>

        {/* 3-Tab Segmented Switch */}
        <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                    : 'ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{t('tabAdminControl')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('host')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'host'
                    ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                    : 'ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{t('tabTeamHost')}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                : 'ops-muted hover:text-[var(--ops-ink)]'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t('tabSettings')}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: ADMIN CONTROL */}
      {isAdmin && activeTab === 'admin' && (
        <div className="space-y-6">
          {/* Team Members & Permissions */}
          <div className="ops-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--ops-line)]">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 ops-accent-text" />
                <h2 className="text-sm font-semibold text-[var(--ops-ink)]">
                  {t('teamMembersSection')} ({members.length})
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {teamMonitorNotice && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {teamMonitorNotice}
                  </span>
                )}
                {archiveNotice && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {archiveNotice}
                  </span>
                )}
                <button
                  type="button"
                  disabled={togglingTeamMonitor || approvedTeamMembers.length === 0}
                  onClick={() => handleToggleSmartMonitorForAll(!teamSmartMonitorEnabled)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                    teamSmartMonitorEnabled
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                      : 'border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/60 text-[var(--ops-ink)] hover:border-[var(--ops-primary)]'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>
                    {teamSmartMonitorEnabled
                      ? lang === 'ar'
                        ? 'إخفاء سمارت مونيتور عن التيم'
                        : 'Hide Smart Monitor from Team'
                      : lang === 'ar'
                        ? 'إظهار سمارت مونيتور للتيم'
                        : 'Show Smart Monitor to Team'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={approvedTeamMembers.length === 0}
                  onClick={openTeamTargetPicker}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar' ? 'تحديد من يراقبون (التيم)' : 'Assign Team Targets'}
                  </span>
                </button>
                {confirmArchive ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={archivingSheet}
                      onClick={handleArchiveFollowUpSheet}
                      className="rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {archivingSheet
                        ? lang === 'ar'
                          ? 'جاري الأرشفة...'
                          : 'Archiving...'
                        : lang === 'ar'
                          ? 'تأكيد الأرشفة والتصفير'
                          : 'Confirm Archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmArchive(false)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs cursor-pointer"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmArchive(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'أرشفة وتصفير الفولو أب' : 'Archive Follow-Up Sheet'}</span>
                  </button>
                )}
              </div>
            </div>

            {permError && (
              <div className="mx-4 mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-mono break-all">
                {permError}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                    <th className="text-start px-4 py-2.5">{t('customer')} / Email</th>
                    <th className="text-start px-3 py-2.5">{t('status')}</th>
                    <th className="text-start px-3 py-2.5">Role</th>
                    <th className="text-start px-3 py-2.5">Permissions</th>
                    <th className="text-start px-3 py-2.5">{t('assignedHost')}</th>
                    <th className="text-end px-4 py-2.5">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {members.map((m) => (
                    <tr key={m.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 min-w-[200px]">
                        {editingMemberUid === m.uid ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={customNameDraft}
                              onChange={(e) => setCustomNameDraft(e.target.value)}
                              placeholder={t('customName')}
                              className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs w-36"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCustomName(m)}
                              className="rounded bg-emerald-600 text-white px-2 py-1 text-[11px] cursor-pointer"
                            >
                              {t('save')}
                            </button>
                          </div>
                        ) : (
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMemberUid(m.uid);
                                setCustomNameDraft(m.customName || m.displayName || '');
                              }}
                              className="font-semibold text-slate-900 dark:text-slate-100 hover:underline text-start cursor-pointer"
                            >
                              {m.customName || m.nickname || m.displayName || 'User'}
                            </button>
                            <div className="text-[11px] text-slate-500 font-mono">{m.email}</div>
                            {typeof m.archivedShipmentsCount === 'number' && m.archivedShipmentsCount > 0 && (
                              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                                {lang === 'ar' ? `مؤرشف: ${m.archivedShipmentsCount}` : `Archived: ${m.archivedShipmentsCount}`}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            m.status === 'approved'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : m.status === 'pending'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleRole(m)}
                          className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {m.role === 'admin' ? t('roleAdmin') : t('roleMember')}
                        </button>
                      </td>

                      <td className="px-3 py-3 min-w-[300px]">
                        {m.role !== 'admin' && (
                          <div className="mb-1.5 flex flex-wrap items-center gap-1">
                            {PERMISSION_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => handleApplyPermissionPreset(m, preset.id)}
                                title={lang === 'ar' ? preset.descAr : preset.descEn}
                                className="rounded-md border border-[var(--ops-line)] bg-[var(--ops-bg)] hover:border-[var(--ops-primary)] hover:text-[var(--ops-primary)] px-2 py-0.5 text-[10px] font-medium ops-muted transition-colors cursor-pointer"
                              >
                                {lang === 'ar' ? preset.labelAr : preset.labelEn}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5">
                          {ALL_FEATURES.map((feat) => {
                            const active = (m.allowedFeatures || []).includes(feat);
                            return (
                              <button
                                key={feat}
                                type="button"
                                onClick={() => handleToggleFeature(m, feat)}
                                className={`rounded-md px-2 py-0.5 text-[10px] font-mono border transition-colors cursor-pointer ${
                                  active
                                    ? 'ops-primary-btn border-transparent'
                                    : 'bg-[var(--ops-surface-variant)]/50 ops-muted border-[var(--ops-line)] hover:border-[var(--ops-primary)]/50'
                                }`}
                              >
                                {feat}
                              </button>
                            );
                          })}
                        </div>
                        {m.role !== 'admin' && (() => {
                          const targets = getEffectiveMonitorTargets(m);
                          const hasTargets = targets.length > 0;
                          return (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openMemberTargetPicker(m)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                                  hasTargets
                                    ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20'
                                    : 'border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 ops-muted hover:text-[var(--ops-ink)] hover:border-sky-500/40'
                                }`}
                              >
                                <Crosshair className="w-3 h-3" />
                                <span>
                                  {hasTargets
                                    ? lang === 'ar'
                                      ? `يراقب: ${targets.length} أشخاص`
                                      : `Monitors: ${targets.length}`
                                    : lang === 'ar'
                                      ? 'المراقبة: نفسه فقط (تخصيص)'
                                      : 'Monitors: Self only (Assign)'}
                                </span>
                              </button>
                            </div>
                          );
                        })()}
                      </td>

                      <td className="px-3 py-3">
                        <select
                          value={m.portalHostUid || ''}
                          onChange={(e) => handleAssignPortalHost(m, e.target.value)}
                          className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-[11px]"
                        >
                          <option value="">—</option>
                          {portalHosts.map((h) => (
                            <option key={h.uid} value={h.uid}>
                              {h.hostName || h.displayName || h.uid}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {m.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleSetMemberStatus(m, 'approved')}
                              className="rounded bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                            >
                              {t('approve')}
                            </button>
                          )}
                          {m.status !== 'kicked' && (
                            <button
                              type="button"
                              onClick={() => handleSetMemberStatus(m, 'kicked')}
                              className="rounded border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 px-2 py-1 text-[11px] cursor-pointer"
                            >
                              {t('kick')}
                            </button>
                          )}
                          {m.status !== 'blocked' && (
                            <button
                              type="button"
                              onClick={() => handleSetMemberStatus(m, 'blocked')}
                              className="rounded border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 px-2 py-1 text-[11px] cursor-pointer"
                            >
                              {t('block')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mandatory Tasks + Live Activity Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Team Tasks */}
            <div className="lg:col-span-6 ops-panel p-5 space-y-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 ops-accent-text" />
                <h2 className="text-sm font-semibold text-[var(--ops-ink)]">
                  {t('tasksSection')}
                </h2>
              </div>

              <form onSubmit={handleAddTask} className="space-y-2.5 rounded-xl bg-[var(--ops-surface-variant)]/50 p-3.5 border border-[var(--ops-line)]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder={t('taskTitle')}
                    className="ops-input px-3 py-1.5 text-xs"
                  />
                  <select
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    className="ops-input px-2.5 py-1.5 text-xs"
                  >
                    <option value="">{t('everyone')}</option>
                    {members
                      .filter((m) => m.status === 'approved')
                      .map((m) => (
                        <option key={m.uid} value={m.uid}>
                          {m.customName || m.displayName || m.email}
                        </option>
                      ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder={lang === 'ar' ? 'بنود المهمة (افصل بفاصلة) أو ملاحظات...' : 'Checklist items (comma separated) or notes...'}
                  className="w-full ops-input px-3 py-1.5 text-xs"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl ops-primary-btn px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('assignTask')}</span>
                  </button>
                </div>
              </form>

              <div className="max-h-[260px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {tasks.map((task) => (
                  <div key={task.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <span className={task.status === 'completed' ? 'line-through text-slate-400' : ''}>
                          {task.title}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">{task.status}</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {task.assigneeName || task.assignedToName || t('everyone')}
                      </div>
                      {(task.notes || task.description) && (
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                          {task.notes || task.description}
                        </div>
                      )}
                      {Array.isArray(task.items) && task.items.length > 0 && (
                        <div className="mt-1 space-y-0.5 text-[11px] text-slate-500">
                          {task.items.slice(0, 4).map((it) => (
                            <div key={it.id} className={it.done ? 'line-through' : ''}>
                              • {it.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCompleteTask(task)}
                        className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 cursor-pointer"
                        title={t('markCompleted')}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task.id)}
                        className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Activity Logs */}
            <div className="lg:col-span-6 ops-panel p-5 flex flex-col">
              <div className="flex items-center gap-2 mb-3">
                <Activity className="w-4 h-4 ops-accent-text" />
                <h2 className="text-sm font-semibold text-[var(--ops-ink)]">
                  {t('activityLogsSection')}
                </h2>
              </div>
              <div className="flex-1 max-h-[380px] overflow-y-auto divide-y divide-[var(--ops-line)]">
                {logs.length === 0 ? (
                  <div className="py-10 text-center text-xs ops-muted">{t('noData')}</div>
                ) : (
                  logs.map((log) => (
                    <div key={log.id} className="py-2 text-xs flex items-start justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[var(--ops-ink)]">
                          {log.actorName || log.actorUid}
                        </span>{' '}
                        <span className="font-mono text-[11px] ops-accent-text">
                          {log.action}
                        </span>{' '}
                        {(log.trackingId || log.target) && (
                          <span className="text-slate-600 dark:text-slate-300">
                            {log.trackingId || log.target}
                          </span>
                        )}
                        {log.details && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{log.details}</div>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 whitespace-nowrap">
                        {formatTimeAgo(log.createdAt, lang)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Supervisor Tracking Audit Matrix (reads native monitorTargetUids / monitorTargetNames) */}
          <div className="ops-panel overflow-hidden">
            <div className="p-4 sm:px-5 border-b border-[var(--ops-line)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15px] font-semibold text-[var(--ops-ink)]">
                  {lang === 'ar' ? 'مصفوفة المتابعة (من يراقب من)' : 'Tracking Matrix (Who Monitors Whom)'}
                </h3>
                <p className="text-[12px] ops-muted mt-0.5">
                  {lang === 'ar'
                    ? 'ملخص فوري لحسابات المشرفين المفعّل لديهم Smart Monitor ونطاق المندوبين المصرّح بهم.'
                    : 'Live summary of members with Smart Monitor access and their assigned target drivers.'}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-[var(--ops-line)] text-[11px] font-medium ops-muted bg-[var(--ops-surface-variant)]/35">
                    <th className="px-4 py-2.5 text-start">{lang === 'ar' ? 'المشرف / العضو' : 'Supervisor'}</th>
                    <th className="px-3 py-2.5 text-start">{lang === 'ar' ? 'الدور' : 'Role'}</th>
                    <th className="px-4 py-2.5 text-start">{lang === 'ar' ? 'نطاق المراقبة' : 'Assigned Targets'}</th>
                    <th className="px-4 py-2.5 text-end">{lang === 'ar' ? 'تعديل' : 'Edit'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ops-line)]">
                  {members
                    .filter((m) => m.status === 'approved' && (m.role === 'admin' || (m.allowedFeatures || []).includes('monitor')))
                    .map((m) => {
                      const targets = getEffectiveMonitorTargets(m);
                      const namesMap = m.monitorTargetNames || {};
                      const targetLabels = targets.map((uid) => namesMap[uid] || uid.slice(0, 8));
                      return (
                        <tr key={m.uid} className="hover:bg-[var(--ops-surface-variant)]/30">
                          <td className="px-4 py-2.5 font-medium text-[var(--ops-ink)]">
                            {m.customName || m.displayName || m.email}
                          </td>
                          <td className="px-3 py-2.5 ops-muted">
                            {m.role === 'admin' ? t('roleAdmin') : t('roleMember')}
                          </td>
                          <td className="px-4 py-2.5 text-[var(--ops-ink)]">
                            {m.role === 'admin' ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                {lang === 'ar' ? 'الأسطول بالكامل (مدير)' : 'Full fleet (Admin)'}
                              </span>
                            ) : targetLabels.length > 0 ? (
                              <span>
                                {targetLabels.slice(0, 5).join(' · ')}
                                {targetLabels.length > 5 && (
                                  <span className="ops-muted">
                                    {' '}
                                    {lang === 'ar' ? `+${targetLabels.length - 5}` : `+${targetLabels.length - 5} more`}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="ops-muted">
                                {lang === 'ar' ? 'نفسه فقط' : 'Self only'}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-end">
                            {m.role !== 'admin' && (
                              <button
                                type="button"
                                onClick={() => openMemberTargetPicker(m)}
                                className="min-h-[32px] rounded-lg border border-[var(--ops-line)] px-2.5 text-[11px] font-medium hover:bg-[var(--ops-surface-variant)] cursor-pointer"
                              >
                                {lang === 'ar' ? 'تخصيص' : 'Assign'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEAM HOST */}
      {isAdmin && activeTab === 'host' && (
        <div className="space-y-6">
          {/* Download Chrome Extension Package */}
          <div className="ops-panel p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <h2 className="text-sm font-bold text-[var(--ops-ink)]">
                {t('downloadExtensionTitle')}
              </h2>
              <p className="mt-1 text-xs ops-muted leading-relaxed">
                {t('downloadExtensionDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadChromeExtensionZip(actorUid, actorName)}
              className="inline-flex items-center gap-2 rounded-xl ops-primary-btn px-4 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t('downloadZip')}</span>
            </button>
          </div>

          {/* Online Portal Hosts & Remote Control */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 ops-panel p-5 space-y-3">
              <h2 className="text-sm font-semibold text-[var(--ops-ink)]">
                {t('onlineHostsSection')} ({portalHosts.length})
              </h2>
              <div className="divide-y divide-[var(--ops-line)]">
                {portalHosts.length === 0 ? (
                  <div className="py-8 text-center text-xs ops-muted">{t('noHostsOnline')}</div>
                ) : (
                  portalHosts.map((h) => {
                    const isOnline =
                      h.isHosting === true ||
                      h.status === 'online' ||
                      h.online === true ||
                      (toMillis(h.updatedAt || h.lastHeartbeat) > 0 &&
                        Date.now() - toMillis(h.updatedAt || h.lastHeartbeat) < 120_000);
                    return (
                      <button
                        key={h.uid}
                        type="button"
                        onClick={() => setSelectedHostUid(h.uid)}
                        className={`w-full text-start py-3 px-3 rounded-xl transition-colors cursor-pointer ${
                          selectedHost?.uid === h.uid
                            ? 'bg-[var(--ops-primary-container)]'
                            : 'hover:bg-[var(--ops-surface-variant)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-white">
                            {h.displayName || h.hostName || h.uid}
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                            }`}
                          >
                            {isOnline ? 'Online' : 'Offline'}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 truncate">
                          {h.activeUrl || h.currentUrl || '—'}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {h.portalLoggedIn ? 'Logged In · ' : ''}
                          {formatTimeAgo(h.updatedAt || h.lastHeartbeat, lang)}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t('remoteFrame')} {selectedHost ? `· ${selectedHost.displayName || selectedHost.hostName || selectedHost.uid}` : ''}
                </h2>
                {commandSentNotice && (
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {commandSentNotice}
                  </span>
                )}
              </div>

              {selectedHost && (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSendRemoteCommand('RELOAD')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>RELOAD</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendRemoteCommand('HEARTBEAT')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      <span>HEARTBEAT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendRemoteCommand('HOME')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>HOME</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendRemoteCommand('BACK')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>BACK</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={remoteText}
                      onChange={(e) => setRemoteText(e.target.value)}
                      placeholder="Search tracking ID on host..."
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => handleSendRemoteCommand('SEARCH', remoteText)}
                      className="inline-flex items-center gap-1.5 rounded-xl ops-primary-btn px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>SEARCH</span>
                    </button>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 min-h-[240px] flex items-center justify-center overflow-hidden p-3">
                    {selectedHost.frameBase64 || selectedHost.lastFrameBase64 ? (
                      <img
                        src={(() => {
                          const frame = selectedHost.frameBase64 || selectedHost.lastFrameBase64 || '';
                          return frame.startsWith('data:image')
                            ? frame
                            : `data:image/jpeg;base64,${frame}`;
                        })()}
                        alt="Remote Portal Frame"
                        className="max-h-[340px] w-auto rounded border border-slate-200 dark:border-slate-800"
                      />
                    ) : (
                      <div className="text-xs text-slate-500 text-center">
                        No live frame streamed yet. Send HEARTBEAT to refresh host status.
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SETTINGS */}
      {activeTab === 'settings' && (
        <div className="max-w-3xl space-y-6">
          <div className="ops-panel p-6 space-y-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--ops-line)]">
              <div>
                <div className="text-sm font-semibold text-[var(--ops-ink)]">{actorName}</div>
                <div className="text-xs ops-muted font-mono">{actorUid}</div>
              </div>
              <PWAInstallButton label={t('installApp')} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="block text-xs font-medium ops-muted">
                  {t('languageSetting')}
                </label>
                <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
                  <button
                    type="button"
                    onClick={() => onChangeLang('en')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                      lang === 'en' ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold' : 'ops-muted'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>English (LTR)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLang('ar')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                      lang === 'ar' ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold' : 'ops-muted'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>العربية (RTL)</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium ops-muted">
                  {t('themeSetting')}
                </label>
                <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
                  <button
                    type="button"
                    onClick={() => onChangeTheme('light')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                      theme === 'light' ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold' : 'ops-muted'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>{t('lightMode')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTheme('dark')}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                      theme === 'dark' ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold' : 'ops-muted'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>{t('darkMode')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Color Palette Selector */}
            <div className="space-y-2.5">
              <label className="flex items-center gap-1.5 text-xs font-medium ops-muted">
                <Palette className="w-3.5 h-3.5 ops-accent-text" />
                <span>{t('accentThemeSetting')}</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(
                  [
                    {id: 'emerald', label: t('accentEmerald'), swatch: '#10B981'},
                    {id: 'amber', label: t('accentAmber'), swatch: '#F59E0B'},
                    {id: 'crimson', label: t('accentCrimson'), swatch: '#FB7185'},
                    {id: 'cobalt', label: t('accentCobalt'), swatch: '#6366F1'},
                  ] as const
                ).map((preset) => {
                  const selected = accentTheme === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeAccentTheme(preset.id)}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--ops-primary)] bg-[var(--ops-primary-container)] text-[var(--ops-on-container)] font-semibold'
                          : 'border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 text-[var(--ops-ink)] hover:border-[var(--ops-primary)]/40'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/20"
                        style={{backgroundColor: preset.swatch}}
                      />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium ops-muted">
                {t('defaultTargetRate')}
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={rateDraft}
                  onChange={(e) => setRateDraft(Number(e.target.value) || 0)}
                  className="w-32 ops-input px-3 py-2 text-sm font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    onChangeTargetRate(rateDraft);
                    setSavedSettingsNotice(true);
                    setTimeout(() => setSavedSettingsNotice(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl ops-primary-btn px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {savedSettingsNotice ? <Check className="w-3.5 h-3.5" /> : null}
                  <span>{savedSettingsNotice ? t('copied') : t('saveSettings')}</span>
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--ops-line)] flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex items-center gap-2 rounded-xl border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t('signOut')}</span>
              </button>
            </div>
          </div>

          {/* Admin-only Direct Smart Monitor Controls (brought outside BatHub) */}
          {isAdmin && (
            <div className="ops-panel p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[var(--ops-line)]">
                <div>
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 ops-accent-text" />
                    <h2 className="text-sm font-bold text-[var(--ops-ink)]">
                      {t('navSmartMonitor')} LIVE
                    </h2>
                  </div>
                  <p className="mt-1 text-xs ops-muted">
                    {lang === 'ar'
                      ? 'نظام مراقبة الأسطول المستقل — حركة واقعية، سرعات، غرز، فرملة وإعادة مسار'
                      : 'Standalone XGPS fleet command — realistic motion, velocity, braking & replay'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={togglingTeamMonitor || approvedTeamMembers.length === 0}
                    onClick={() => handleToggleSmartMonitorForAll(!teamSmartMonitorEnabled)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap disabled:opacity-50 cursor-pointer ${
                      teamSmartMonitorEnabled
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
                        : 'border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/60 text-[var(--ops-ink)] hover:border-[var(--ops-primary)]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>
                      {teamSmartMonitorEnabled
                        ? lang === 'ar'
                          ? 'ظاهر للتيم — إخفاء'
                          : 'Visible to Team — Hide'
                        : lang === 'ar'
                          ? 'إظهار للتيم'
                          : 'Show to Team'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={approvedTeamMembers.length === 0}
                    onClick={openTeamTargetPicker}
                    className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تحديد من يراقبون' : 'Assign Targets'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSmartMonitor}
                    className="inline-flex items-center gap-2 rounded-xl ops-primary-btn px-4 py-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'فتح سمارت مونيتور' : 'Launch Smart Monitor'}</span>
                  </button>
                </div>
              </div>
              {permError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-mono break-all">
                  {permError}
                </div>
              )}
              {teamMonitorNotice && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  {teamMonitorNotice}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 p-3.5 cursor-pointer">
                  <span className="font-medium text-[var(--ops-ink)]">
                    {lang === 'ar' ? 'عرض السرعات وسلوك القيادة للمناديب' : 'Show Driver Speeds & Telemetry'}
                  </span>
                  <input
                    type="checkbox"
                    checked={smartMonitorSettings.showDriverSpeeds}
                    onChange={(e) =>
                      onChangeSmartMonitorSettings({
                        ...smartMonitorSettings,
                        showDriverSpeeds: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[var(--ops-primary)]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 p-3.5 cursor-pointer">
                  <span className="font-medium text-[var(--ops-ink)]">
                    {lang === 'ar' ? 'الأوبريشن: الأماكن فقط بدون سرعات' : 'Operations: Location Only'}
                  </span>
                  <input
                    type="checkbox"
                    checked={smartMonitorSettings.operationsLocationOnly}
                    onChange={(e) =>
                      onChangeSmartMonitorSettings({
                        ...smartMonitorSettings,
                        operationsLocationOnly: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[var(--ops-primary)]"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 p-3.5 cursor-pointer">
                  <span className="font-medium text-[var(--ops-ink)]">
                    {lang === 'ar' ? 'تراس واحد لوحده (Single Trace Only)' : 'Single Trace Only'}
                  </span>
                  <input
                    type="checkbox"
                    checked={smartMonitorSettings.isolateSelectedTrace}
                    onChange={(e) =>
                      onChangeSmartMonitorSettings({
                        ...smartMonitorSettings,
                        isolateSelectedTrace: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[var(--ops-primary)]"
                  />
                </label>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 p-3.5">
                  <span className="font-medium text-[var(--ops-ink)]">
                    {lang === 'ar' ? 'حد السرعة (كم/س)' : 'Speed Limit'}
                  </span>
                  <div className="flex items-center gap-1">
                    {[80, 90, 100, 110].map((lim) => (
                      <button
                        key={lim}
                        type="button"
                        onClick={() =>
                          onChangeSmartMonitorSettings({
                            ...smartMonitorSettings,
                            speedLimitKmh: lim,
                          })
                        }
                        className={`px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums cursor-pointer ${
                          smartMonitorSettings.speedLimitKmh === lim
                            ? 'ops-primary-btn font-semibold'
                            : 'border border-[var(--ops-line)] ops-muted hover:text-[var(--ops-ink)]'
                        }`}
                      >
                        {lim}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Smart Monitor Target Assignment Modal */}
      {targetPickerMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--ops-line)] bg-[var(--ops-surface)] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--ops-line)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Crosshair className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[var(--ops-ink)] truncate">
                    {targetPickerMode.kind === 'member'
                      ? lang === 'ar'
                        ? `تحديد من يراقبه: ${targetPickerMode.member.customName || targetPickerMode.member.nickname || targetPickerMode.member.displayName || targetPickerMode.member.email}`
                        : `Monitor targets for: ${targetPickerMode.member.customName || targetPickerMode.member.nickname || targetPickerMode.member.displayName || targetPickerMode.member.email}`
                      : lang === 'ar'
                        ? `تحديد من يراقبون (كل التيم: ${approvedTeamMembers.length})`
                        : `Monitor targets for all team (${approvedTeamMembers.length})`}
                  </h3>
                  <p className="text-[11px] ops-muted">
                    {lang === 'ar'
                      ? 'بدون تحديد = يراقب نفسه فقط. اختر الأشخاص المسموح بمراقبتهم (بحد أقصى 50).'
                      : 'No targets selected = self only. Select the specific people they can monitor (max 50).'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTargetPickerMode(null)}
                className="p-1.5 rounded-lg ops-muted hover:text-[var(--ops-ink)] hover:bg-[var(--ops-surface-variant)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              {permError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-mono break-all">
                  {permError}
                </div>
              )}

              <label className="flex items-center gap-2 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 px-3 py-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={targetPickerEnableAccess}
                  onChange={(e) => setTargetPickerEnableAccess(e.target.checked)}
                  className="w-4 h-4 accent-[var(--ops-primary)]"
                />
                <span className="font-medium text-[var(--ops-ink)]">
                  {lang === 'ar'
                    ? 'فتح صلاحية سمارت مونيتور تلقائياً عند الحفظ'
                    : 'Automatically enable Smart Monitor access on save'}
                </span>
              </label>

              <div className="relative">
                <Search className="w-3.5 h-3.5 ops-muted absolute top-1/2 -translate-y-1/2 start-3" />
                <input
                  type="text"
                  value={targetPickerSearch}
                  onChange={(e) => setTargetPickerSearch(e.target.value)}
                  placeholder={lang === 'ar' ? 'ابحث بالاسم أو الإيميل...' : 'Search by name or email...'}
                  className="w-full ops-input ps-9 pe-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[var(--ops-ink)]">
                  {targetPickerDraft.length === 0
                    ? lang === 'ar'
                      ? 'الحالة الحالية: نفسه فقط'
                      : 'Current: Self only'
                    : lang === 'ar'
                      ? `المحدد: ${targetPickerDraft.length} / 50 شخص`
                      : `Selected: ${targetPickerDraft.length} / 50`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setTargetPickerDraft(
                        filteredTargetCandidates.slice(0, 50).map((c) => c.uid),
                      )
                    }
                    className="rounded-md border border-[var(--ops-line)] px-2 py-1 hover:border-[var(--ops-primary)] cursor-pointer"
                  >
                    {lang === 'ar' ? 'تحديد الكل' : 'Select All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetPickerDraft([])}
                    className="rounded-md border border-[var(--ops-line)] px-2 py-1 hover:border-red-400 cursor-pointer"
                  >
                    {lang === 'ar' ? 'مسح' : 'Clear'}
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-[var(--ops-line)] rounded-xl border border-[var(--ops-line)]">
                {filteredTargetCandidates.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs ops-muted">
                    {lang === 'ar' ? 'لا يوجد أعضاء مطابقون' : 'No matching members'}
                  </div>
                ) : (
                  filteredTargetCandidates.map((cand) => {
                    const checked = targetPickerDraft.includes(cand.uid);
                    const label =
                      cand.customName || cand.nickname || cand.displayName || 'User';
                    return (
                      <label
                        key={cand.uid}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-sky-500/10'
                            : 'hover:bg-[var(--ops-surface-variant)]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleDraftTarget(cand.uid)}
                            className="w-4 h-4 accent-sky-600 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--ops-ink)] truncate">
                              {label}
                            </div>
                            <div className="text-[11px] ops-muted font-mono truncate">
                              {cand.email}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--ops-surface-variant)] ops-muted shrink-0">
                          {cand.role}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/30">
              <button
                type="button"
                disabled={savingTargets}
                onClick={() => handleSaveSmartMonitorTargets(null)}
                className="rounded-lg border border-[var(--ops-line)] px-3 py-1.5 text-xs font-medium hover:border-[var(--ops-primary)] disabled:opacity-50 cursor-pointer"
              >
                {lang === 'ar' ? 'نفسه فقط (مسح)' : 'Self Only (Clear)'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingTargets}
                  onClick={() => setTargetPickerMode(null)}
                  className="rounded-lg border border-[var(--ops-line)] px-3 py-1.5 text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  disabled={savingTargets}
                  onClick={() => handleSaveSmartMonitorTargets()}
                  className="inline-flex items-center gap-1.5 rounded-lg ops-primary-btn px-4 py-1.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {savingTargets
                      ? lang === 'ar'
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : lang === 'ar'
                        ? 'حفظ وتطبيق'
                        : 'Save & Apply'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
