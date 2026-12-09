import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  isVerifiedOwnerUser,
  loadWorkspaceFromFirestore,
  signInCloudBackup,
  signOutCloudBackup,
  syncWorkspaceToFirestore,
  type CloudSnapshotPayload,
} from '../firebase';

export interface CloudSyncController {
  authReady: boolean;
  connectedEmail: string | null;
  isConnected: boolean;
  busy: boolean;
  statusText: string | null;
  lastSyncedAt: string | null;
  connectGoogle: () => Promise<boolean>;
  disconnectGoogle: () => Promise<void>;
  syncNow: (silent?: boolean) => Promise<boolean>;
  restoreFromCloud: (mode?: 'auto_if_seed' | 'force') => Promise<{ restored: boolean; count?: number }>;
  notifyRevision: (revision: number) => void;
}

export function useCloudBackup(onDataRestored?: () => Promise<void> | void): CloudSyncController {
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const syncedRevisionRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef<boolean>(false);
  const autoAttemptedUidRef = useRef<string | null>(null);
  const restoreInFlightRef = useRef<Promise<{ restored: boolean; count?: number }> | null>(null);

  const restoreFromCloud = useCallback(
    async (
      mode: 'auto_if_seed' | 'force' = 'force',
      overrideUser?: User | null
    ): Promise<{ restored: boolean; count?: number }> => {
      const targetUser = overrideUser ?? cloudUser;
      if (!isVerifiedOwnerUser(targetUser)) {
        return { restored: false };
      }

      if (mode === 'auto_if_seed' && restoreInFlightRef.current) {
        return restoreInFlightRef.current;
      }

      const runRestore = async (): Promise<{ restored: boolean; count?: number }> => {
        setBusy(true);
        try {
          if (mode === 'auto_if_seed') {
            const stRes = await fetch('/api/cloud/status');
            if (stRes.ok) {
              const st = (await stRes.json()) as { isFreshSeed?: boolean };
              if (!st.isFreshSeed) {
                await loadWorkspaceFromFirestore(targetUser);
                return { restored: false };
              }
            }
          }

          const snapshot = await loadWorkspaceFromFirestore(targetUser);
          if (!snapshot || !Array.isArray(snapshot.accounts) || snapshot.accounts.length === 0) {
            return { restored: false };
          }

          const idToken = await targetUser.getIdToken();
          const res = await fetch('/api/cloud/restore', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-firebase-token': idToken,
            },
            body: JSON.stringify({ mode, database: snapshot }),
          });

          const data = await res.json();
          if (!res.ok) {
            setStatusText(data.error || 'Could not restore cloud data.');
            return { restored: false };
          }

          if (typeof data.dbRevision === 'number') {
            syncedRevisionRef.current = data.dbRevision;
          }

          if (data.skipped) {
            return { restored: false };
          }

          setLastSyncedAt(new Date().toLocaleTimeString());
          setStatusText(`Cloud restored (${data.accountCount || snapshot.accounts.length} accounts).`);
          if (onDataRestored) {
            await onDataRestored();
          }
          return { restored: true, count: Number(data.accountCount || snapshot.accounts.length) };
        } catch (err) {
          setStatusText(err instanceof Error ? err.message : 'Cloud restore failed.');
          return { restored: false };
        } finally {
          setBusy(false);
          restoreInFlightRef.current = null;
        }
      };

      const p = runRestore();
      if (mode === 'auto_if_seed') {
        restoreInFlightRef.current = p;
      }
      return p;
    },
    [cloudUser, onDataRestored]
  );

  const syncNow = useCallback(
    async (silent = false, overrideUser?: User | null): Promise<boolean> => {
      const targetUser = overrideUser ?? cloudUser;
      if (!isVerifiedOwnerUser(targetUser)) return false;
      if (syncInFlightRef.current) return false;

      syncInFlightRef.current = true;
      if (!silent) setBusy(true);
      try {
        const idToken = await targetUser.getIdToken();
        const res = await fetch('/api/cloud/export', {
          headers: { 'x-firebase-token': idToken },
        });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          setStatusText(d.error || 'Could not read data for cloud sync.');
          return false;
        }
        const payload = (await res.json()) as {
          dbRevision?: number;
          database: CloudSnapshotPayload;
        };
        const result = await syncWorkspaceToFirestore(targetUser, payload.database);
        if (typeof payload.dbRevision === 'number') {
          syncedRevisionRef.current = payload.dbRevision;
        }
        setLastSyncedAt(new Date().toLocaleTimeString());
        if (!silent || result.written > 0 || result.deleted > 0) {
          setStatusText('Cloud backup synced.');
        }
        return true;
      } catch (err) {
        setStatusText(err instanceof Error ? err.message : 'Cloud sync failed.');
        return false;
      } finally {
        syncInFlightRef.current = false;
        if (!silent) setBusy(false);
      }
    },
    [cloudUser]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthReady(true);
      if (isVerifiedOwnerUser(user)) {
        setCloudUser(user);
        if (autoAttemptedUidRef.current !== user.uid) {
          autoAttemptedUidRef.current = user.uid;
          const res = await restoreFromCloud('auto_if_seed', user);
          if (!res.restored) {
            const stRes = await fetch('/api/cloud/status').catch(() => null);
            const st = stRes && stRes.ok ? await stRes.json() : null;
            if (st && !st.isFreshSeed) {
              await syncNow(true, user);
            }
          }
        }
      } else {
        setCloudUser(null);
      }
    });
    return () => unsub();
  }, [restoreFromCloud, syncNow]);

  const connectGoogle = useCallback(async (): Promise<boolean> => {
    setBusy(true);
    setStatusText(null);
    try {
      const user = await signInCloudBackup();
      setCloudUser(user);
      autoAttemptedUidRef.current = user.uid;

      const restored = await restoreFromCloud('auto_if_seed', user);
      if (!restored.restored) {
        await syncNow(false, user);
      }
      return true;
    } catch (err) {
      setStatusText(err instanceof Error ? err.message : 'Google sign-in cancelled.');
      return false;
    } finally {
      setBusy(false);
    }
  }, [restoreFromCloud, syncNow]);

  const disconnectGoogle = useCallback(async () => {
    await signOutCloudBackup();
    setCloudUser(null);
    autoAttemptedUidRef.current = null;
    syncedRevisionRef.current = 0;
    setStatusText('Cloud backup disconnected.');
  }, []);

  const notifyRevision = useCallback(
    (revision: number) => {
      if (!isVerifiedOwnerUser(cloudUser)) return;
      if (!revision || revision === syncedRevisionRef.current) return;
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void syncNow(true);
      }, 250);
    },
    [cloudUser, syncNow]
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  return {
    authReady,
    connectedEmail: isVerifiedOwnerUser(cloudUser) ? cloudUser.email : null,
    isConnected: isVerifiedOwnerUser(cloudUser),
    busy,
    statusText,
    lastSyncedAt,
    connectGoogle,
    disconnectGoogle,
    syncNow,
    restoreFromCloud: (mode = 'force') => restoreFromCloud(mode),
    notifyRevision,
  };
}
