import React, {useDeferredValue, useMemo, useRef, useState} from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  ArrowDownLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Package,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {db} from '../lib/firebase';
import {getTranslator, type Lang} from '../lib/i18n';
import {
  formatTimeAgo,
  logActivity,
  normalizeDriverKey,
  parseTrackingIds,
  toMillis,
} from '../lib/utils';
import {
  buildUnregisteredFollowUpShipments,
  type UnregisteredFollowUpItem,
} from '../lib/smartMonitor';
import type {OperationalException} from '../lib/opsIntelligence';
import type {ItemType, LiveDashboardDoc, PortalRelayRequest, Shipment} from '../types/ops';
import {ExceptionStrip} from './ExceptionStrip';
import {ItemDescriptionModal} from './ItemDescriptionModal';

interface FollowUpViewProps {
  shipments: Shipment[];
  relayRequests: PortalRelayRequest[];
  fddsDoc: LiveDashboardDoc | null;
  fdpsDoc: LiveDashboardDoc | null;
  loading: boolean;
  lang: Lang;
  isAdmin: boolean;
  actorUid: string;
  actorName: string;
  actorEmail?: string;
  actorEmailVerified?: boolean;
  memberStatus?: string;
  memberRole?: string;
  driverFilter: string;
  onChangeDriverFilter: (driver: string) => void;
  exceptions?: OperationalException[];
  canLocateOnMap?: boolean;
  onLocateDriver?: (driverName: string) => void;
  onOpenAlerts?: () => void;
}

const QUICK_STATUS_OPTIONS = [
  {value: 'غير متاح', labelEn: 'Unavailable', labelAr: 'غير متاح'},
  {value: 'كنسل', labelEn: 'Cancelled', labelAr: 'كنسل'},
  {value: 'تسليم', labelEn: 'Delivered', labelAr: 'تسليم'},
] as const;

function getBoardStats(docData: LiveDashboardDoc | null, fallbackTarget = 92.7) {
  if (!docData) {
    return {hasData: false, rate: 0, target: fallbackTarget, done: 0, active: 0, failed: 0, total: 0};
  }
  const rawRate = docData.overallPct ?? docData.pct ?? docData.overallRate ?? 0;
  const target = docData.targetRatePct ?? docData.targetRate ?? fallbackTarget;
  const done =
    typeof docData.totalDelivered === 'number'
      ? docData.totalDelivered
      : typeof docData.numerator === 'number'
        ? docData.numerator
        : 0;
  const active =
    docData.totalInStreet ?? docData.inStreet ?? docData.totalPending ?? 0;
  const failed =
    docData.totalFailedOrRejected ?? docData.pickupFailed ?? docData.totalFailed ?? 0;
  const total =
    docData.totalAll ?? docData.totalShipments ?? docData.denominator ?? done + active + failed;
  const hasData = Boolean(docData.hasData) || total > 0 || rawRate > 0;
  return {
    hasData,
    rate: Number(rawRate) || 0,
    target: Number(target) || fallbackTarget,
    done: Number(done) || 0,
    active: Number(active) || 0,
    failed: Number(failed) || 0,
    total: Number(total) || 0,
  };
}

export const FollowUpView: React.FC<FollowUpViewProps> = ({
  shipments,
  relayRequests,
  fddsDoc,
  fdpsDoc,
  loading,
  lang,
  isAdmin,
  actorUid,
  actorName,
  actorEmail = '',
  actorEmailVerified = false,
  memberStatus = '',
  memberRole = '',
  driverFilter,
  onChangeDriverFilter,
  exceptions = [],
  canLocateOnMap = false,
  onLocateDriver,
  onOpenAlerts,
}) => {
  const t = getTranslator(lang);
  const isAr = lang === 'ar';

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [typeFilter, setTypeFilter] = useState<'ALL' | ItemType>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [unregCategoryFilter, setUnregCategoryFilter] = useState<'ALL' | 'NOT_ASSIGNED' | 'CANCELLED' | 'UNAVAILABLE' | 'OTHER'>('ALL');
  const [showHiddenAdmin, setShowHiddenAdmin] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(80);
  const [unregVisibleLimit, setUnregVisibleLimit] = useState(60);
  const [addingTrackingId, setAddingTrackingId] = useState<string | null>(null);
  const [editingUnregTid, setEditingUnregTid] = useState<string | null>(null);
  const [unregDraft, setUnregDraft] = useState<Partial<UnregisteredFollowUpItem>>({});
  const liveSheetSectionRef = useRef<HTMLDivElement>(null);

  // Primary Top Quick-Registration Bar State
  const [quickTracking, setQuickTracking] = useState('');
  const [quickType, setQuickType] = useState<ItemType>('SHIPMENT');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickStatus, setQuickStatus] = useState('غير متاح');
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [quickCustomerName, setQuickCustomerName] = useState('');
  const [quickDriverName, setQuickDriverName] = useState('');
  const [quickRouteCode, setQuickRouteCode] = useState('');
  const [quickAmount, setQuickAmount] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [savingQuick, setSavingQuick] = useState(false);
  const [quickSavedCount, setQuickSavedCount] = useState<number | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [writeErrorDetail, setWriteErrorDetail] = useState<string | null>(null);
  const [copiedErrorDiag, setCopiedErrorDiag] = useState(false);
  const quickTrackingInputRef = useRef<HTMLInputElement>(null);

  const buildShipmentCreatePayload = (fields: {
    trackingId: string;
    mobilePhone: string;
    itemType: ItemType;
    routeCode: string;
    customerName: string;
    customerAddress: string;
    status: string;
    statusReason: string;
    driverName: string;
    receivableAmount: number | string;
    itemDescription: string;
    note: string;
    synced?: boolean;
  }) => {
    const sampleDoc = shipments[0];
    const expectsNumberAmount = sampleDoc ? typeof sampleDoc.receivableAmount === 'number' : false;
    const rawAmount = fields.receivableAmount;
    const normalizedAmount = expectsNumberAmount
      ? typeof rawAmount === 'number'
        ? rawAmount
        : Number(String(rawAmount ?? '').trim()) || 0
      : String(rawAmount ?? '').trim();

    return {
      trackingId: fields.trackingId,
      mobilePhone: fields.mobilePhone,
      itemType: fields.itemType,
      routeCode: fields.routeCode,
      customerName: fields.customerName,
      customerAddress: fields.customerAddress,
      status: fields.status,
      statusReason: fields.statusReason,
      driverName: fields.driverName,
      receivableAmount: normalizedAmount,
      lookupFailed: false,
      failReason: '',
      createdByUid: actorUid,
      createdByName: actorName,
      updatedByName: actorName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      statusChangedAt: serverTimestamp(),
      refreshRequestedAt: serverTimestamp(),
      portalSyncedAt: serverTimestamp(),
    };
  };

  const describeValueType = (val: unknown): string => {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (Array.isArray(val)) return 'array';
    if (typeof val === 'object') {
      if ('seconds' in val && 'nanoseconds' in val) return 'timestamp';
      if ('_methodName' in val) return 'serverTimestamp';
      return 'object';
    }
    return typeof val;
  };

  const captureWriteError = (err: unknown, context: string, sentPayload?: Record<string, unknown>) => {
    const e = err as {code?: string; message?: string};
    const msg = e?.message || 'Operation failed';
    setWriteError(`${context}: ${msg}`);
    if (e?.code === 'permission-denied' || /missing or insufficient permissions/i.test(msg)) {
      const sampleDoc = shipments[0] as unknown as Record<string, unknown> | undefined;
      const existingKeys = sampleDoc
        ? Object.keys(sampleDoc).filter((k) => k !== 'id').sort()
        : [];
      const sentKeys = sentPayload ? Object.keys(sentPayload).sort() : [];
      const missingInSent = existingKeys.filter((k) => !sentKeys.includes(k));
      const extraInSent = sentKeys.filter((k) => existingKeys.length > 0 && !existingKeys.includes(k));
      const typeDiffs: string[] = [];
      if (sampleDoc && sentPayload) {
        for (const k of existingKeys) {
          if (!(k in sentPayload)) continue;
          const et = describeValueType(sampleDoc[k]);
          const st = describeValueType(sentPayload[k]);
          const compatTimestamp = (et === 'timestamp' || et === 'null') && st === 'serverTimestamp';
          if (et !== st && !compatTimestamp) {
            typeDiffs.push(`${k}:${st}!=${et}`);
          }
        }
      }
      const lines = [
        `code=${e?.code || 'permission-denied'}`,
        `uid=${actorUid}`,
        `email=${actorEmail || 'none'}`,
        `verified=${String(actorEmailVerified)}`,
        `isAdmin=${String(isAdmin)}`,
        `role=${memberRole || 'none'}`,
        `status=${memberStatus || 'none'}`,
        `existingCount=${shipments.length}`,
      ];
      if (missingInSent.length > 0) lines.push(`missingKeys=[${missingInSent.join(',')}]`);
      if (extraInSent.length > 0) lines.push(`extraKeys=[${extraInSent.join(',')}]`);
      if (typeDiffs.length > 0) lines.push(`typeDiffs=[${typeDiffs.join(',')}]`);
      if (sampleDoc) {
        lines.push(`sampleItemType=${String(sampleDoc.itemType ?? '')}`);
        lines.push(`sampleStatus=${String(sampleDoc.status ?? '')}`);
      }
      if (sentPayload) {
        lines.push(`sentItemType=${String(sentPayload.itemType ?? '')}`);
        lines.push(`sentStatus=${String(sentPayload.status ?? '')}`);
      }
      if (existingKeys.length === 0 && sentKeys.length > 0) {
        lines.push(`sentKeys=[${sentKeys.join(',')}]`);
      }
      setWriteErrorDetail(lines.join(' | '));
    } else {
      setWriteErrorDetail(null);
    }
  };

  const clearWriteError = () => {
    setWriteError(null);
    setWriteErrorDetail(null);
  };

  // Add Multi Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTrackingRaw, setNewTrackingRaw] = useState('');
  const [newItemType, setNewItemType] = useState<ItemType>('SHIPMENT');
  const [newStatus, setNewStatus] = useState('غير متاح');
  const [newPhone, setNewPhone] = useState('');
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newRouteCode, setNewRouteCode] = useState('');
  const [newDriverName, setNewDriverName] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newNote, setNewNote] = useState('');
  const [savingAdd, setSavingAdd] = useState(false);

  // Inline Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Shipment>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  // Confirm Permanent Delete State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Item Description Photo Popup
  const [modalItem, setModalItem] = useState<{description: string; trackingId: string} | null>(null);

  // Drag & Drop Excel Import
  const [dragActive, setDragActive] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const fddsStats = useMemo(() => getBoardStats(fddsDoc, 92.7), [fddsDoc]);
  const fdpsStats = useMemo(() => getBoardStats(fdpsDoc, 92.7), [fdpsDoc]);

  const indexedShipments = useMemo(
    () =>
      shipments.map((s) => ({
        s,
        updatedMs: toMillis(s.updatedAt || s.createdAt),
        driverNorm: normalizeDriverKey(s.driverName),
        statusLower: (s.status || '').toLowerCase(),
        hay: `${s.trackingId || ''} ${s.customerName || ''} ${s.mobilePhone || ''} ${s.routeCode || ''} ${s.driverName || ''} ${s.status || ''} ${s.statusReason || ''} ${s.itemDescription || ''} ${s.itemType || ''} ${s.note || ''}`.toLowerCase(),
      })),
    [shipments],
  );

  const visibleShipments = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const driverNorm = normalizeDriverKey(driverFilter);

    return indexedShipments
      .filter(({s, driverNorm: sDriverNorm, statusLower, hay}) => {
        if (isAdmin && !showHiddenAdmin && s.hiddenForAdmin) return false;
        if (driverNorm && sDriverNorm !== driverNorm) return false;
        if (typeFilter !== 'ALL' && (s.itemType || 'SHIPMENT') !== typeFilter) return false;
        if (statusFilter !== 'ALL' && statusLower !== statusFilter.toLowerCase()) {
          return false;
        }
        if (q && !hay.includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updatedMs - a.updatedMs)
      .map((entry) => entry.s);
  }, [indexedShipments, isAdmin, showHiddenAdmin, driverFilter, typeFilter, statusFilter, deferredSearch]);

  const sheetSummary = useMemo(() => {
    let shipmentCount = 0;
    let returnCount = 0;
    let deliveredCount = 0;
    for (const s of visibleShipments) {
      if (s.itemType === 'RETURN') returnCount++;
      else shipmentCount++;
      if (/deliv|تم التسليم/i.test(s.status || '')) deliveredCount++;
    }
    return {shipmentCount, returnCount, deliveredCount};
  }, [visibleShipments]);

  const unregisteredItems = useMemo(() => {
    const raw = buildUnregisteredFollowUpShipments(shipments, relayRequests, fddsDoc, fdpsDoc);
    const q = deferredSearch.trim().toLowerCase();
    const driverNorm = normalizeDriverKey(driverFilter);
    return raw.filter((it) => {
      if (driverNorm && normalizeDriverKey(it.driverName) !== driverNorm) return false;
      if (typeFilter !== 'ALL' && it.itemType !== typeFilter) return false;
      if (q) {
        const hay =
          `${it.trackingId} ${it.customerName} ${it.mobilePhone} ${it.routeCode} ${it.driverName} ${it.status} ${it.statusReason} ${it.itemDescription} ${it.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [shipments, relayRequests, fddsDoc, fdpsDoc, deferredSearch, driverFilter, typeFilter]);

  const unregCounts = useMemo(() => {
    let notAssigned = 0;
    let cancelled = 0;
    let unavailable = 0;
    let other = 0;
    for (const it of unregisteredItems) {
      if (it.category === 'NOT_ASSIGNED') notAssigned++;
      else if (it.category === 'CANCELLED') cancelled++;
      else if (it.category === 'UNAVAILABLE') unavailable++;
      else other++;
    }
    return {notAssigned, cancelled, unavailable, other};
  }, [unregisteredItems]);

  const filteredUnregisteredItems = useMemo(() => {
    if (unregCategoryFilter === 'ALL') return unregisteredItems;
    return unregisteredItems.filter((it) => it.category === unregCategoryFilter);
  }, [unregisteredItems, unregCategoryFilter]);

  const uniqueStatuses = useMemo(() => {
    const set = new Set<string>();
    shipments.forEach((s) => {
      if (s.status) set.add(s.status);
    });
    return Array.from(set).sort();
  }, [shipments]);

  const quickParsedIds = useMemo(() => parseTrackingIds(quickTracking), [quickTracking]);

  const handleQuickRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = parseTrackingIds(quickTracking);
    if (ids.length === 0) return;

    const resolvedStatus = quickStatus.trim() || 'غير متاح';
    setSavingQuick(true);
    clearWriteError();
    let samplePayload: Record<string, unknown> | undefined;
    try {
      const amountVal = quickAmount.trim() ? Number(quickAmount) || quickAmount.trim() : '';
      if (ids.length === 1) {
        const payload = buildShipmentCreatePayload({
          trackingId: ids[0],
          mobilePhone: quickPhone.trim(),
          itemType: quickType,
          routeCode: quickRouteCode.trim().toUpperCase(),
          customerName: quickCustomerName.trim(),
          customerAddress: '',
          status: resolvedStatus,
          statusReason: '',
          driverName: quickDriverName.trim(),
          receivableAmount: amountVal,
          itemDescription: '',
          note: quickNote.trim(),
        });
        samplePayload = payload;
        await addDoc(collection(db, 'shipments'), payload);
      } else {
        const batch = writeBatch(db);
        for (const tid of ids) {
          const ref = doc(collection(db, 'shipments'));
          const payload = buildShipmentCreatePayload({
            trackingId: tid,
            mobilePhone: quickPhone.trim(),
            itemType: quickType,
            routeCode: quickRouteCode.trim().toUpperCase(),
            customerName: quickCustomerName.trim(),
            customerAddress: '',
            status: resolvedStatus,
            statusReason: '',
            driverName: quickDriverName.trim(),
            receivableAmount: amountVal,
            itemDescription: '',
            note: quickNote.trim(),
          });
          if (!samplePayload) samplePayload = payload;
          batch.set(ref, payload);
        }
        await batch.commit();
      }
      await logActivity(
        actorUid,
        actorName,
        ids.length > 1 ? 'BULK_ADD' : 'ADD',
        ids[0] || 'shipments',
        `Quick ${quickType} [${resolvedStatus}]${quickPhone.trim() ? ` · ${quickPhone.trim()}` : ''}`,
        actorEmail,
      );
      setQuickTracking('');
      setQuickPhone('');
      setQuickCustomerName('');
      setQuickAmount('');
      setQuickNote('');
      setQuickSavedCount(ids.length);
      window.setTimeout(() => setQuickSavedCount(null), 2200);
      quickTrackingInputRef.current?.focus();
    } catch (err) {
      captureWriteError(
        err,
        isAr ? 'تعذر تسجيل الشحنة' : 'Failed to register shipment',
        samplePayload,
      );
    } finally {
      setSavingQuick(false);
    }
  };

  const startEditUnregistered = (item: UnregisteredFollowUpItem) => {
    setEditingUnregTid(item.trackingId);
    const defaultStatus =
      item.category === 'CANCELLED'
        ? 'كنسل'
        : /deliv|تسليم/i.test(item.status || '')
          ? 'تسليم'
          : 'غير متاح';
    setUnregDraft({
      trackingId: item.trackingId,
      itemType: item.itemType || 'SHIPMENT',
      routeCode: item.routeCode || '',
      driverName: item.driverName || '',
      customerName: item.customerName || '',
      mobilePhone: item.mobilePhone || '',
      customerAddress: item.customerAddress || '',
      status: defaultStatus,
      statusReason: item.statusReason || '',
      receivableAmount: item.receivableAmount ?? '',
    });
  };

  const handleQuickAddUnregistered = async (
    item: UnregisteredFollowUpItem,
    overrides?: Partial<UnregisteredFollowUpItem>,
  ) => {
    const merged = {...item, ...(overrides || {})};
    const tid = (merged.trackingId || '').trim();
    if (!tid) return;
    setAddingTrackingId(tid);
    clearWriteError();
    const payload = buildShipmentCreatePayload({
      trackingId: tid,
      mobilePhone: (merged.mobilePhone || '').trim(),
      itemType: merged.itemType || 'SHIPMENT',
      routeCode: (merged.routeCode || '').trim().toUpperCase(),
      customerName: (merged.customerName || '').trim(),
      customerAddress: (merged.customerAddress || '').trim(),
      status: (merged.status || (merged.category === 'CANCELLED' ? 'كنسل' : 'غير متاح')).trim(),
      statusReason: (merged.statusReason || '').trim(),
      driverName: (merged.driverName || '').trim(),
      receivableAmount: merged.receivableAmount ?? '',
      itemDescription: (merged.itemDescription || '').trim(),
      note: `From ${merged.source} (${merged.category})`,
      synced: true,
    });
    try {
      await addDoc(collection(db, 'shipments'), payload);
      await logActivity(actorUid, actorName, 'ADD', tid, `${merged.source}: ${payload.status}`, actorEmail);
      if (editingUnregTid === item.trackingId) {
        setEditingUnregTid(null);
        setUnregDraft({});
      }
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر إضافة الشحنة' : 'Failed to add shipment', payload);
    } finally {
      setAddingTrackingId(null);
    }
  };

  const handleAddShipments = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = parseTrackingIds(newTrackingRaw);
    if (ids.length === 0) return;

    setSavingAdd(true);
    clearWriteError();
    let samplePayload: Record<string, unknown> | undefined;
    try {
      const amountVal = newAmount.trim() ? Number(newAmount) || newAmount.trim() : '';
      const batch = writeBatch(db);
      for (const tid of ids) {
        const ref = doc(collection(db, 'shipments'));
        const payload = buildShipmentCreatePayload({
          trackingId: tid,
          mobilePhone: newPhone.trim(),
          itemType: newItemType,
          routeCode: newRouteCode.trim().toUpperCase(),
          customerName: newCustomerName.trim(),
          customerAddress: newAddress.trim(),
          status: newStatus.trim() || 'غير متاح',
          statusReason: '',
          driverName: newDriverName.trim(),
          receivableAmount: amountVal,
          itemDescription: '',
          note: newNote.trim(),
        });
        if (!samplePayload) samplePayload = payload;
        batch.set(ref, payload);
      }
      await batch.commit();
      await logActivity(
        actorUid,
        actorName,
        ids.length > 1 ? 'BULK_ADD' : 'ADD',
        ids[0] || 'shipments',
        `Added ${ids.length} ${newItemType}(s): ${ids.slice(0, 3).join(', ')}`,
        actorEmail,
      );
      setNewTrackingRaw('');
      setNewStatus('غير متاح');
      setNewPhone('');
      setNewCustomerName('');
      setNewAddress('');
      setNewRouteCode('');
      setNewDriverName('');
      setNewAmount('');
      setNewNote('');
      setShowAddModal(false);
    } catch (err) {
      captureWriteError(
        err,
        isAr ? 'تعذر حفظ الشحنات' : 'Failed to save shipments',
        samplePayload,
      );
    } finally {
      setSavingAdd(false);
    }
  };

  const handleQuickStatusUpdate = async (s: Shipment, nextStatus: string) => {
    if (!nextStatus || nextStatus === s.status) return;
    clearWriteError();
    try {
      await updateDoc(doc(db, 'shipments', s.id), {
        status: nextStatus,
        statusChangedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        updatedByName: actorName,
      });
      await logActivity(actorUid, actorName, 'EDIT', s.trackingId, `Status -> ${nextStatus}`, actorEmail);
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر تحديث الحالة' : 'Failed to update status');
    }
  };

  const startEdit = (s: Shipment) => {
    setEditingId(s.id);
    setEditDraft({
      trackingId: s.trackingId,
      itemType: s.itemType || 'SHIPMENT',
      routeCode: s.routeCode || '',
      driverName: s.driverName || '',
      customerName: s.customerName || '',
      mobilePhone: s.mobilePhone || '',
      customerAddress: s.customerAddress || '',
      status: s.status || '',
      statusReason: s.statusReason || '',
      receivableAmount: s.receivableAmount ?? '',
      itemDescription: s.itemDescription || '',
      note: s.note || '',
    });
  };

  const handleSaveEdit = async (original: Shipment) => {
    setSavingEdit(true);
    clearWriteError();
    try {
      const statusChanged = (editDraft.status || '') !== (original.status || '');
      const expectsNumberAmount = typeof original.receivableAmount === 'number';
      const rawAmount = editDraft.receivableAmount ?? '';
      const normalizedAmount = expectsNumberAmount
        ? typeof rawAmount === 'number'
          ? rawAmount
          : Number(String(rawAmount).trim()) || 0
        : String(rawAmount).trim();
      const updates: Record<string, unknown> = {
        trackingId: (editDraft.trackingId || original.trackingId).trim(),
        itemType: editDraft.itemType || original.itemType || 'SHIPMENT',
        routeCode: (editDraft.routeCode || '').trim().toUpperCase(),
        driverName: (editDraft.driverName || '').trim(),
        customerName: (editDraft.customerName || '').trim(),
        mobilePhone: (editDraft.mobilePhone || '').trim(),
        customerAddress: (editDraft.customerAddress || '').trim(),
        status: (editDraft.status || '').trim(),
        statusReason: (editDraft.statusReason || '').trim(),
        receivableAmount: normalizedAmount,
        updatedByName: actorName,
        updatedAt: serverTimestamp(),
        refreshRequestedAt: serverTimestamp(),
      };
      if ('itemDescription' in original) {
        updates.itemDescription = (editDraft.itemDescription || '').trim();
      }
      if ('note' in original) {
        updates.note = (editDraft.note || '').trim();
      }
      if (statusChanged) {
        updates.statusChangedAt = serverTimestamp();
      }
      await updateDoc(doc(db, 'shipments', original.id), updates);
      await logActivity(actorUid, actorName, 'EDIT', original.trackingId, String(updates.status || ''), actorEmail);
      setEditingId(null);
      setEditDraft({});
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر حفظ التعديل' : 'Failed to save edit', {
        ...original,
        ...(editDraft.note !== undefined && 'note' in original ? {note: editDraft.note} : {}),
      } as unknown as Record<string, unknown>);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleTriggerRefresh = async (s: Shipment) => {
    clearWriteError();
    try {
      await updateDoc(doc(db, 'shipments', s.id), {
        refreshRequestedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر تحديث الشحنة' : 'Failed to refresh shipment');
    }
  };

  const handleRefreshFiltered = async () => {
    const targets = visibleShipments.slice(0, 50);
    if (targets.length === 0) return;
    clearWriteError();
    try {
      const batch = writeBatch(db);
      targets.forEach((s) => {
        batch.update(doc(db, 'shipments', s.id), {
          refreshRequestedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر تحديث القائمة' : 'Failed to refresh filtered rows');
    }
  };

  const handleSoftHideOrDelete = async (s: Shipment) => {
    if (isAdmin && !s.hiddenForAdmin) {
      clearWriteError();
      try {
        await updateDoc(doc(db, 'shipments', s.id), {
          hiddenForAdmin: true,
          updatedAt: serverTimestamp(),
          updatedByName: actorName,
        });
        await logActivity(actorUid, actorName, 'DELETE', s.trackingId, 'Hidden for admin', actorEmail);
      } catch (err) {
        captureWriteError(err, isAr ? 'تعذر إخفاء الشحنة' : 'Failed to hide shipment');
      }
    } else {
      setConfirmDeleteId(s.id);
    }
  };

  const handleRestoreAdmin = async (s: Shipment) => {
    clearWriteError();
    try {
      await updateDoc(doc(db, 'shipments', s.id), {
        hiddenForAdmin: false,
        updatedAt: serverTimestamp(),
        updatedByName: actorName,
      });
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر استعادة الشحنة' : 'Failed to restore shipment');
    }
  };

  const handleConfirmDelete = async (s: Shipment) => {
    clearWriteError();
    try {
      await deleteDoc(doc(db, 'shipments', s.id));
      await logActivity(actorUid, actorName, 'DELETE', s.trackingId, 'Permanent delete', actorEmail);
      setConfirmDeleteId(null);
    } catch (err) {
      captureWriteError(err, isAr ? 'تعذر حذف الشحنة' : 'Failed to delete shipment');
    }
  };

  const handleCopyPhone = (id: string, phone: string) => {
    if (!phone) return;
    navigator.clipboard.writeText(phone).catch(() => {});
    setCopiedPhoneId(id);
    window.setTimeout(() => setCopiedPhoneId((cur) => (cur === id ? null : cur)), 1500);
  };

  const handleImportFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, {type: 'array'});
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {defval: ''});
    if (rows.length === 0) return;

    const batch = writeBatch(db);
    let count = 0;
    let samplePayload: Record<string, unknown> | undefined;

    for (const row of rows) {
      const lowerMap: Record<string, unknown> = {};
      Object.keys(row).forEach((k) => {
        lowerMap[k.trim().toLowerCase()] = row[k];
      });
      const tid = String(
        lowerMap['trackingid'] ||
          lowerMap['tracking id'] ||
          lowerMap['tracking'] ||
          lowerMap['awb'] ||
          lowerMap['رقم التتبع'] ||
          Object.values(row)[0] ||
          '',
      ).trim();
      if (!tid || tid.length < 4) continue;

      const ref = doc(collection(db, 'shipments'));
      const payload = buildShipmentCreatePayload({
        trackingId: tid,
        mobilePhone: String(lowerMap['mobilephone'] || lowerMap['phone'] || lowerMap['mobile'] || lowerMap['الموبايل'] || '').trim(),
        itemType: String(lowerMap['itemtype'] || lowerMap['type'] || 'SHIPMENT').toUpperCase().includes('RET')
          ? 'RETURN'
          : 'SHIPMENT',
        routeCode: String(lowerMap['routecode'] || lowerMap['route'] || lowerMap['الروت'] || '').trim().toUpperCase(),
        customerName: String(lowerMap['customername'] || lowerMap['customer'] || lowerMap['العميل'] || '').trim(),
        customerAddress: String(lowerMap['customeraddress'] || lowerMap['address'] || lowerMap['العنوان'] || '').trim(),
        status: String(lowerMap['status'] || 'غير متاح').trim(),
        statusReason: String(lowerMap['statusreason'] || lowerMap['reason'] || '').trim(),
        driverName: String(lowerMap['drivername'] || lowerMap['driver'] || lowerMap['المندوب'] || '').trim(),
        receivableAmount: (lowerMap['receivableamount'] || lowerMap['amount'] || lowerMap['cod'] || '') as number | string,
        itemDescription: String(lowerMap['itemdescription'] || lowerMap['description'] || '').trim(),
        note: String(lowerMap['note'] || lowerMap['notes'] || lowerMap['ملاحظات'] || '').trim(),
      });
      if (!samplePayload) samplePayload = payload;
      batch.set(ref, payload);
      count++;
      if (count >= 400) break;
    }

    if (count > 0) {
      clearWriteError();
      try {
        await batch.commit();
        await logActivity(actorUid, actorName, 'BULK_ADD', 'shipments', `Imported ${count} rows`, actorEmail);
      } catch (err) {
        captureWriteError(
          err,
          isAr ? 'تعذر استيراد الملف' : 'Failed to import Excel/CSV',
          samplePayload,
        );
      }
    }
  };

  const handleExportExcel = () => {
    const rows = visibleShipments.map((s) => ({
      TrackingID: s.trackingId,
      Type: s.itemType || 'SHIPMENT',
      Route: s.routeCode,
      Driver: s.driverName,
      Customer: s.customerName,
      Phone: s.mobilePhone,
      Address: s.customerAddress,
      Status: s.status,
      Reason: s.statusReason,
      Amount: s.receivableAmount,
      Description: s.itemDescription,
      Note: s.note,
      UpdatedBy: s.updatedByName,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'FollowUp');
    if (unregisteredItems.length > 0) {
      const liveRows = unregisteredItems.map((it) => ({
        TrackingID: it.trackingId,
        Source: it.source,
        Category: it.category,
        Type: it.itemType,
        Route: it.routeCode || '',
        Driver: it.driverName || '',
        Customer: it.customerName || '',
        Phone: it.mobilePhone || '',
        Address: it.customerAddress || '',
        Status: it.status || '',
        Reason: it.statusReason || '',
        Amount: it.receivableAmount ?? '',
        Description: it.itemDescription || '',
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(liveRows), 'NotAssigned');
    }
    XLSX.writeFile(wb, `FollowUp_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleCopyReport = () => {
    const lines = visibleShipments.map(
      (s) =>
        `${s.trackingId} | ${s.routeCode || '-'} | ${s.driverName || '-'} | ${s.customerName || '-'} (${s.mobilePhone || '-'}) | ${s.status || '-'}${s.receivableAmount ? ` | COD: ${s.receivableAmount}` : ''}`,
    );
    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 1800);
  };

  const getStatusLabel = (code: string) => {
    const match = QUICK_STATUS_OPTIONS.find((opt) => opt.value === code);
    if (match) return isAr ? match.labelAr : match.labelEn;
    return code;
  };

  return (
    <div
      className="space-y-5"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const f = e.dataTransfer.files?.[0];
        if (f && /\.(xlsx|xls|csv)$/i.test(f.name)) {
          handleImportFile(f);
        }
      }}
    >
      {exceptions.length > 0 && (
        <ExceptionStrip
          lang={lang}
          exceptions={exceptions}
          canLocateOnMap={canLocateOnMap}
          onLocateDriver={onLocateDriver}
          onOpenAlerts={onOpenAlerts}
        />
      )}

      {/* 3-ZONE HEADER: FDDS (Physical Left) | Follow-Up Title (Center) | FDPS (Physical Right) */}
      <div
        dir="ltr"
        className="ops-panel overflow-hidden grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-[var(--ops-line)]"
      >
        {/* LEFT ZONE: FDDS Live Telemetry */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="md:col-span-3 p-4 sm:px-5 flex flex-col justify-center bg-[var(--ops-surface-variant)]/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold tracking-widest uppercase ops-muted">
              FDDS
            </span>
            <span
              className={`font-mono tabular-nums text-2xl font-bold tracking-tight ${
                !fddsStats.hasData
                  ? 'ops-muted'
                  : fddsStats.rate >= fddsStats.target
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {fddsStats.hasData ? `${fddsStats.rate.toFixed(2)}%` : '—'}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--ops-track)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                fddsStats.rate >= fddsStats.target ? 'bg-emerald-500' : 'bg-rose-500'
              }`}
              style={{width: `${Math.min(100, Math.max(0, fddsStats.rate))}%`}}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums ops-muted">
            <span>
              {isAr ? 'تم' : 'Del'}: <strong className="text-[var(--ops-ink)]">{fddsStats.done}</strong>
            </span>
            <span>
              {isAr ? 'بالشارع' : 'Street'}: <strong className="text-[var(--ops-ink)]">{fddsStats.active}</strong>
            </span>
            <span>
              {isAr ? 'الكل' : 'All'}: <strong className="text-[var(--ops-ink)]">{fddsStats.total}</strong>
            </span>
          </div>
        </div>

        {/* CENTER ZONE: Sheet Name Centered + Inline Actions */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="md:col-span-6 p-4 sm:px-6 flex flex-col items-center justify-center text-center gap-2.5"
        >
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ops-ink)] tracking-tight">
              {t('followUpTitle')}
            </h1>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2 text-xs ops-muted font-mono tabular-nums">
              <span>
                {visibleShipments.length} / {shipments.length} {isAr ? 'سجل' : 'rows'}
              </span>
              <span>·</span>
              <span>
                {isAr ? 'شحنات' : 'Ship'}: <strong className="text-[var(--ops-ink)]">{sheetSummary.shipmentCount}</strong>
              </span>
              <span>·</span>
              <span className="text-amber-600 dark:text-amber-400">
                {isAr ? 'مرتجعات' : 'Ret'}: <strong>{sheetSummary.returnCount}</strong>
              </span>
              {driverFilter && (
                <>
                  <span>·</span>
                  <span className="font-sans font-semibold ops-accent-text">
                    {t('filteredByDriver')}: {driverFilter}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeDriverFilter('')}
                    className="font-sans text-xs underline ops-muted hover:text-[var(--ops-ink)] cursor-pointer"
                  >
                    {t('clearDriverFilter')}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <input
              ref={importRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportFile(f);
              }}
            />
            <button
              type="button"
              onClick={() => importRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 hover:bg-[var(--ops-surface-variant)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ops-ink)] whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 ops-muted" />
              <span>{t('importSheet')}</span>
            </button>
            <button
              type="button"
              onClick={handleRefreshFiltered}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 hover:bg-[var(--ops-surface-variant)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ops-ink)] whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 ops-muted" />
              <span>{t('refreshAllPending')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 hover:bg-[var(--ops-surface-variant)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ops-ink)] whitespace-nowrap cursor-pointer"
            >
              {copiedReport ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5 ops-muted" />
              )}
              <span>{copiedReport ? t('copied') : t('copyReport')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 hover:bg-[var(--ops-surface-variant)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ops-ink)] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 ops-muted" />
              <span>{t('exportExcel')}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--ops-primary)]/40 bg-[var(--ops-primary-container)] text-[var(--ops-on-container)] px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة مفصلة' : 'Bulk Modal'}</span>
            </button>
          </div>
        </div>

        {/* RIGHT ZONE: FDPS Live Telemetry */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="md:col-span-3 p-4 sm:px-5 flex flex-col justify-center bg-[var(--ops-surface-variant)]/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold tracking-widest uppercase ops-muted">
              FDPS
            </span>
            <span
              className={`font-mono tabular-nums text-2xl font-bold tracking-tight ${
                !fdpsStats.hasData
                  ? 'ops-muted'
                  : fdpsStats.rate >= fdpsStats.target
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {fdpsStats.hasData ? `${fdpsStats.rate.toFixed(2)}%` : '—'}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--ops-track)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                fdpsStats.rate >= fdpsStats.target ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
              style={{width: `${Math.min(100, Math.max(0, fdpsStats.rate))}%`}}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums ops-muted">
            <span>
              {isAr ? 'مغلق' : 'Closed'}: <strong className="text-[var(--ops-ink)]">{fdpsStats.done}</strong>
            </span>
            <span>
              {isAr ? 'بالشارع' : 'Street'}: <strong className="text-[var(--ops-ink)]">{fdpsStats.active}</strong>
            </span>
            <span>
              {isAr ? 'فشل' : 'Fail'}: <strong className="text-[var(--ops-ink)]">{fdpsStats.failed}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* PRIMARY TOP QUICK-ENTRY WORKSPACE: Shipment / Return + Customer Phone + Status */}
      <form
        onSubmit={handleQuickRegisterSubmit}
        className="ops-panel p-4 sm:p-5 border-[var(--ops-primary)]/35 space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 ops-accent-text shrink-0" />
            <h2 className="font-display text-sm font-bold text-[var(--ops-ink)]">
              {isAr ? 'تسجيل فوري — شحنة أو مرتجع' : 'Quick Register — Shipment or Return'}
            </h2>
            {quickSavedCount !== null && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Check className="w-3.5 h-3.5" />
                <span>
                  {isAr ? `تم تسجيل ${quickSavedCount} بنجاح` : `Saved ${quickSavedCount}`}
                </span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowMoreFields((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium ops-muted hover:text-[var(--ops-ink)] cursor-pointer"
          >
            <span>{isAr ? 'حقول إضافية (العميل / المندوب / المبلغ)' : 'Extra fields (Name / Driver / COD)'}</span>
            {showMoreFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {writeError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono break-all font-semibold">{writeError}</span>
              <div className="flex items-center gap-1 shrink-0">
                {writeErrorDetail && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard
                        .writeText(`${writeError}\n${writeErrorDetail}`)
                        .catch(() => {});
                      setCopiedErrorDiag(true);
                      window.setTimeout(() => setCopiedErrorDiag(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                  >
                    {copiedErrorDiag ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedErrorDiag ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearWriteError}
                  className="p-1 rounded hover:bg-red-500/20 cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {writeErrorDetail && (
              <div className="font-mono text-[10px] opacity-85 break-all border-t border-red-500/20 pt-1">
                {writeErrorDetail}
              </div>
            )}
          </div>
        )}

        {/* Main Single-Look Entry Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* 1. Shipment vs Return Type Switch */}
          <div className="lg:col-span-2 space-y-1">
            <span className="block text-[11px] font-semibold ops-muted">
              {isAr ? 'النوع' : 'Item Type'}
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
              <button
                type="button"
                onClick={() => setQuickType('SHIPMENT')}
                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  quickType === 'SHIPMENT'
                    ? 'ops-primary-btn shadow-sm'
                    : 'ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                <Truck className="w-3.5 h-3.5 shrink-0" />
                <span>{t('shipment')}</span>
              </button>
              <button
                type="button"
                onClick={() => setQuickType('RETURN')}
                className={`inline-flex items-center justify-center gap-1 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  quickType === 'RETURN'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                <span>{t('returnItem')}</span>
              </button>
            </div>
          </div>

          {/* 2. Tracking ID(s) */}
          <div className="lg:col-span-3 space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold ops-muted">{t('trackingId')} *</label>
              {quickParsedIds.length > 1 && (
                <span className="font-mono text-[10px] font-bold ops-accent-text">
                  {quickParsedIds.length} IDs
                </span>
              )}
            </div>
            <div className="relative">
              <Package className="w-4 h-4 ops-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={quickTrackingInputRef}
                required
                type="text"
                value={quickTracking}
                onChange={(e) => setQuickTracking(e.target.value)}
                placeholder={isAr ? 'مثال: EG123456789' : 'e.g. EG123456789'}
                className="w-full ops-input ps-9 pe-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          {/* 3. Customer Phone */}
          <div className="lg:col-span-2 space-y-1">
            <label className="block text-[11px] font-semibold ops-muted">
              {isAr ? 'رقم العميل' : 'Customer Phone'}
            </label>
            <div className="relative">
              <Phone className="w-3.5 h-3.5 ops-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="01xxxxxxxxx"
                className="w-full ops-input ps-9 pe-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          {/* 4. Shipment Status (ONLY: غير متاح | كنسل | تسليم) */}
          <div className="lg:col-span-3 space-y-1">
            <span className="block text-[11px] font-semibold ops-muted">
              {isAr ? 'حالة الشحنة' : 'Shipment Status'}
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
              {QUICK_STATUS_OPTIONS.map((opt) => {
                const active = quickStatus === opt.value;
                const activeTone =
                  opt.value === 'تسليم'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : opt.value === 'كنسل'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-amber-600 text-white shadow-sm';
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setQuickStatus(opt.value)}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active ? activeTone : 'ops-muted hover:text-[var(--ops-ink)]'
                    }`}
                  >
                    {isAr ? opt.labelAr : opt.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. Submit Button */}
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={savingQuick || quickParsedIds.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl ops-primary-btn disabled:opacity-50 px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer h-[38px]"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>
                {savingQuick
                  ? t('loading')
                  : isAr
                    ? quickType === 'RETURN'
                      ? 'تسجيل مرتجع'
                      : 'تسجيل شحنة'
                    : quickType === 'RETURN'
                      ? 'Add Return'
                      : 'Add Shipment'}
              </span>
            </button>
          </div>
        </div>
        {quickTracking.trim().length > 0 && quickParsedIds.length === 0 && (
          <p className="text-[11px] text-amber-600 dark:text-amber-400">
            {isAr
              ? 'أدخل رقم تتبع مكوّن من 4 حروف أو أرقام على الأقل لتفعيل التسجيل.'
              : 'Enter a tracking ID of at least 4 characters to enable registration.'}
          </p>
        )}

        {/* Expandable Optional Details Row */}
        {showMoreFields && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[var(--ops-line)]">
            <input
              type="text"
              value={quickCustomerName}
              onChange={(e) => setQuickCustomerName(e.target.value)}
              placeholder={t('customer')}
              className="ops-input px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={quickDriverName}
              onChange={(e) => setQuickDriverName(e.target.value)}
              placeholder={t('driver')}
              className="ops-input px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={quickRouteCode}
              onChange={(e) => setQuickRouteCode(e.target.value)}
              placeholder={`${t('route')} (AS1)`}
              className="ops-input px-3 py-1.5 text-xs font-mono"
            />
            <input
              type="text"
              value={quickAmount}
              onChange={(e) => setQuickAmount(e.target.value)}
              placeholder={t('amount')}
              className="ops-input px-3 py-1.5 text-xs font-mono"
            />
            <input
              type="text"
              value={quickNote}
              onChange={(e) => setQuickNote(e.target.value)}
              placeholder={t('notes')}
              className="ops-input px-3 py-1.5 text-xs col-span-2 sm:col-span-1"
            />
          </div>
        )}
      </form>

      {dragActive && (
        <div className="rounded-2xl border-2 border-dashed border-[var(--ops-primary)] bg-[var(--ops-primary-container)] p-4 text-center text-sm font-medium text-[var(--ops-on-container)]">
          {t('dropRateSheet')}
        </div>
      )}

      {/* Quick Jump Bar between Registered Sheet and Live Not Assigned / Unregistered Sheet Section */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ops-ink)]">
          <span>{t('navFollowUp')}</span>
          <span className="font-mono tabular-nums ops-muted">({visibleShipments.length})</span>
        </div>
        <button
          type="button"
          onClick={() => liveSheetSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'})}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 transition-colors cursor-pointer"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isAr
              ? 'Not Assigned / مش متسجل (لايف من الشيت)'
              : 'Not Assigned / Live from Sheet'}
          </span>
          <span className="font-mono tabular-nums px-1.5 py-0.5 rounded bg-amber-500/20 text-[10px] font-bold">
            {unregisteredItems.length}
          </span>
          <ChevronDown className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>

      {/* Filter Bar + Professional Data Ledger */}
      <div className="ops-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--ops-line)]">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 ops-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('search')}
                className="w-full ops-input ps-9 pe-3 py-1.5 text-sm"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="ops-input px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <option value="ALL">{t('status')}: {t('all')}</option>
              {uniqueStatuses.map((st) => (
                <option key={st} value={st}>
                  {getStatusLabel(st)}
                </option>
              ))}
            </select>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowHiddenAdmin((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  showHiddenAdmin
                    ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                    : 'border-[var(--ops-line)] ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                {showHiddenAdmin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{t('showHiddenAdmin')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]">
            {(['ALL', 'SHIPMENT', 'RETURN'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setTypeFilter(kind)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === kind
                    ? 'bg-[var(--ops-surface)] text-[var(--ops-ink)] shadow-sm font-semibold'
                    : 'ops-muted hover:text-[var(--ops-ink)]'
                }`}
              >
                {kind === 'ALL' ? t('all') : kind === 'SHIPMENT' ? t('shipment') : t('returnItem')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/55 ops-muted font-semibold">
                  <th className="text-start px-3 py-2.5 whitespace-nowrap">{t('trackingId')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('type')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('route')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('driver')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('customer')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('phone')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('status')}</th>
                  <th className="text-end px-2.5 py-2.5 whitespace-nowrap">{t('amount')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('description')}</th>
                  <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('notes')}</th>
                  <th className="text-end px-3 py-2.5 whitespace-nowrap">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ops-line)]">
                {loading ? (
                  Array.from({length: 6}).map((_, i) => (
                    <tr key={i} className="h-11">
                      <td colSpan={11} className="px-4 py-2">
                        <div className="h-5 rounded bg-[var(--ops-surface-variant)] animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : visibleShipments.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="px-4 py-12 text-center text-sm ops-muted">
                      {t('noData')}
                    </td>
                  </tr>
                ) : (
                  visibleShipments.slice(0, visibleLimit).map((s) => {
                    const isEditing = editingId === s.id;
                    const isConfirmingDel = confirmDeleteId === s.id;
                    const isReturn = s.itemType === 'RETURN';

                    return (
                      <tr
                        key={s.id}
                        className={`hover:bg-[var(--ops-surface-variant)]/40 transition-colors ${
                          s.hiddenForAdmin ? 'opacity-60 bg-amber-500/5' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5 font-mono font-medium text-[var(--ops-ink)] whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.trackingId || ''}
                              onChange={(e) => setEditDraft((p) => ({...p, trackingId: e.target.value}))}
                              className="w-32 ops-input px-2 py-1 font-mono text-xs"
                            />
                          ) : (
                            <div>
                              <div className="font-semibold">{s.trackingId}</div>
                              <div className="text-[10px] ops-muted">
                                {s.portalSyncedAt
                                  ? `${t('synced')} · ${formatTimeAgo(s.portalSyncedAt, lang)}`
                                  : s.lookupFailed
                                    ? `${t('lookupFailed')}: ${s.failReason || ''}`
                                    : t('awaitingSync')}
                              </div>
                            </div>
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={editDraft.itemType || 'SHIPMENT'}
                              onChange={(e) =>
                                setEditDraft((p) => ({...p, itemType: e.target.value as ItemType}))
                              }
                              className="ops-input px-1.5 py-1 text-xs"
                            >
                              <option value="SHIPMENT">SHIPMENT</option>
                              <option value="RETURN">RETURN</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isReturn
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'ops-accent-text'
                              }`}
                            >
                              {isReturn ? (
                                <ArrowDownLeft className="w-3 h-3 shrink-0" />
                              ) : (
                                <Truck className="w-3 h-3 shrink-0" />
                              )}
                              <span>{isReturn ? t('returnItem') : t('shipment')}</span>
                            </span>
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.routeCode || ''}
                              onChange={(e) => setEditDraft((p) => ({...p, routeCode: e.target.value}))}
                              className="w-16 ops-input px-2 py-1 font-mono text-xs"
                            />
                          ) : (
                            s.routeCode || '—'
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.driverName || ''}
                              onChange={(e) => setEditDraft((p) => ({...p, driverName: e.target.value}))}
                              className="w-28 ops-input px-2 py-1 text-xs"
                            />
                          ) : (
                            s.driverName || '—'
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 max-w-[160px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <input
                                type="text"
                                value={editDraft.customerName || ''}
                                onChange={(e) =>
                                  setEditDraft((p) => ({...p, customerName: e.target.value}))
                                }
                                placeholder={t('customer')}
                                className="w-32 ops-input px-2 py-1 text-xs"
                              />
                              <input
                                type="text"
                                value={editDraft.customerAddress || ''}
                                onChange={(e) =>
                                  setEditDraft((p) => ({...p, customerAddress: e.target.value}))
                                }
                                placeholder={t('address')}
                                className="w-32 ops-input px-2 py-1 text-xs"
                              />
                            </div>
                          ) : (
                            <div>
                              <div className="font-medium text-[var(--ops-ink)] truncate">
                                {s.customerName || '—'}
                              </div>
                              {s.customerAddress && (
                                <div className="text-[11px] ops-muted truncate" title={s.customerAddress}>
                                  {s.customerAddress}
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.mobilePhone || ''}
                              onChange={(e) => setEditDraft((p) => ({...p, mobilePhone: e.target.value}))}
                              className="w-28 ops-input px-2 py-1 font-mono text-xs"
                            />
                          ) : s.mobilePhone ? (
                            <button
                              type="button"
                              onClick={() => handleCopyPhone(s.id, s.mobilePhone)}
                              className="inline-flex items-center gap-1.5 text-[var(--ops-ink)] hover:text-[var(--ops-primary)] cursor-pointer group"
                              title={t('copy')}
                            >
                              <span>{s.mobilePhone}</span>
                              {copiedPhoneId === s.id ? (
                                <Check className="w-3 h-3 text-emerald-500" />
                              ) : (
                                <Copy className="w-3 h-3 opacity-0 group-hover:opacity-70 transition-opacity" />
                              )}
                            </button>
                          ) : (
                            <span className="ops-muted">—</span>
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 max-w-[190px]">
                          {isEditing ? (
                            <div className="space-y-1">
                              <select
                                value={editDraft.status || 'غير متاح'}
                                onChange={(e) => setEditDraft((p) => ({...p, status: e.target.value}))}
                                className="w-28 ops-input px-2 py-1 text-xs font-semibold"
                              >
                                {editDraft.status &&
                                  !QUICK_STATUS_OPTIONS.some((o) => o.value === editDraft.status) && (
                                    <option value={editDraft.status}>{editDraft.status}</option>
                                  )}
                                {QUICK_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {isAr ? opt.labelAr : opt.labelEn}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editDraft.statusReason || ''}
                                onChange={(e) =>
                                  setEditDraft((p) => ({...p, statusReason: e.target.value}))
                                }
                                placeholder="Reason"
                                className="w-28 ops-input px-2 py-1 text-xs"
                              />
                            </div>
                          ) : (
                            <div>
                              <select
                                value={
                                  QUICK_STATUS_OPTIONS.some((o) => o.value === s.status)
                                    ? s.status
                                    : '__OTHER__'
                                }
                                onChange={(e) => {
                                  if (e.target.value !== '__OTHER__') {
                                    handleQuickStatusUpdate(s, e.target.value);
                                  }
                                }}
                                className={`rounded-lg border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/50 px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                                  /deliv|تسليم/i.test(s.status)
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : /fail|cancel|rto|reject|refus|كنسل/i.test(s.status)
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {!QUICK_STATUS_OPTIONS.some((o) => o.value === s.status) && (
                                  <option value="__OTHER__">{s.status || '—'}</option>
                                )}
                                {QUICK_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {isAr ? opt.labelAr : opt.labelEn}
                                  </option>
                                ))}
                              </select>
                              {s.statusReason && (
                                <div className="mt-0.5 text-[11px] ops-muted truncate" title={s.statusReason}>
                                  {s.statusReason}
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 text-end font-mono tabular-nums whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="text"
                              value={String(editDraft.receivableAmount ?? '')}
                              onChange={(e) =>
                                setEditDraft((p) => ({...p, receivableAmount: e.target.value}))
                              }
                              className="w-20 ops-input px-2 py-1 font-mono text-xs text-end"
                            />
                          ) : s.receivableAmount !== '' && s.receivableAmount !== undefined ? (
                            String(s.receivableAmount)
                          ) : (
                            '—'
                          )}
                        </td>

                        {/* Item Description -> 3-Photo Modal */}
                        <td className="px-2.5 py-2.5">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.itemDescription || ''}
                              onChange={(e) =>
                                setEditDraft((p) => ({...p, itemDescription: e.target.value}))
                              }
                              className="w-36 ops-input px-2 py-1 text-xs"
                            />
                          ) : s.itemDescription ? (
                            <button
                              type="button"
                              onClick={() =>
                                setModalItem({description: s.itemDescription, trackingId: s.trackingId})
                              }
                              className="inline-flex items-center gap-1.5 max-w-[175px] rounded-lg border border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/60 hover:bg-[var(--ops-primary-container)] hover:border-[var(--ops-primary)]/40 px-2.5 py-1 text-[11px] text-[var(--ops-ink)] transition-colors cursor-pointer"
                              title={s.itemDescription}
                            >
                              <Package className="w-3 h-3 ops-accent-text shrink-0" />
                              <span className="truncate">{s.itemDescription}</span>
                            </button>
                          ) : (
                            <span className="ops-muted">—</span>
                          )}
                        </td>

                        <td className="px-2.5 py-2.5 max-w-[150px]">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.note || ''}
                              onChange={(e) => setEditDraft((p) => ({...p, note: e.target.value}))}
                              className="w-32 ops-input px-2 py-1 text-xs"
                            />
                          ) : (
                            <div className="truncate ops-muted" title={s.note}>
                              {s.note || '—'}
                            </div>
                          )}
                        </td>

                        <td className="px-3 py-2.5 text-end whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => handleSaveEdit(s)}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                              >
                                {t('save')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-[var(--ops-line)] px-2 py-1 text-[11px] cursor-pointer"
                              >
                                {t('cancel')}
                              </button>
                            </div>
                          ) : isConfirmingDel ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(s)}
                                className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                              >
                                {t('delete')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-[var(--ops-line)] px-2 py-1 text-[11px] cursor-pointer"
                              >
                                {t('cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleTriggerRefresh(s)}
                                className="p-1.5 rounded-lg hover:bg-[var(--ops-surface-variant)] ops-muted hover:text-[var(--ops-primary)] cursor-pointer"
                                title={t('refresh')}
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(s)}
                                className="p-1.5 rounded-lg hover:bg-[var(--ops-surface-variant)] ops-muted hover:text-[var(--ops-ink)] cursor-pointer"
                                title={t('edit')}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {isAdmin && s.hiddenForAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => handleRestoreAdmin(s)}
                                  className="p-1.5 rounded-lg hover:bg-emerald-500/10 text-emerald-600 cursor-pointer"
                                  title={t('restoreItem')}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleSoftHideOrDelete(s)}
                                  className="p-1.5 rounded-lg hover:bg-red-500/10 ops-muted hover:text-red-600 cursor-pointer"
                                  title={isAdmin ? t('softHideAdmin') : t('delete')}
                                >
                                  {isAdmin ? (
                                    <EyeOff className="w-3.5 h-3.5" />
                                  ) : (
                                    <Trash2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
        </div>

        {visibleShipments.length > visibleLimit && (
          <div className="px-4 py-3 border-t border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleLimit((n) => n + 100)}
              className="rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] px-4 py-1.5 text-xs font-medium hover:bg-[var(--ops-surface-variant)] cursor-pointer"
            >
              {isAr ? 'عرض المزيد (+100)' : 'Show more (+100)'}
            </button>
          </div>
        )}
      </div>

      {/* LIVE FROM SHEET: Not Assigned / Unregistered Shipments Section (always visible below with inline Edit) */}
      <div ref={liveSheetSectionRef} className="ops-panel overflow-hidden scroll-mt-20">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 border-b border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/35">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-[var(--ops-ink)] flex flex-wrap items-center gap-2">
                <span>
                  {isAr
                    ? 'شحنات Not Assigned / غير مسجلة (لايف من الشيت)'
                    : 'Not Assigned & Live Unregistered Sheet Shipments'}
                </span>
                <span className="font-mono tabular-nums text-xs px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                  {filteredUnregisteredItems.length}
                </span>
              </h2>
              <p className="text-[11px] ops-muted mt-0.5">
                {isAr
                  ? 'قادمة مباشرة من FDDS / FDPS / Portal — اضغط تعديل لتغيير البيانات أو الحالة ثم احفظها في شيت الفولو اب.'
                  : 'Pulled live from FDDS / FDPS / Portal — edit any field or status inline and save directly to Follow-Up.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)]">
            {([
              {id: 'ALL', label: isAr ? 'الكل' : 'All', count: unregisteredItems.length},
              {id: 'NOT_ASSIGNED', label: 'Not Assigned', count: unregCounts.notAssigned},
              {id: 'CANCELLED', label: isAr ? 'كنسل' : 'Cancel', count: unregCounts.cancelled},
              {id: 'UNAVAILABLE', label: isAr ? 'غير متاح' : 'Unavailable', count: unregCounts.unavailable},
              ...(unregCounts.other > 0
                ? [{id: 'OTHER' as const, label: isAr ? 'حالات أخرى' : 'Other', count: unregCounts.other}]
                : []),
            ] as const).map((chip) => {
              const active = unregCategoryFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setUnregCategoryFilter(chip.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[var(--ops-primary-container)] text-[var(--ops-on-container)]'
                      : 'ops-muted hover:text-[var(--ops-ink)]'
                  }`}
                >
                  <span>{chip.label}</span>
                  <span className="font-mono tabular-nums text-[10px] opacity-80">{chip.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/55 ops-muted font-semibold">
                <th className="text-start px-3 py-2.5 whitespace-nowrap">{t('trackingId')}</th>
                <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('type')}</th>
                <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('route')}</th>
                <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('driver')}</th>
                <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('customer')}</th>
                <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('phone')}</th>
                <th className="text-start px-2.5 py-2.5 whitespace-nowrap">{t('status')}</th>
                <th className="text-end px-2.5 py-2.5 whitespace-nowrap">{t('amount')}</th>
                <th className="text-end px-3 py-2.5 whitespace-nowrap">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ops-line)]">
              {filteredUnregisteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm ops-muted">
                    {isAr
                      ? 'لا توجد شحنات واخدة حالة في FDDS / FDPS وغير مسجلة حالياً.'
                      : 'No unregistered shipments with a status in FDDS / FDPS right now.'}
                  </td>
                </tr>
              ) : (
                filteredUnregisteredItems.slice(0, unregVisibleLimit).map((it) => {
                  const isEditing = editingUnregTid === it.trackingId;
                  const isSaving = addingTrackingId === it.trackingId;
                  const isNotAssigned = it.category === 'NOT_ASSIGNED';
                  const isCancelled = it.category === 'CANCELLED';

                  return (
                    <tr
                      key={it.trackingId}
                      className={`transition-colors ${
                        isEditing
                          ? 'bg-[var(--ops-primary-container)]/20'
                          : 'hover:bg-[var(--ops-surface-variant)]/40'
                      }`}
                    >
                      <td className="px-3 py-2.5 font-mono font-semibold text-[var(--ops-ink)] whitespace-nowrap">
                        <div>{it.trackingId}</div>
                        <div className="text-[10px] font-mono ops-muted">{it.source}</div>
                      </td>

                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        {isEditing ? (
                          <select
                            value={unregDraft.itemType || 'SHIPMENT'}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, itemType: e.target.value as ItemType}))
                            }
                            className="ops-input px-1.5 py-1 text-xs"
                          >
                            <option value="SHIPMENT">SHIPMENT</option>
                            <option value="RETURN">RETURN</option>
                          </select>
                        ) : (
                          <span
                            className={
                              it.itemType === 'RETURN'
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-[var(--ops-ink)] font-medium'
                            }
                          >
                            {it.itemType === 'RETURN' ? t('returnItem') : t('shipment')}
                          </span>
                        )}
                      </td>

                      <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={unregDraft.routeCode || ''}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, routeCode: e.target.value}))
                            }
                            placeholder="AS1"
                            className="w-16 ops-input px-2 py-1 font-mono text-xs"
                          />
                        ) : (
                          it.routeCode || '—'
                        )}
                      </td>

                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={unregDraft.driverName || ''}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, driverName: e.target.value}))
                            }
                            placeholder={t('driver')}
                            className="w-28 ops-input px-2 py-1 text-xs"
                          />
                        ) : (
                          it.driverName || (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              Not Assigned
                            </span>
                          )
                        )}
                      </td>

                      <td className="px-2.5 py-2.5 max-w-[160px]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={unregDraft.customerName || ''}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, customerName: e.target.value}))
                            }
                            placeholder={t('customer')}
                            className="w-28 ops-input px-2 py-1 text-xs"
                          />
                        ) : (
                          <div className="truncate" title={it.customerAddress}>
                            {it.customerName || '—'}
                          </div>
                        )}
                      </td>

                      <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="tel"
                            value={unregDraft.mobilePhone || ''}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, mobilePhone: e.target.value}))
                            }
                            placeholder="01xxxxxxxxx"
                            className="w-28 ops-input px-2 py-1 font-mono text-xs"
                          />
                        ) : (
                          it.mobilePhone || '—'
                        )}
                      </td>

                      <td className="px-2.5 py-2.5 max-w-[190px]">
                        {isEditing ? (
                          <select
                            value={unregDraft.status || 'غير متاح'}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, status: e.target.value}))
                            }
                            className="ops-input px-2 py-1 text-xs font-semibold"
                          >
                            {QUICK_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {isAr ? opt.labelAr : opt.labelEn}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <>
                            <div
                              className={`font-semibold truncate ${
                                isCancelled
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isNotAssigned
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : it.category === 'UNAVAILABLE'
                                      ? 'text-orange-600 dark:text-orange-400'
                                      : 'ops-accent-text'
                              }`}
                            >
                              {isNotAssigned ? 'Not Assigned' : it.status || it.category}
                            </div>
                            {(it.statusReason || (isNotAssigned && it.status)) && (
                              <div className="text-[11px] ops-muted truncate">
                                {it.statusReason || it.status}
                              </div>
                            )}
                          </>
                        )}
                      </td>

                      <td className="px-2.5 py-2.5 font-mono text-end whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={unregDraft.receivableAmount ?? ''}
                            onChange={(e) =>
                              setUnregDraft((p) => ({...p, receivableAmount: e.target.value}))
                            }
                            className="w-20 ops-input px-2 py-1 font-mono text-xs text-end"
                          />
                        ) : it.receivableAmount !== '' && it.receivableAmount !== undefined ? (
                          String(it.receivableAmount)
                        ) : (
                          '—'
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-end whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleQuickAddUnregistered(it, unregDraft)}
                              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                              {isSaving ? t('loading') : isAr ? 'حفظ وإضافة' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUnregTid(null);
                                setUnregDraft({});
                              }}
                              className="rounded-lg border border-[var(--ops-line)] px-2 py-1 text-[11px] cursor-pointer"
                            >
                              {t('cancel')}
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditUnregistered(it)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--ops-line)] bg-[var(--ops-surface)] hover:bg-[var(--ops-surface-variant)] px-2 py-1 text-[11px] font-medium text-[var(--ops-ink)] cursor-pointer"
                              title={t('edit')}
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{t('edit')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleQuickAddUnregistered(it)}
                              className="inline-flex items-center gap-1 rounded-lg ops-primary-btn disabled:opacity-50 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{isAr ? 'إضافة' : 'Add'}</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredUnregisteredItems.length > unregVisibleLimit && (
          <div className="px-4 py-3 border-t border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40 flex justify-center">
            <button
              type="button"
              onClick={() => setUnregVisibleLimit((n) => n + 80)}
              className="rounded-xl border border-[var(--ops-line)] bg-[var(--ops-surface)] px-4 py-1.5 text-xs font-medium hover:bg-[var(--ops-surface-variant)] cursor-pointer"
            >
              {isAr ? 'عرض المزيد (+80)' : 'Show more (+80)'}
            </button>
          </div>
        )}
      </div>

      {/* Add Single or Multiple Tracking IDs Modal (Full Detailed Entry) */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddShipments}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[var(--ops-line)] bg-[var(--ops-surface)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--ops-line)]">
              <h3 className="font-display text-base font-bold text-[var(--ops-ink)]">
                {t('addMultiTitle')}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-xl hover:bg-[var(--ops-surface-variant)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {writeError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300 font-mono break-all space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{writeError}</span>
                    {writeErrorDetail && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard
                            .writeText(`${writeError}\n${writeErrorDetail}`)
                            .catch(() => {});
                          setCopiedErrorDiag(true);
                          window.setTimeout(() => setCopiedErrorDiag(false), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold cursor-pointer shrink-0"
                      >
                        {copiedErrorDiag ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedErrorDiag ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ' : 'Copy')}</span>
                      </button>
                    )}
                  </div>
                  {writeErrorDetail && (
                    <div className="text-[10px] opacity-85 border-t border-red-500/20 pt-1">
                      {writeErrorDetail}
                    </div>
                  )}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium ops-muted mb-1">
                  {t('trackingId')} *
                </label>
                <textarea
                  required
                  rows={3}
                  value={newTrackingRaw}
                  onChange={(e) => setNewTrackingRaw(e.target.value)}
                  placeholder={t('trackingIdsPlaceholder')}
                  className="w-full ops-input p-2.5 text-sm font-mono"
                />
                <p className="mt-1 text-[11px] ops-muted">
                  {parseTrackingIds(newTrackingRaw).length} tracking ID(s) detected · {t('autoRefreshHint')}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('type')}</span>
                  <select
                    value={newItemType}
                    onChange={(e) => setNewItemType(e.target.value as ItemType)}
                    className="w-full ops-input px-2.5 py-2 text-sm"
                  >
                    <option value="SHIPMENT">{t('shipment')}</option>
                    <option value="RETURN">{t('returnItem')}</option>
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('status')}</span>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm"
                  >
                    {QUICK_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isAr ? opt.labelAr : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('route')}</span>
                  <input
                    type="text"
                    value={newRouteCode}
                    onChange={(e) => setNewRouteCode(e.target.value)}
                    placeholder="AS1"
                    className="w-full ops-input px-2.5 py-2 text-sm font-mono"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('driver')}</span>
                  <input
                    type="text"
                    value={newDriverName}
                    onChange={(e) => setNewDriverName(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('customer')}</span>
                  <input
                    type="text"
                    value={newCustomerName}
                    onChange={(e) => setNewCustomerName(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('phone')}</span>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm font-mono"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('amount')}</span>
                  <input
                    type="text"
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm font-mono"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('address')}</span>
                  <input
                    type="text"
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm"
                  />
                </label>
                <label className="text-xs space-y-1">
                  <span className="ops-muted">{t('notes')}</span>
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="w-full ops-input px-2.5 py-2 text-sm"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--ops-line)] bg-[var(--ops-surface-variant)]/40">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-[var(--ops-line)] px-4 py-2 text-xs font-medium cursor-pointer"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={savingAdd || parseTrackingIds(newTrackingRaw).length === 0}
                className="rounded-xl ops-primary-btn disabled:opacity-50 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {savingAdd ? t('loading') : t('save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Item Description & 3 Google Images Popup */}
      <ItemDescriptionModal
        description={modalItem?.description || null}
        trackingId={modalItem?.trackingId}
        lang={lang}
        onClose={() => setModalItem(null)}
      />
    </div>
  );
};
