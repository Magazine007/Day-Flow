import {
  COMPANION_STORAGE_KEYS,
  loadCompanionMemory,
  loadCompanionProfile,
  loadDismissedCheckIns,
  loadProposalDecisions,
} from './companionProfile';
import { loadStoredDailyPlan } from './companionPlanner';
import {
  DAILY_WORSHIP_STORAGE_PREFIX,
  loadDailyWorshipProgress,
} from './dailyWorshipProgress';
import {
  createEmptyCompletedPrayers,
  createInitialTasks,
  migrateStoredTasks,
} from './dayFlowLogic';
import {
  PRAYER_NOTIF_STORAGE_KEYS,
  loadPersistedAlertedKeys,
  loadPrayerNotificationSettings,
} from './prayerNotifications';
import {
  AsrJuristicMethod,
  CITIES_BY_ID,
  CalculationMethodId,
  PrayerId,
  PrayerLocationConfig,
  resolveLocationMeta,
} from './prayerTimes';
import { DEFAULT_RECITER_ID, QURAN_RECITERS } from './quranVersesDb';
import {
  ALL_V1_PREFIXES,
  ALL_V1_STATIC_KEYS,
  DayFlowStoreV2,
  MIGRATION_META_KEY,
  MigrationMetaV2,
  STORE_V2_KEY,
  UnifiedTask,
  V1BackupPayload,
  V1_BACKUP_PREFIX,
  createDefaultDailyLogEntry,
  createEmptyStoreV2,
} from './dayFlowStoreTypes';
import { validateDayFlowStoreV2 } from './dayFlowStore';
import { computeCanonicalDigest } from './snapshotIntegrity';

export interface V1BackupResult {
  ok: boolean;
  backupKey: string | null;
  keyCount: number;
  checksum: string | null;
  error?: string;
}

export interface MigrationResult {
  ok: boolean;
  status: 'migrated_from_v1' | 'fresh_install' | 'already_migrated' | 'rolled_back';
  store: DayFlowStoreV2;
  meta: MigrationMetaV2;
  backupKey?: string;
  rolledBack: boolean;
  error?: string;
}

export function discoverV1Keys(storage: Storage): string[] {
  const found: string[] = [];
  const staticSet = new Set<string>(ALL_V1_STATIC_KEYS);
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key) continue;
    if (staticSet.has(key) || ALL_V1_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      found.push(key);
    }
  }
  return found.sort();
}

export function createAndVerifyV1Backup(
  storage: Storage,
  nowMs: number = Date.now()
): V1BackupResult {
  try {
    const keys = discoverV1Keys(storage);
    const entries: Record<string, string> = {};
    for (const k of keys) {
      const val = storage.getItem(k);
      if (val !== null) {
        entries[k] = val;
      }
    }
    const sortedKeys = Object.keys(entries).sort();
    const checksum = computeCanonicalDigest(entries);
    const payload: V1BackupPayload = {
      schemaVersion: 1,
      createdAt: nowMs,
      keyCount: sortedKeys.length,
      checksum,
      entries,
    };

    const backupKey = `${V1_BACKUP_PREFIX}${nowMs}`;
    storage.setItem(backupKey, JSON.stringify(payload));

    // Read-back verification
    const readBackRaw = storage.getItem(backupKey);
    if (!readBackRaw) {
      return {
        ok: false,
        backupKey: null,
        keyCount: sortedKeys.length,
        checksum: null,
        error: 'Backup read-back returned empty',
      };
    }
    const parsed = JSON.parse(readBackRaw) as V1BackupPayload;
    const recomputed = computeCanonicalDigest(parsed.entries);
    if (parsed.checksum !== checksum || recomputed !== checksum) {
      return {
        ok: false,
        backupKey: null,
        keyCount: sortedKeys.length,
        checksum: null,
        error: 'Backup checksum verification failed after write',
      };
    }

    return {
      ok: true,
      backupKey,
      keyCount: sortedKeys.length,
      checksum,
    };
  } catch (err) {
    return {
      ok: false,
      backupKey: null,
      keyCount: 0,
      checksum: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function verifyV1Backup(storage: Storage, backupKey: string): boolean {
  try {
    const raw = storage.getItem(backupKey);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as V1BackupPayload;
    if (!parsed || parsed.schemaVersion !== 1 || !parsed.entries) return false;
    return computeCanonicalDigest(parsed.entries) === parsed.checksum;
  } catch {
    return false;
  }
}

export interface V1RestoreResult {
  ok: boolean;
  restoredKeys: number;
  rolledBack: boolean;
  rollbackOk: boolean;
  error?: string;
  rollbackError?: string;
}

export function restoreFromV1Backup(
  storage: Storage,
  backupKey: string
): V1RestoreResult {
  try {
    if (!verifyV1Backup(storage, backupKey)) {
      return {
        ok: false,
        restoredKeys: 0,
        rolledBack: false,
        rollbackOk: true,
        error: 'Backup integrity verification failed',
      };
    }

    const rawBackup = storage.getItem(backupKey);
    if (!rawBackup) {
      return {
        ok: false,
        restoredKeys: 0,
        rolledBack: false,
        rollbackOk: true,
        error: 'Backup payload missing',
      };
    }

    const parsed = JSON.parse(rawBackup) as V1BackupPayload;
    const targetEntries = Object.entries(parsed.entries);

    // Capture exact pre-restore values (including null for keys that did not exist)
    const previousValues = new Map<string, string | null>();
    for (const [k] of targetEntries) {
      previousValues.set(k, storage.getItem(k));
    }

    const writtenKeys: string[] = [];
    try {
      for (const [k, v] of targetEntries) {
        storage.setItem(k, v);
        writtenKeys.push(k);
      }
      return {
        ok: true,
        restoredKeys: writtenKeys.length,
        rolledBack: false,
        rollbackOk: true,
      };
    } catch (writeErr) {
      const restorationError =
        writeErr instanceof Error ? writeErr.message : String(writeErr);
      const rollbackErrors: string[] = [];

      for (let i = writtenKeys.length - 1; i >= 0; i -= 1) {
        const key = writtenKeys[i];
        const prev = previousValues.get(key) ?? null;
        try {
          if (prev === null) {
            storage.removeItem(key);
          } else {
            storage.setItem(key, prev);
          }
        } catch (rbErr) {
          rollbackErrors.push(
            `${key}: ${rbErr instanceof Error ? rbErr.message : String(rbErr)}`
          );
        }
      }

      return {
        ok: false,
        restoredKeys: 0,
        rolledBack: rollbackErrors.length === 0,
        rollbackOk: rollbackErrors.length === 0,
        error: restorationError,
        ...(rollbackErrors.length > 0
          ? { rollbackError: rollbackErrors.join('; ') }
          : {}),
      };
    }
  } catch (err) {
    return {
      ok: false,
      restoredKeys: 0,
      rolledBack: false,
      rollbackOk: true,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function readExistingMeta(storage: Storage): MigrationMetaV2 | null {
  try {
    const raw = storage.getItem(MIGRATION_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as MigrationMetaV2;
    if (parsed && parsed.schemaVersion === 2) return parsed;
    return null;
  } catch {
    return null;
  }
}

function extractDateKeysFromV1Keys(keys: string[], fallbackDateKey: string): string[] {
  const dateSet = new Set<string>([fallbackDateKey]);
  const dateSuffixRe = /(\d{4}-\d{2}-\d{2})$/;
  for (const key of keys) {
    const match = dateSuffixRe.exec(key);
    if (match) {
      dateSet.add(match[1]);
    }
  }
  return Array.from(dateSet).sort();
}

function readLocationFromV1(storage: Storage): PrayerLocationConfig {
  try {
    const raw = storage.getItem('dayflow_location_v1');
    if (raw) {
      const parsed = JSON.parse(raw) as PrayerLocationConfig;
      if (parsed && typeof parsed === 'object') {
        if (parsed.mode === 'city' && typeof parsed.cityId === 'string' && CITIES_BY_ID[parsed.cityId]) {
          return parsed;
        }
        if (
          parsed.mode === 'gps' &&
          typeof parsed.latitude === 'number' &&
          Number.isFinite(parsed.latitude) &&
          typeof parsed.longitude === 'number' &&
          Number.isFinite(parsed.longitude) &&
          typeof parsed.timeZone === 'string'
        ) {
          return parsed;
        }
      }
    }
    const legacyCity = storage.getItem('dayflow_city_v1');
    if (legacyCity && CITIES_BY_ID[legacyCity]) {
      return { mode: 'city', cityId: legacyCity };
    }
  } catch {
    // Fallback to Cairo
  }
  return { mode: 'city', cityId: 'cairo' };
}

function readCalcMethodFromV1(
  storage: Storage,
  defaultMethod: CalculationMethodId
): CalculationMethodId {
  const saved = storage.getItem('dayflow_calc_method_v1');
  if (
    saved === 'egypt' ||
    saved === 'mwl' ||
    saved === 'isna' ||
    saved === 'umm_al_qura' ||
    saved === 'karachi'
  ) {
    return saved;
  }
  return defaultMethod;
}

function readAsrMethodFromV1(storage: Storage): AsrJuristicMethod {
  return storage.getItem('dayflow_asr_method_v1') === 'hanafi' ? 'hanafi' : 'shafi';
}

function readReciterFromV1(storage: Storage): string {
  const saved = storage.getItem('dayflow_reciter_v1');
  return saved && QURAN_RECITERS.some((r) => r.id === saved) ? saved : DEFAULT_RECITER_ID;
}

function safeWriteMeta(storage: Storage, meta: MigrationMetaV2): void {
  try {
    storage.setItem(MIGRATION_META_KEY, JSON.stringify(meta));
  } catch {
    // Best-effort meta persistence
  }
}

export function runV1ToV2Migration(
  storage: Storage,
  options: {
    fallbackDateKey: string;
    nowMs?: number;
    tabId?: string;
    simulateFailureAfterBackup?: boolean;
    simulateWriteV2Failure?: boolean;
  }
): MigrationResult {
  const nowMs = options.nowMs ?? Date.now();
  const tabId = options.tabId ?? 'tab-migration';
  const existingMeta = readExistingMeta(storage);
  const existingV2Raw = storage.getItem(STORE_V2_KEY);

  // Idempotent short-circuit if v2 store is already valid and migration completed
  if (existingV2Raw && existingMeta?.status === 'completed') {
    try {
      const check = validateDayFlowStoreV2(JSON.parse(existingV2Raw));
      if (check.valid && check.hydrated) {
        return {
          ok: true,
          status: 'already_migrated',
          store: check.hydrated,
          meta: existingMeta,
          backupKey: existingMeta.backupKey,
          rolledBack: false,
        };
      }
    } catch {
      // Fall through to safe recovery/re-migration
    }
  }

  const v1Keys = discoverV1Keys(storage);

  // Fresh install (zero v1 keys and zero v2 store)
  if (v1Keys.length === 0 && !existingV2Raw) {
    const cleanStore = createEmptyStoreV2(options.fallbackDateKey, {
      tabId,
      nowMs,
    });
    const freshTasks = createInitialTasks(options.fallbackDateKey);
    for (const t of freshTasks) {
      const uTask: UnifiedTask = {
        ...t,
        origin: 'standalone',
        postponeCount: 0,
      };
      cleanStore.tasksById[uTask.id] = uTask;
      cleanStore.taskOrder.push(uTask.id);
    }

    const meta: MigrationMetaV2 = {
      schemaVersion: 2,
      status: 'completed',
      mode: 'fresh_install',
      startedAt: nowMs,
      completedAt: nowMs,
      migratedV1Keys: [],
      migratedTaskIdMap: {},
    };
    try {
      storage.setItem(STORE_V2_KEY, JSON.stringify(cleanStore));
      safeWriteMeta(storage, meta);
    } catch {
      // Return clean in-memory store even if storage is unavailable
    }
    return {
      ok: true,
      status: 'fresh_install',
      store: cleanStore,
      meta,
      rolledBack: false,
    };
  }

  // Step 1: Create and verify complete recoverable v1 backup BEFORE touching v2
  // Reuse verified existing backup if retrying an interrupted/failed migration
  let backupKey: string | undefined =
    existingMeta?.backupKey && verifyV1Backup(storage, existingMeta.backupKey)
      ? existingMeta.backupKey
      : undefined;
  let backupChecksum = existingMeta?.backupChecksum;

  if (!backupKey) {
    const backupRes = createAndVerifyV1Backup(storage, nowMs);
    if (!backupRes.ok || !backupRes.backupKey || !backupRes.checksum) {
      const failMeta: MigrationMetaV2 = {
        schemaVersion: 2,
        status: 'failed',
        startedAt: nowMs,
        migratedV1Keys: [],
        migratedTaskIdMap: {},
        lastError: backupRes.error ?? 'Backup creation failed',
      };
      safeWriteMeta(storage, failMeta);
      return {
        ok: false,
        status: 'rolled_back',
        store: createEmptyStoreV2(options.fallbackDateKey, { tabId, nowMs }),
        meta: failMeta,
        rolledBack: true,
        error: failMeta.lastError,
      };
    }
    backupKey = backupRes.backupKey;
    backupChecksum = backupRes.checksum;
  }

  const inProgressMeta: MigrationMetaV2 = {
    schemaVersion: 2,
    status: 'in_progress',
    startedAt: nowMs,
    backupKey,
    backupChecksum: backupChecksum ?? undefined,
    migratedV1Keys: [],
    migratedTaskIdMap: existingMeta?.migratedTaskIdMap ?? {},
  };
  safeWriteMeta(storage, inProgressMeta);

  const priorV2BackupRaw = existingV2Raw;

  try {
    if (options.simulateFailureAfterBackup) {
      throw new Error('Simulated mid-migration transformation failure');
    }

    // Step 2: Transform all discovered v1 data deterministically into v2 store
    const v2 = createEmptyStoreV2(options.fallbackDateKey, { tabId, nowMs });

    const location = readLocationFromV1(storage);
    const metaLoc = resolveLocationMeta(location);
    const calcMethod = readCalcMethodFromV1(storage, metaLoc.defaultMethodId);
    const asrMethod = readAsrMethodFromV1(storage);
    const notifSettings = loadPrayerNotificationSettings(storage);
    const profile = loadCompanionProfile(storage);
    const memory = loadCompanionMemory(storage);
    const reciterId = readReciterFromV1(storage);

    v2.preferences = {
      location,
      calcMethod,
      asrMethod,
      notifications: notifSettings,
      tone: profile.companionTone,
    };
    v2.quranAudio.reciterId = reciterId;
    v2.companionState.profile = profile;
    v2.companionState.memory = memory;

    // Memorized Asma
    try {
      const asmaRaw = storage.getItem('dayflow_memorized_asma_v1');
      if (asmaRaw) {
        const parsed = JSON.parse(asmaRaw);
        if (Array.isArray(parsed)) {
          v2.companionState.memorizedAsmaIds = Array.from(
            new Set(
              parsed.filter(
                (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 99
              )
            )
          );
        }
      }
    } catch {
      // Ignore malformed Asma list
    }

    // Tasbih global counts
    try {
      const tasbihRaw = storage.getItem('dayflow_tasbih_v1');
      if (tasbihRaw) {
        const parsed = JSON.parse(tasbihRaw);
        if (parsed && typeof parsed === 'object') {
          for (const [k, val] of Object.entries(parsed as Record<string, unknown>)) {
            if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
              v2.globalTasbihTotals[k] = Math.round(val);
            }
          }
        }
      }
    } catch {
      // Ignore malformed tasbih map
    }

    // Tasks (preserve existing ids idempotently; do NOT create duplicates on retry)
    const migratedTaskIdMap: Record<string, string> = {};
    const rawTasksStr = storage.getItem('dayflow_tasks_v1');
    if (rawTasksStr) {
      const parsedTasks = JSON.parse(rawTasksStr);
      const validTasks = migrateStoredTasks(parsedTasks, options.fallbackDateKey);
      for (const task of validTasks) {
        const stableId = task.id;
        migratedTaskIdMap[task.id] = stableId;
        v2.tasksById[stableId] = {
          ...task,
          id: stableId,
          origin: 'standalone',
          postponeCount: 0,
        };
        if (!v2.taskOrder.includes(stableId)) {
          v2.taskOrder.push(stableId);
        }
      }
    } else {
      const defaults = createInitialTasks(options.fallbackDateKey);
      for (const task of defaults) {
        v2.tasksById[task.id] = { ...task, origin: 'standalone', postponeCount: 0 };
        v2.taskOrder.push(task.id);
      }
    }

    // Date-keyed v1 logs (prayers, rawatib, daily worship, plans, dismissed, proposal decisions, alerted keys)
    const dateKeys = extractDateKeysFromV1Keys(v1Keys, options.fallbackDateKey);
    for (const dateKey of dateKeys) {
      const dayEntry = createDefaultDailyLogEntry(dateKey);

      const prayersRaw = storage.getItem(`dayflow_prayers_v1_${dateKey}`);
      if (prayersRaw) {
        try {
          const parsed = JSON.parse(prayersRaw) as Partial<Record<PrayerId, boolean>>;
          dayEntry.prayersCompleted = { ...createEmptyCompletedPrayers(), ...parsed };
        } catch {
          // Keep empty defaults
        }
      }

      const rawatibRaw = storage.getItem(`dayflow_rawatib_v1_${dateKey}`);
      let rawatibCompleted: Record<string, boolean> = {};
      if (rawatibRaw) {
        try {
          const parsed = JSON.parse(rawatibRaw);
          if (parsed && typeof parsed === 'object') {
            rawatibCompleted = parsed as Record<string, boolean>;
          }
        } catch {
          // Keep empty
        }
      }

      const worship = loadDailyWorshipProgress(dateKey, storage);
      dayEntry.optionalWorship = {
        ...worship,
        rawatibCompleted,
        duhaDone: false,
        witrDone: false,
        qiyamDone: false,
        tasbihByDhikr: dateKey === options.fallbackDateKey ? { ...v2.globalTasbihTotals } : {},
      };

      const dailyPlan = loadStoredDailyPlan(dateKey, storage);
      if (dailyPlan) {
        dayEntry.dailyPlan = dailyPlan;
      }

      dayEntry.dismissedCheckIns = loadDismissedCheckIns(dateKey, storage);
      dayEntry.proposalDecisions = loadProposalDecisions(dateKey, storage);
      dayEntry.alertedKeys = Array.from(loadPersistedAlertedKeys(dateKey, storage));

      v2.dailyLogs[dateKey] = dayEntry;
    }

    // Touch static/prefix references cleanly for audit log
    void COMPANION_STORAGE_KEYS;
    void DAILY_WORSHIP_STORAGE_PREFIX;
    void PRAYER_NOTIF_STORAGE_KEYS;

    // Step 3: Validate complete v2 store before writing
    const validation = validateDayFlowStoreV2(v2);
    if (!validation.valid || !validation.hydrated) {
      throw new Error(`v2 store validation failed: ${validation.errors.join(', ')}`);
    }

    if (options.simulateWriteV2Failure) {
      // Simulate storage write failure mid-commit (e.g. QuotaExceededError)
      throw new Error('QuotaExceededError: Simulated write failure during v2 commit');
    }

    storage.setItem(STORE_V2_KEY, JSON.stringify(validation.hydrated));

    // Read-back verification of committed v2 store
    const verifyRaw = storage.getItem(STORE_V2_KEY);
    if (!verifyRaw) {
      throw new Error('v2 store read-back verification returned null');
    }
    const verifyCheck = validateDayFlowStoreV2(JSON.parse(verifyRaw));
    if (!verifyCheck.valid || !verifyCheck.hydrated) {
      throw new Error(`v2 read-back validation failed: ${verifyCheck.errors.join(', ')}`);
    }

    const doneMeta: MigrationMetaV2 = {
      schemaVersion: 2,
      status: 'completed',
      mode: 'migrated_from_v1',
      startedAt: nowMs,
      completedAt: Date.now(),
      backupKey,
      backupChecksum: backupChecksum ?? undefined,
      migratedV1Keys: v1Keys,
      migratedTaskIdMap,
    };
    safeWriteMeta(storage, doneMeta);

    // Strictly NEVER delete or overwrite existing v1 keys!
    return {
      ok: true,
      status: 'migrated_from_v1',
      store: verifyCheck.hydrated,
      meta: doneMeta,
      backupKey,
      rolledBack: false,
    };
  } catch (err) {
    // Rollback any partial v2 state without touching v1 keys or backup
    try {
      if (priorV2BackupRaw) {
        storage.setItem(STORE_V2_KEY, priorV2BackupRaw);
      } else {
        storage.removeItem(STORE_V2_KEY);
      }
    } catch {
      // Best-effort rollback
    }

    const failMeta: MigrationMetaV2 = {
      schemaVersion: 2,
      status: 'failed',
      startedAt: nowMs,
      backupKey,
      backupChecksum: backupChecksum ?? undefined,
      migratedV1Keys: [],
      migratedTaskIdMap: existingMeta?.migratedTaskIdMap ?? {},
      lastError: err instanceof Error ? err.message : String(err),
    };
    safeWriteMeta(storage, failMeta);

    return {
      ok: false,
      status: 'rolled_back',
      store: createEmptyStoreV2(options.fallbackDateKey, { tabId, nowMs }),
      meta: failMeta,
      backupKey,
      rolledBack: true,
      error: failMeta.lastError,
    };
  }
}
