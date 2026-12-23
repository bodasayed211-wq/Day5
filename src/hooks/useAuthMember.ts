import {useEffect, useState} from 'react';
import {onAuthStateChanged, type User} from 'firebase/auth';
import {doc, getDoc, onSnapshot, serverTimestamp, setDoc} from 'firebase/firestore';
import {auth, db, MASTER_ADMIN_EMAIL} from '../lib/firebase';
import {
  ALL_FEATURES,
  DEFAULT_STANDARD_FEATURES,
  type FeatureKey,
  type TeamMember,
} from '../types/ops';

export interface AuthMemberState {
  user: User | null;
  member: TeamMember | null;
  isMasterAdmin: boolean;
  isAdmin: boolean;
  loading: boolean;
  authError: string | null;
  hasFeature: (feature: FeatureKey) => boolean;
  displayLabel: string;
}

export function useAuthMember(): AuthMemberState {
  const [user, setUser] = useState<User | null>(null);
  const [member, setMember] = useState<TeamMember | null>(null);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [memberReady, setMemberReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      setAuthError(null);
      if (!firebaseUser) {
        setMember(null);
        setIsAdminDoc(false);
        setMemberReady(true);
      } else {
        setMemberReady(false);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const isMasterByEmail =
      (user.email || '').toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase() &&
      user.emailVerified === true;

    getDoc(doc(db, 'admins', user.uid))
      .then((snap) => {
        if (active) setIsAdminDoc(snap.exists());
      })
      .catch(() => {
        if (active) setIsAdminDoc(false);
      });

    const memberRef = doc(db, 'teamMembers', user.uid);
    const unsubMember = onSnapshot(
      memberRef,
      async (snap) => {
        if (!active) return;
        setAuthError(null);
        if (snap.exists()) {
          const data = snap.data() as Partial<TeamMember>;
          // Ensure Master Admin doc stays approved/admin with exact mobile userId field
          if (isMasterByEmail && (data.status !== 'approved' || data.role !== 'admin' || !data.userId)) {
            setDoc(
              memberRef,
              {
                userId: user.uid,
                status: 'approved',
                role: 'admin',
                allowedFeatures: ALL_FEATURES,
                updatedAt: serverTimestamp(),
                lastSeenAt: serverTimestamp(),
              },
              {merge: true},
            ).catch(() => {});
          }
          setMember({
            uid: user.uid,
            userId: data.userId || user.uid,
            email: data.email || user.email || '',
            displayName: data.displayName || user.displayName || '',
            customName: data.customName || '',
            nickname: data.nickname || '',
            photoURL: data.photoURL || user.photoURL || '',
            status: isMasterByEmail ? 'approved' : data.status || 'pending',
            role: isMasterByEmail ? 'admin' : data.role || 'member',
            allowedFeatures:
              data.allowedFeatures === undefined || data.allowedFeatures === null
                ? null
                : Array.isArray(data.allowedFeatures)
                  ? data.allowedFeatures
                  : [],
            monitorTargetUids: Array.isArray(data.monitorTargetUids)
              ? data.monitorTargetUids.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
              : null,
            monitorTargetNames:
              data.monitorTargetNames && typeof data.monitorTargetNames === 'object' && !Array.isArray(data.monitorTargetNames)
                ? (data.monitorTargetNames as Record<string, string>)
                : null,
            portalHostUid: data.portalHostUid || '',
            portalHostName: data.portalHostName || '',
            lastAction: data.lastAction || '',
            archivedShipmentsCount: Number(data.archivedShipmentsCount || 0),
            createdAt: data.createdAt || null,
            updatedAt: data.updatedAt || null,
            lastSeenAt: data.lastSeenAt || null,
          });
          setMemberReady(true);
        } else {
          // Exact mobile firestore.rules required fields on create
          const initialDoc = {
            userId: user.uid,
            displayName: user.displayName || user.email?.split('@')[0] || 'Team Member',
            email: user.email || '',
            status: isMasterByEmail ? 'approved' : 'pending',
            role: isMasterByEmail ? 'admin' : 'member',
            lastSeenAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
            ...(isMasterByEmail ? {allowedFeatures: ALL_FEATURES} : {}),
          };
          try {
            await setDoc(memberRef, initialDoc);
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Unable to sync member profile';
            if (active) setAuthError(`teamMembers/${user.uid}: ${msg}`);
            if (isMasterByEmail) {
              setMember({
                uid: user.uid,
                userId: user.uid,
                email: user.email || '',
                displayName: user.displayName || 'Master Admin',
                status: 'approved',
                role: 'admin',
                allowedFeatures: ALL_FEATURES,
                createdAt: null,
                updatedAt: null,
                lastSeenAt: null,
              });
              setMemberReady(true);
            }
          }
        }
      },
      (err) => {
        if (!active) return;
        setAuthError(`teamMembers/${user.uid}: ${err.message || 'Firestore connection error'}`);
        if (isMasterByEmail) {
          setMember({
            uid: user.uid,
            userId: user.uid,
            email: user.email || '',
            displayName: user.displayName || 'Master Admin',
            status: 'approved',
            role: 'admin',
            allowedFeatures: ALL_FEATURES,
          });
        }
        setMemberReady(true);
      },
    );

    return () => {
      active = false;
      unsubMember();
    };
  }, [user]);

  const isMasterAdmin =
    (Boolean(user?.email && user.email.toLowerCase() === MASTER_ADMIN_EMAIL.toLowerCase()) &&
      user?.emailVerified === true) ||
    isAdminDoc;
  const isAdmin = isMasterAdmin || member?.role === 'admin';

  const hasFeature = (feature: FeatureKey): boolean => {
    if (isAdmin) return true;
    if (member?.status !== 'approved') return false;
    if (feature === 'monitor') {
      return (
        Array.isArray(member.allowedFeatures) &&
        member.allowedFeatures.includes('monitor')
      );
    }
    // Exact mobile rule: if allowedFeatures is absent or null, grant standard features except rate_sheet & portal_spectator
    if (member.allowedFeatures === undefined || member.allowedFeatures === null) {
      return DEFAULT_STANDARD_FEATURES.includes(feature);
    }
    return member.allowedFeatures.includes(feature);
  };

  const displayLabel =
    member?.customName ||
    member?.nickname ||
    member?.displayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    'Operator';

  return {
    user,
    member,
    isMasterAdmin,
    isAdmin,
    loading: !authReady || (Boolean(user) && !memberReady),
    authError,
    hasFeature,
    displayLabel,
  };
}
