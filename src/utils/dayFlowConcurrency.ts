import {
  DayFlowStoreV2,
  STORE_V2_KEY,
  SYNC_CHANNEL_NAME,
  WRITE_LOCK_KEY,
} from './dayFlowStoreTypes';
import {
  ConflictingStateTransitionError,
  OriginalSnapshotImmutableError,
  StoreMutation,
  StoreValidationError,
  applyStoreMutation,
  validateDayFlowStoreV2,
} from './dayFlowStore';

export interface SyncBroadcastMessage {
  type: 'store_updated';
  revision: number;
  writerTabId: string;
  updatedAt: number;
}

export interface ConcurrencyEnvironment {
  isFileOrigin: boolean;
  hasWebLocks: boolean;
  hasBroadcastChannel: boolean;
  hasStorageEvents: boolean;
  /**
   * Explicit capability note: localStorage has no atomic CAS primitive.
   * Without Web Locks, storage-lease coordination is cooperative best-effort only.
   */
  fallbackGuarantee: 'cooperative_best_effort_non_atomic';
}

export type CommitFailureCode =
  | 'LOCK_CONTENTION'
  | 'LOCK_UNAVAILABLE'
  | 'LEASE_EXPIRED'
  | 'REVISION_CONFLICT'
  | 'CORRUPTED_PERSISTED_STORE'
  | 'IMMUTABLE_SNAPSHOT'
  | 'CONFLICTING_STATE_TRANSITION'
  | 'VALIDATION_ERROR'
  | 'STORAGE_WRITE_FAILED';

export interface CommitMutationResult {
  ok: boolean;
  code?: CommitFailureCode;
  store: DayFlowStoreV2;
  rebased: boolean;
  conflictAttempts: number;
  lockMechanism: 'web_locks' | 'storage_lease_cas';
  error?: string;
}

export interface PersistenceFailureEvent {
  code: CommitFailureCode | 'UNKNOWN_ERROR';
  messageAr: string;
  restoredFromPersisted: boolean;
  persistedUnreadable: boolean;
}

export function detectConcurrencyCapabilities(options?: {
  protocol?: string;
}): ConcurrencyEnvironment {
  const hasNavigator = typeof navigator !== 'undefined';
  const hasWindow = typeof window !== 'undefined';
  const protocol =
    options?.protocol ?? (hasWindow && window.location ? window.location.protocol : '');
  const isFileOrigin = protocol === 'file:';

  const hasWebLocks =
    !isFileOrigin &&
    hasNavigator &&
    typeof (navigator as Navigator & { locks?: { request?: unknown } }).locks?.request === 'function';

  let hasBroadcastChannel = false;
  if (typeof BroadcastChannel !== 'undefined') {
    // Opaque file:// origins disable or isolate BroadcastChannel in browsers
    hasBroadcastChannel = !isFileOrigin;
  }

  return {
    isFileOrigin,
    hasWebLocks,
    hasBroadcastChannel,
    hasStorageEvents: hasWindow && typeof window.addEventListener === 'function',
    fallbackGuarantee: 'cooperative_best_effort_non_atomic',
  };
}

interface CooperativeLease {
  ownerTabId: string;
  leaseToken: string;
  acquiredAtMs: number;
  expiresAtMs: number;
}

function parseLease(raw: string | null): CooperativeLease | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CooperativeLease>;
    if (
      parsed &&
      typeof parsed.ownerTabId === 'string' &&
      typeof parsed.leaseToken === 'string' &&
      typeof parsed.expiresAtMs === 'number' &&
      Number.isFinite(parsed.expiresAtMs)
    ) {
      return {
        ownerTabId: parsed.ownerTabId,
        leaseToken: parsed.leaseToken,
        acquiredAtMs: typeof parsed.acquiredAtMs === 'number' ? parsed.acquiredAtMs : 0,
        expiresAtMs: parsed.expiresAtMs,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Cooperative best-effort lease acquisition over localStorage.
 * NOT an atomic CAS primitive across OS renderer processes; only reduces
 * concurrent-write races when Web Locks (`navigator.locks`) is unavailable.
 */
function tryAcquireStorageLease(
  storage: Storage,
  tabId: string,
  leaseToken: string,
  nowMs: number,
  ttlMs = 1500
): boolean {
  try {
    const existing = parseLease(storage.getItem(WRITE_LOCK_KEY));
    if (existing && existing.expiresAtMs > nowMs && existing.ownerTabId !== tabId) {
      return false;
    }

    const lease: CooperativeLease = {
      ownerTabId: tabId,
      leaseToken,
      acquiredAtMs: nowMs,
      expiresAtMs: nowMs + ttlMs,
    };
    storage.setItem(WRITE_LOCK_KEY, JSON.stringify(lease));

    const confirmed = parseLease(storage.getItem(WRITE_LOCK_KEY));
    return (
      confirmed !== null &&
      confirmed.ownerTabId === tabId &&
      confirmed.leaseToken === leaseToken &&
      confirmed.expiresAtMs > nowMs
    );
  } catch {
    return false;
  }
}

function verifyStorageLeaseStillOwned(
  storage: Storage,
  tabId: string,
  leaseToken: string,
  nowMs: number
): boolean {
  try {
    const current = parseLease(storage.getItem(WRITE_LOCK_KEY));
    return (
      current !== null &&
      current.ownerTabId === tabId &&
      current.leaseToken === leaseToken &&
      current.expiresAtMs > nowMs
    );
  } catch {
    return false;
  }
}

function releaseStorageLease(storage: Storage, tabId: string, leaseToken?: string): void {
  try {
    const current = parseLease(storage.getItem(WRITE_LOCK_KEY));
    if (!current) return;
    if (
      current.ownerTabId === tabId &&
      (leaseToken === undefined || current.leaseToken === leaseToken)
    ) {
      storage.removeItem(WRITE_LOCK_KEY);
    }
  } catch {
    // Ignore lease cleanup errors
  }
}

export function readValidatedStoreFromStorage(storage: Storage): DayFlowStoreV2 | null {
  try {
    const raw = storage.getItem(STORE_V2_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const check = validateDayFlowStoreV2(parsed);
    if (!check.valid || !check.hydrated) {
      return null;
    }
    return check.hydrated;
  } catch {
    return null;
  }
}

function hasRawStoreKey(storage: Storage): boolean {
  try {
    return storage.getItem(STORE_V2_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Cooperative optimistic-revision + deterministic mutation rebase commit engine.
 *
 * Guarantees and limits:
 * - Never enters the write section without confirmed cooperative lease ownership
 *   (when using `storage_lease_cas`) or Web Locks (`web_locks`).
 * - Never performs an unlocked fallback write if retries are exhausted.
 * - Re-checks lease ownership and persisted revision immediately before writing.
 * - Limitation: on `storage_lease_cas`, localStorage read-check-write is NOT atomic
 *   across simultaneous browser processes and remains best-effort coordination.
 */
export function commitMutationSyncWithCas(params: {
  storage: Storage;
  tabId: string;
  expectedRevision: number;
  fallbackStore: DayFlowStoreV2;
  mutation: StoreMutation;
  maxAttempts?: number;
  leaseTtlMs?: number;
  lockMechanism?: 'web_locks' | 'storage_lease_cas';
  nowProvider?: () => number;
  simulateInterleavedWriteAfterRead?: (attempt: number) => void;
  simulateLeaseExpiryBeforeWrite?: (attempt: number) => void;
}): CommitMutationResult {
  const {
    storage,
    tabId,
    expectedRevision,
    fallbackStore,
    mutation,
    maxAttempts = 4,
    leaseTtlMs = 1500,
    lockMechanism = 'storage_lease_cas',
    nowProvider = Date.now,
    simulateInterleavedWriteAfterRead,
    simulateLeaseExpiryBeforeWrite,
  } = params;

  let attempts = 0;
  let rebased = false;
  let lastFailureCode: CommitFailureCode = 'LOCK_CONTENTION';
  let lastErrorMessage =
    'تعذر الحصول على قفل الكتابة التعاوني عبر التبويبات؛ لم يتم تعديل البيانات المحفوظة.';

  while (attempts < maxAttempts) {
    attempts += 1;
    const leaseToken = `${tabId}-${attempts}-${Math.random().toString(36).slice(2, 8)}`;
    const acquireNowMs = nowProvider();
    const leaseOk = tryAcquireStorageLease(storage, tabId, leaseToken, acquireNowMs, leaseTtlMs);

    if (!leaseOk) {
      lastFailureCode = 'LOCK_CONTENTION';
      lastErrorMessage =
        'تبويب آخر يحتفظ بقفل الحفظ حالياً؛ تم رفض الكتابة لتجنب فقدان البيانات.';
      continue;
    }

    try {
      const rawExists = hasRawStoreKey(storage);
      const diskStore = readValidatedStoreFromStorage(storage);

      if (rawExists && !diskStore) {
        return {
          ok: false,
          code: 'CORRUPTED_PERSISTED_STORE',
          store: fallbackStore,
          rebased,
          conflictAttempts: attempts,
          lockMechanism,
          error: 'تعذر التحقق من سلامة البيانات المحفوظة في المتصفح؛ أُوقفت الكتابة لحماية السجل.',
        };
      }

      const base = diskStore ?? fallbackStore;

      if (base.revision !== expectedRevision) {
        rebased = true;
      }

      let candidateWithoutRev: DayFlowStoreV2;
      try {
        candidateWithoutRev = applyStoreMutation(base, mutation, { writerTabId: tabId });
      } catch (err) {
        if (err instanceof OriginalSnapshotImmutableError) {
          return {
            ok: false,
            code: 'IMMUTABLE_SNAPSHOT',
            store: base,
            rebased,
            conflictAttempts: attempts,
            lockMechanism,
            error: err.message,
          };
        }
        if (err instanceof ConflictingStateTransitionError) {
          return {
            ok: false,
            code: 'CONFLICTING_STATE_TRANSITION',
            store: base,
            rebased,
            conflictAttempts: attempts,
            lockMechanism,
            error: err.message,
          };
        }
        if (err instanceof StoreValidationError) {
          return {
            ok: false,
            code: 'VALIDATION_ERROR',
            store: base,
            rebased,
            conflictAttempts: attempts,
            lockMechanism,
            error: err.message,
          };
        }
        throw err;
      }

      if (simulateInterleavedWriteAfterRead) {
        simulateInterleavedWriteAfterRead(attempts);
      }
      if (simulateLeaseExpiryBeforeWrite) {
        simulateLeaseExpiryBeforeWrite(attempts);
      }

      const nextStore: DayFlowStoreV2 = {
        ...candidateWithoutRev,
        revision: base.revision + 1,
        lastWriterTabId: tabId,
      };

      const validation = validateDayFlowStoreV2(nextStore);
      if (!validation.valid || !validation.hydrated) {
        return {
          ok: false,
          code: 'VALIDATION_ERROR',
          store: base,
          rebased,
          conflictAttempts: attempts,
          lockMechanism,
          error: validation.errors.join('; '),
        };
      }

      // Immediately re-verify cooperative lease ownership (not expired, not replaced)
      if (!verifyStorageLeaseStillOwned(storage, tabId, leaseToken, nowProvider())) {
        rebased = true;
        lastFailureCode = 'LEASE_EXPIRED';
        lastErrorMessage = 'انتهت مهلة قفل الكتابة أو استحوذ عليه تبويب آخر قبل إتمام الحفظ.';
        continue;
      }

      // Immediately re-verify persisted revision did not advance between read and write
      const preWriteRawExists = hasRawStoreKey(storage);
      const preWriteDisk = readValidatedStoreFromStorage(storage);
      if (preWriteRawExists && !preWriteDisk) {
        return {
          ok: false,
          code: 'CORRUPTED_PERSISTED_STORE',
          store: base,
          rebased,
          conflictAttempts: attempts,
          lockMechanism,
          error: 'تعرّضت البيانات المحفوظة للتلف أثناء محاولة الحفظ.',
        };
      }
      if (
        (diskStore && (!preWriteDisk || preWriteDisk.revision !== diskStore.revision)) ||
        (!diskStore && preWriteRawExists)
      ) {
        rebased = true;
        lastFailureCode = 'REVISION_CONFLICT';
        lastErrorMessage = 'حدث تعديل متزامن من تبويب آخر قبل إتمام الحفظ.';
        continue;
      }

      storage.setItem(STORE_V2_KEY, JSON.stringify(validation.hydrated));

      return {
        ok: true,
        store: validation.hydrated,
        rebased,
        conflictAttempts: attempts,
        lockMechanism,
      };
    } catch (err) {
      return {
        ok: false,
        code: 'STORAGE_WRITE_FAILED',
        store: readValidatedStoreFromStorage(storage) ?? fallbackStore,
        rebased,
        conflictAttempts: attempts,
        lockMechanism,
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      releaseStorageLease(storage, tabId, leaseToken);
    }
  }

  return {
    ok: false,
    code: lastFailureCode,
    store: readValidatedStoreFromStorage(storage) ?? fallbackStore,
    rebased,
    conflictAttempts: attempts,
    lockMechanism,
    error: lastErrorMessage,
  };
}

function isWebLocksFallbackError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name ?? '';
  const message = (err as { message?: string }).message ?? '';
  return (
    name === 'SecurityError' ||
    name === 'NotSupportedError' ||
    /securityerror|opaque|file:\/\/|not supported|locks/i.test(`${name} ${message}`)
  );
}

/**
 * Async cross-tab commit:
 * - Uses Web Locks (`navigator.locks`) when supported on non-`file://` origins.
 * - Detects `file://` origins and skips Web Locks cleanly.
 * - Catches SecurityError / unsupported-origin rejections and falls back to the
 *   documented cooperative localStorage lease + revision check.
 * - Never returns a rejected Promise.
 */
export async function commitMutationWithCrossTabLock(params: {
  storage: Storage;
  tabId: string;
  expectedRevision: number;
  fallbackStore: DayFlowStoreV2;
  mutation: StoreMutation;
  broadcast?: (msg: SyncBroadcastMessage) => void;
  protocolOverride?: string;
  locksOverride?: { request: <T>(name: string, cb: () => Promise<T> | T) => Promise<T> } | null;
  maxAttempts?: number;
  nowProvider?: () => number;
}): Promise<CommitMutationResult> {
  const env = detectConcurrencyCapabilities({ protocol: params.protocolOverride });

  const runCommit = (mechanism: 'web_locks' | 'storage_lease_cas'): CommitMutationResult => {
    const res = commitMutationSyncWithCas({
      storage: params.storage,
      tabId: params.tabId,
      expectedRevision: params.expectedRevision,
      fallbackStore: params.fallbackStore,
      mutation: params.mutation,
      lockMechanism: mechanism,
      maxAttempts: params.maxAttempts,
      nowProvider: params.nowProvider,
    });
    if (res.ok && params.broadcast) {
      try {
        params.broadcast({
          type: 'store_updated',
          revision: res.store.revision,
          writerTabId: params.tabId,
          updatedAt: res.store.updatedAt,
        });
      } catch {
        // Broadcast errors must not turn a committed write into a failure
      }
    }
    return res;
  };

  const navLocks =
    params.locksOverride !== undefined
      ? params.locksOverride
      : env.hasWebLocks
        ? (
            navigator as Navigator & {
              locks: { request: <T>(name: string, cb: () => Promise<T> | T) => Promise<T> };
            }
          ).locks
        : null;

  if (!env.isFileOrigin && navLocks && typeof navLocks.request === 'function') {
    try {
      const res = await navLocks.request('dayflow_store_v2_write', async () =>
        runCommit('web_locks')
      );
      return res;
    } catch (err) {
      if (isWebLocksFallbackError(err)) {
        try {
          return runCommit('storage_lease_cas');
        } catch (fallbackErr) {
          return {
            ok: false,
            code: 'LOCK_UNAVAILABLE',
            store: readValidatedStoreFromStorage(params.storage) ?? params.fallbackStore,
            rebased: false,
            conflictAttempts: 0,
            lockMechanism: 'storage_lease_cas',
            error: fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr),
          };
        }
      }
      return {
        ok: false,
        code: 'LOCK_UNAVAILABLE',
        store: readValidatedStoreFromStorage(params.storage) ?? params.fallbackStore,
        rebased: false,
        conflictAttempts: 0,
        lockMechanism: 'web_locks',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  try {
    return runCommit('storage_lease_cas');
  } catch (err) {
    return {
      ok: false,
      code: 'STORAGE_WRITE_FAILED',
      store: readValidatedStoreFromStorage(params.storage) ?? params.fallbackStore,
      rebased: false,
      conflictAttempts: 0,
      lockMechanism: 'storage_lease_cas',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export interface StoreDispatchCoordinator {
  getLatestCommittedRevision(): number;
  dispatch(mutation: StoreMutation): Promise<CommitMutationResult>;
}

/**
 * Coordinates optimistic React state updates with serialized async persistence,
 * guaranteeing:
 * - Failed commits or rejected promises restore the latest validated persisted store.
 * - Overlapping older failures NEVER revert newer successful commits.
 * - Unreadable/corrupted persisted storage emits an explicit recoverable error.
 */
export function createStoreDispatchCoordinator(params: {
  storage: Storage | null;
  tabId: string;
  getCurrentStore: () => DayFlowStoreV2;
  applyState: (nextStore: DayFlowStoreV2) => void;
  getBroadcast?: () => ((msg: SyncBroadcastMessage) => void) | null | undefined;
  onPersistenceFailure: (event: PersistenceFailureEvent) => void;
  onPersistenceSuccess?: () => void;
  commitFn?: typeof commitMutationWithCrossTabLock;
}): StoreDispatchCoordinator {
  let latestDispatchedSeq = 0;
  let latestCommittedSeq = 0;
  let latestCommittedStore: DayFlowStoreV2 = params.getCurrentStore();
  let queue: Promise<unknown> = Promise.resolve();
  const commit = params.commitFn ?? commitMutationWithCrossTabLock;

  const restoreValidatedOnFailure = (
    seq: number,
    code: CommitFailureCode | 'UNKNOWN_ERROR',
    detail?: string
  ) => {
    // Guard: if a newer mutation already committed cleanly after this failed one,
    // never overwrite the newer committed UI state with an obsolete snapshot.
    if (seq < latestCommittedSeq) {
      const latestDisk = params.storage ? readValidatedStoreFromStorage(params.storage) : null;
      if (latestDisk && latestDisk.revision > params.getCurrentStore().revision) {
        latestCommittedStore = latestDisk;
        params.applyState(latestDisk);
      }
      return;
    }

    const latestPersisted = params.storage
      ? readValidatedStoreFromStorage(params.storage)
      : null;

    if (latestPersisted) {
      latestCommittedStore = latestPersisted;
      params.applyState(latestPersisted);
      params.onPersistenceFailure({
        code,
        messageAr:
          detail && code === 'CONFLICTING_STATE_TRANSITION'
            ? `تعذر تنفيذ التعديل بسبب تعارض الحالة؛ تم استعادة آخر حالة محفوظة.`
            : 'تعذر حفظ التعديل في التخزين المحلي؛ تم استعادة آخر حالة محفوظة بنجاح.',
        restoredFromPersisted: true,
        persistedUnreadable: false,
      });
      return;
    }

    // Persisted store missing or unreadable/corrupted -> revert optimistic UI to last known valid commit
    params.applyState(latestCommittedStore);
    params.onPersistenceFailure({
      code,
      messageAr:
        'تعذر التحقق من الحالة المحفوظة في التخزين المحلي؛ تم إرجاع الواجهة لآخر حالة صالحة معروفة. جرّب إعادة التحميل أو التحقق من مساحة المتصفح.',
      restoredFromPersisted: false,
      persistedUnreadable: true,
    });
  };

  return {
    getLatestCommittedRevision: () => latestCommittedStore.revision,
    dispatch: (mutation: StoreMutation): Promise<CommitMutationResult> => {
      const seq = (latestDispatchedSeq += 1);
      const prev = params.getCurrentStore();
      if (latestCommittedSeq === 0 && prev.revision >= latestCommittedStore.revision) {
        latestCommittedStore = prev;
      }

      let optimistic: DayFlowStoreV2;
      try {
        optimistic = applyStoreMutation(prev, mutation, { writerTabId: params.tabId });
      } catch (err) {
        const code: CommitFailureCode =
          err instanceof OriginalSnapshotImmutableError
            ? 'IMMUTABLE_SNAPSHOT'
            : err instanceof ConflictingStateTransitionError
              ? 'CONFLICTING_STATE_TRANSITION'
              : err instanceof StoreValidationError
                ? 'VALIDATION_ERROR'
                : 'STORAGE_WRITE_FAILED';
        restoreValidatedOnFailure(seq, code, err instanceof Error ? err.message : String(err));
        return Promise.resolve({
          ok: false,
          code,
          store: latestCommittedStore,
          rebased: false,
          conflictAttempts: 0,
          lockMechanism: 'storage_lease_cas',
          error: err instanceof Error ? err.message : String(err),
        });
      }

      params.applyState(optimistic);

      if (!params.storage) {
        latestCommittedSeq = Math.max(latestCommittedSeq, seq);
        latestCommittedStore = optimistic;
        return Promise.resolve({
          ok: true,
          store: optimistic,
          rebased: false,
          conflictAttempts: 1,
          lockMechanism: 'storage_lease_cas',
        });
      }

      const storage = params.storage;
      const runQueued = async (): Promise<CommitMutationResult> => {
        try {
          const result = await commit({
            storage,
            tabId: params.tabId,
            expectedRevision: prev.revision,
            fallbackStore: latestCommittedStore,
            mutation,
            broadcast: (msg) => params.getBroadcast?.()?.(msg),
          });

          if (result.ok) {
            latestCommittedSeq = Math.max(latestCommittedSeq, seq);
            latestCommittedStore = result.store;
            if (seq >= latestDispatchedSeq || result.store.revision >= params.getCurrentStore().revision) {
              params.applyState(result.store);
            }
            params.onPersistenceSuccess?.();
            return result;
          }

          restoreValidatedOnFailure(seq, result.code ?? 'STORAGE_WRITE_FAILED', result.error);
          return result;
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : String(err);
          restoreValidatedOnFailure(seq, 'UNKNOWN_ERROR', errorMsg);
          return {
            ok: false,
            code: 'LOCK_UNAVAILABLE',
            store: latestCommittedStore,
            rebased: false,
            conflictAttempts: 0,
            lockMechanism: 'storage_lease_cas',
            error: errorMsg,
          };
        }
      };

      const taskPromise = queue.then(runQueued, runQueued);
      queue = taskPromise.catch(() => undefined);
      return taskPromise;
    },
  };
}

export function createCrossTabSyncChannel(params: {
  tabId: string;
  onRemoteUpdate: (msg: SyncBroadcastMessage) => void;
}): {
  broadcast: (msg: SyncBroadcastMessage) => void;
  cleanup: () => void;
  capabilities: ConcurrencyEnvironment;
} {
  const capabilities = detectConcurrencyCapabilities();
  let channel: BroadcastChannel | null = null;

  if (capabilities.hasBroadcastChannel) {
    try {
      channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<SyncBroadcastMessage>) => {
        const data = event.data;
        if (
          data &&
          data.type === 'store_updated' &&
          data.writerTabId !== params.tabId &&
          typeof data.revision === 'number'
        ) {
          params.onRemoteUpdate(data);
        }
      };
    } catch {
      channel = null;
    }
  }

  const handleStorageEvent = (event: StorageEvent) => {
    if (event.key === STORE_V2_KEY && event.newValue) {
      try {
        const parsed = JSON.parse(event.newValue) as DayFlowStoreV2;
        if (parsed && parsed.lastWriterTabId !== params.tabId) {
          params.onRemoteUpdate({
            type: 'store_updated',
            revision: parsed.revision,
            writerTabId: parsed.lastWriterTabId,
            updatedAt: parsed.updatedAt,
          });
        }
      } catch {
        // Ignore malformed storage event
      }
    }
  };

  const handleFocusOrVisible = () => {
    if (typeof document === 'undefined' || document.visibilityState === 'visible') {
      params.onRemoteUpdate({
        type: 'store_updated',
        revision: -1,
        writerTabId: 'visibility-reconcile',
        updatedAt: Date.now(),
      });
    }
  };

  if (capabilities.hasStorageEvents) {
    window.addEventListener('storage', handleStorageEvent);
    window.addEventListener('focus', handleFocusOrVisible);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleFocusOrVisible);
    }
  }

  return {
    broadcast: (msg: SyncBroadcastMessage) => {
      if (channel) {
        try {
          channel.postMessage(msg);
        } catch {
          // Ignore BroadcastChannel post errors
        }
      }
    },
    cleanup: () => {
      if (channel) {
        try {
          channel.close();
        } catch {
          // Ignore
        }
      }
      if (capabilities.hasStorageEvents) {
        window.removeEventListener('storage', handleStorageEvent);
        window.removeEventListener('focus', handleFocusOrVisible);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', handleFocusOrVisible);
        }
      }
    },
    capabilities,
  };
}
