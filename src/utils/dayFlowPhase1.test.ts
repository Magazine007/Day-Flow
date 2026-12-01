import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStoreMutation,
  ConflictingStateTransitionError,
  getActiveTasksFromStore,
  OriginalSnapshotImmutableError,
  validateDayFlowStoreV2,
} from './dayFlowStore';
import {
  commitMutationSyncWithCas,
  commitMutationWithCrossTabLock,
  createStoreDispatchCoordinator,
  detectConcurrencyCapabilities,
  PersistenceFailureEvent,
  readValidatedStoreFromStorage,
} from './dayFlowConcurrency';
import {
  createAndVerifyV1Backup,
  discoverV1Keys,
  restoreFromV1Backup,
  runV1ToV2Migration,
  verifyV1Backup,
} from './dayFlowMigration';
import {
  AI_ARCHITECTURE_POLICY,
  createEmptyStoreV2,
  GoalPlan,
  MIGRATION_META_KEY,
  STORE_V2_KEY,
  UnifiedTask,
  WRITE_LOCK_KEY,
} from './dayFlowStoreTypes';
import {
  INTEGRITY_PROTECTION_DISCLOSURE,
  validateAndHydrateOriginalSnapshot,
} from './snapshotIntegrity';
import { createDefaultCompanionMemory, createDefaultCompanionProfile } from './companionProfile';
import { createDefaultPrayerNotificationSettings } from './prayerNotifications';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  public throwOnSetKey: string | null = null;
  public throwOnSetPredicate: ((key: string, value: string) => boolean) | null = null;
  public throwOnRemoveKey: string | null = null;

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }

  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    if (this.throwOnRemoveKey && key === this.throwOnRemoveKey) {
      throw new Error('Simulated removeItem failure during rollback');
    }
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.throwOnSetKey && key === this.throwOnSetKey) {
      throw new Error('QuotaExceededError: simulated write failure');
    }
    if (this.throwOnSetPredicate && this.throwOnSetPredicate(key, String(value))) {
      throw new Error('QuotaExceededError: simulated mid-loop write failure');
    }
    this.map.set(key, String(value));
  }

  snapshotEntries(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.map.entries()) {
      out[k] = v;
    }
    return out;
  }
}

function seedRealisticV1Storage(storage: MemoryStorage): Record<string, string> {
  const dateToday = '2026-11-29';
  const dateYesterday = '2026-11-28';

  const profile = createDefaultCompanionProfile();
  profile.wakeTime = '05:30';
  profile.sleepTime = '22:45';
  const memory = createDefaultCompanionMemory();
  memory.acceptedPlansCount = 4;

  const tasks = [
    {
      id: 'legacy-task-1',
      title: 'إنهاء تقرير المشروع',
      category: 'goal',
      targetTime: '10:00',
      priority: 'high',
      notes: 'مراجعة نهائية',
      completed: true,
      createdAt: 1700000000000,
      dueDate: dateToday,
    },
    {
      id: 'legacy-task-2',
      title: 'مراجعة سورة الكهف',
      category: 'prayer',
      targetTime: '16:30',
      priority: 'medium',
      notes: '',
      completed: false,
      createdAt: 1700000005000,
      dueDate: dateToday,
    },
  ];

  storage.setItem(
    'dayflow_location_v1',
    JSON.stringify({ mode: 'city', cityId: 'alexandria' })
  );
  storage.setItem('dayflow_city_v1', 'alexandria');
  storage.setItem('dayflow_calc_method_v1', 'egypt');
  storage.setItem('dayflow_asr_method_v1', 'hanafi');
  storage.setItem('dayflow_reciter_v1', 'Husary_128kbps');
  storage.setItem('dayflow_tasks_v1', JSON.stringify(tasks));
  storage.setItem('dayflow_tasbih_v1', JSON.stringify({ subhanallah: 66, alhamdulillah: 33 }));
  storage.setItem('dayflow_memorized_asma_v1', JSON.stringify([1, 2, 14, 99]));
  storage.setItem('dayflow_companion_profile_v1', JSON.stringify(profile));
  storage.setItem('dayflow_companion_memory_v1', JSON.stringify(memory));
  storage.setItem(
    'dayflow_prayer_notif_settings_v1',
    JSON.stringify({ ...createDefaultPrayerNotificationSettings(), preReminderMinutes: 10 })
  );
  storage.setItem(
    `dayflow_prayers_v1_${dateToday}`,
    JSON.stringify({ fajr: true, dhuhr: true, asr: false, maghrib: false, isha: false })
  );
  storage.setItem(
    `dayflow_prayers_v1_${dateYesterday}`,
    JSON.stringify({ fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true })
  );
  storage.setItem(`dayflow_rawatib_v1_${dateToday}`, JSON.stringify({ 'fajr-before': true }));
  storage.setItem(
    `dayflow_daily_worship_v1_${dateToday}`,
    JSON.stringify({
      quranWirdDone: true,
      quranPagesRead: 4,
      quranHifzDone: false,
      quranReviewDone: true,
      morningAzkarDone: true,
      eveningAzkarDone: false,
      restBreakTaken: true,
    })
  );
  storage.setItem(
    `dayflow_companion_dismissed_v1_${dateToday}`,
    JSON.stringify(['prompt-prayer-fajr'])
  );
  storage.setItem(
    `dayflow_companion_proposal_decisions_v1_${dateToday}`,
    JSON.stringify({ 'prop-1': { decision: 'accepted', editedTime: '18:00' } })
  );
  storage.setItem(`dayflow_alerted_keys_v1_${dateToday}`, JSON.stringify(['fajr-entry']));

  return storage.snapshotEntries();
}

test('v1 -> v2 migration creates verified backup, preserves 100% of v1 data, and leaves all v1 keys untouched', () => {
  const storage = new MemoryStorage();
  const originalV1Snapshot = seedRealisticV1Storage(storage);

  const res = runV1ToV2Migration(storage, {
    fallbackDateKey: '2026-11-29',
    nowMs: 1700001000000,
    tabId: 'tab-mig',
  });

  assert.equal(res.ok, true);
  assert.equal(res.status, 'migrated_from_v1');
  assert.equal(res.rolledBack, false);
  assert.ok(res.backupKey);
  assert.equal(verifyV1Backup(storage, res.backupKey!), true);

  // Verify every single v1 key remains completely intact and unmodified
  for (const [k, rawVal] of Object.entries(originalV1Snapshot)) {
    assert.equal(storage.getItem(k), rawVal, `v1 key ${k} must not be deleted or modified`);
  }

  // Verify v2 data accuracy
  const hydrated = readValidatedStoreFromStorage(storage);
  assert.ok(hydrated);
  const activeTasks = getActiveTasksFromStore(hydrated!);
  assert.equal(activeTasks.length, 2);
  assert.equal(activeTasks[0].title, 'إنهاء تقرير المشروع');
  assert.equal(activeTasks[0].origin, 'standalone');

  assert.equal(hydrated!.preferences.location.mode, 'city');
  assert.equal(hydrated!.preferences.asrMethod, 'hanafi');
  assert.equal(hydrated!.quranAudio.reciterId, 'Husary_128kbps');
  assert.equal(hydrated!.globalTasbihTotals.subhanallah, 66);
  assert.deepEqual(hydrated!.companionState.memorizedAsmaIds, [1, 2, 14, 99]);
  assert.equal(hydrated!.dailyLogs['2026-11-29'].prayersCompleted.fajr, true);
  assert.equal(hydrated!.dailyLogs['2026-11-29'].prayersCompleted.asr, false);
  assert.equal(hydrated!.dailyLogs['2026-11-28'].prayersCompleted.isha, true);
  assert.equal(hydrated!.dailyLogs['2026-11-29'].optionalWorship.quranPagesRead, 4);
  assert.equal(hydrated!.dailyLogs['2026-11-29'].optionalWorship.rawatibCompleted['fajr-before'], true);
});

test('v1 -> v2 migration is idempotent on repeat and retry after partial failure', () => {
  const storage = new MemoryStorage();
  seedRealisticV1Storage(storage);

  // First run fails mid-commit
  const failRes = runV1ToV2Migration(storage, {
    fallbackDateKey: '2026-11-29',
    nowMs: 1700002000000,
    simulateWriteV2Failure: true,
  });
  assert.equal(failRes.ok, false);
  assert.equal(failRes.status, 'rolled_back');
  assert.equal(failRes.rolledBack, true);
  assert.equal(storage.getItem(STORE_V2_KEY), null);
  assert.ok(failRes.backupKey);
  assert.equal(verifyV1Backup(storage, failRes.backupKey!), true);

  const metaAfterFail = JSON.parse(storage.getItem(MIGRATION_META_KEY)!);
  assert.equal(metaAfterFail.status, 'failed');

  // Retry succeeds cleanly without duplicating tasks or backups
  const retryRes = runV1ToV2Migration(storage, {
    fallbackDateKey: '2026-11-29',
    nowMs: 1700002005000,
  });
  assert.equal(retryRes.ok, true);
  assert.equal(retryRes.status, 'migrated_from_v1');
  assert.equal(retryRes.backupKey, failRes.backupKey);
  assert.equal(getActiveTasksFromStore(retryRes.store).length, 2);

  // Calling again short-circuits cleanly
  const thirdRes = runV1ToV2Migration(storage, {
    fallbackDateKey: '2026-11-29',
    nowMs: 1700002010000,
  });
  assert.equal(thirdRes.ok, true);
  assert.equal(thirdRes.status, 'already_migrated');
  assert.equal(getActiveTasksFromStore(thirdRes.store).length, 2);
});

test('migration rollback restores prior valid v2 store if write fails, and v1 backup restore works verbatim', () => {
  const storage = new MemoryStorage();
  const originalV1 = seedRealisticV1Storage(storage);

  const backupCheck = createAndVerifyV1Backup(storage, 1700003000000);
  assert.equal(backupCheck.ok, true);
  assert.equal(backupCheck.keyCount, discoverV1Keys(storage).length);

  // Simulate QuotaExceededError when writing STORE_V2_KEY
  storage.throwOnSetKey = STORE_V2_KEY;
  const res = runV1ToV2Migration(storage, {
    fallbackDateKey: '2026-11-29',
    nowMs: 1700003001000,
  });
  storage.throwOnSetKey = null;

  assert.equal(res.ok, false);
  assert.equal(res.rolledBack, true);
  assert.equal(storage.getItem(STORE_V2_KEY), null);

  // Even if v1 keys were cleared externally afterwards, restoreFromV1Backup restores them verbatim
  for (const k of Object.keys(originalV1)) {
    storage.removeItem(k);
  }
  const restored = restoreFromV1Backup(storage, backupCheck.backupKey!);
  assert.equal(restored.ok, true);
  for (const [k, v] of Object.entries(originalV1)) {
    assert.equal(storage.getItem(k), v);
  }
});

test('approved OriginalPlanSnapshot is deeply immutable after hydration, blocks mutations, and detects corruption', () => {
  const base = createEmptyStoreV2('2026-11-29', { tabId: 'tab-1', nowMs: 1000 });
  const goal: GoalPlan = {
    id: 'goal-1',
    title: 'إطلاق تطبيق تجريبي خلال أسبوعين',
    description: 'هدف عملي محدد بجدول زمني',
    domainId: 'software',
    deadline: '2026-12-15',
    priority: 'high',
    escalationLevel: 'repeated',
    status: 'draft',
    createdAt: 1000,
    phases: [
      {
        id: 'ph-1',
        title: 'المرحلة الأولى: النواة',
        order: 1,
        milestones: [
          {
            id: 'ms-1',
            title: 'اعتماد التصميم',
            order: 1,
            targetDate: '2026-12-05',
            dependencyIds: [],
            completed: false,
          },
        ],
      },
    ],
    risks: ['ضيق الوقت'],
    assumptions: ['ساعتان يومياً'],
    references: [],
  };
  const planTasks: UnifiedTask[] = [
    {
      id: 'gtask-1',
      title: 'إعداد البنية الأساسية',
      category: 'goal',
      targetTime: '18:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1000,
      dueDate: '2026-11-30',
      durationMinutes: 60,
      origin: 'original_plan',
      goalId: 'goal-1',
      milestoneId: 'ms-1',
      postponeCount: 0,
    },
  ];

  const afterApprove = applyStoreMutation(base, {
    type: 'APPROVE_GOAL_PLAN',
    goal,
    tasks: planTasks,
    dateKey: '2026-11-29',
    nowMs: 2000,
  });

  // Persist & hydrate via JSON roundtrip
  const serialized = JSON.stringify(afterApprove);
  const check = validateDayFlowStoreV2(JSON.parse(serialized));
  assert.equal(check.valid, true);
  const hydrated = check.hydrated!;
  const snap = hydrated.originalPlanSnapshots['goal-1'];
  assert.ok(snap);
  assert.equal(snap.integrityKind, INTEGRITY_PROTECTION_DISCLOSURE.kind);

  // 1. Direct nested in-memory mutation after hydration MUST throw TypeError (deepFreeze)
  assert.throws(() => {
    (snap as unknown as { title: string }).title = 'tampered';
  }, TypeError);
  assert.throws(() => {
    (snap.phases[0] as { title: string }).title = 'tampered-phase';
  }, TypeError);
  assert.throws(() => {
    (snap.originalTasks[0] as { dueDate: string }).dueDate = '2099-01-01';
  }, TypeError);

  // 2. Store action guard rejects any attempt to modify or re-approve existing original snapshot
  assert.throws(() => {
    applyStoreMutation(hydrated, {
      type: 'ATTEMPT_MUTATE_ORIGINAL_SNAPSHOT',
      goalId: 'goal-1',
      nowMs: 3000,
    });
  }, OriginalSnapshotImmutableError);

  assert.throws(() => {
    applyStoreMutation(hydrated, {
      type: 'APPROVE_GOAL_PLAN',
      goal,
      tasks: planTasks,
      dateKey: '2026-11-29',
      nowMs: 3000,
    });
  }, OriginalSnapshotImmutableError);

  // 3. Deferring or deleting a live task leaves OriginalPlanSnapshot intact & appends executionHistory
  const afterDefer = applyStoreMutation(hydrated, {
    type: 'DEFER_TASK_TO_DATE',
    taskId: 'gtask-1',
    nextDateKey: '2026-12-01',
    originalDueDateKey: '2026-11-30',
    nowMs: 4000,
  });
  assert.equal(afterDefer.originalPlanSnapshots['goal-1'].originalTasks[0].dueDate, '2026-11-30');
  assert.equal(afterDefer.executionHistory.length, 2);
  assert.equal(afterDefer.executionHistory[0].eventType, 'goal_approved');
  assert.equal(afterDefer.executionHistory[1].eventType, 'task_postponed');

  // 4. Storage corruption in persisted snapshot is detected on hydration load
  const corruptedParsed = JSON.parse(serialized);
  corruptedParsed.originalPlanSnapshots['goal-1'].originalTasks[0].title = 'عنوان معدّل خلسة';
  const corruptedHydration = validateDayFlowStoreV2(corruptedParsed);
  assert.equal(corruptedHydration.valid, false);
  assert.equal(corruptedHydration.hydrated, null);

  const singleSnapCheck = validateAndHydrateOriginalSnapshot(
    corruptedParsed.originalPlanSnapshots['goal-1']
  );
  assert.equal(singleSnapCheck.valid, false);
});

test('cross-tab concurrent writes via CAS rebase preserve all committed user data without Web Locks', () => {
  const storage = new MemoryStorage();
  const initial = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  const seeded = applyStoreMutation(initial, {
    type: 'ADD_TASK',
    dateKey: '2026-11-29',
    nowMs: 1001,
    task: {
      id: 'task-a',
      title: 'مهمة التبويب الأول',
      category: 'general',
      targetTime: '09:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1001,
      dueDate: '2026-11-29',
      origin: 'standalone',
      postponeCount: 0,
    },
  });
  storage.setItem(STORE_V2_KEY, JSON.stringify(seeded));

  // Both Tab A and Tab B hydrate at the exact same stale revision
  const tabAView = readValidatedStoreFromStorage(storage)!;
  const tabBView = readValidatedStoreFromStorage(storage)!;
  assert.equal(tabAView.revision, tabBView.revision);

  // Tab A commits: toggles task-a completed + increments subhanallah (+1)
  const commitA1 = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: tabAView.revision,
    fallbackStore: tabAView,
    mutation: {
      type: 'TOGGLE_TASK_COMPLETED',
      taskId: 'task-a',
      dateKey: '2026-11-29',
      nowMs: 2000,
    },
  });
  assert.equal(commitA1.ok, true);
  assert.equal(commitA1.lockMechanism, 'storage_lease_cas');

  const commitA2 = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: commitA1.store.revision,
    fallbackStore: commitA1.store,
    mutation: {
      type: 'INCREMENT_TASBIH',
      dateKey: '2026-11-29',
      dhikrId: 'subhanallah',
      delta: 1,
      nowMs: 2005,
    },
  });
  assert.equal(commitA2.ok, true);

  // Tab B still holds stale revision from initial read and writes concurrently:
  // 1) Adds task-b, 2) Increments subhanallah (+1), 3) Confirms Fajr prayer
  const commitB1 = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: tabBView.revision, // STALE!
    fallbackStore: tabBView,
    mutation: {
      type: 'ADD_TASK',
      dateKey: '2026-11-29',
      nowMs: 2010,
      task: {
        id: 'task-b',
        title: 'مهمة التبويب الثاني',
        category: 'goal',
        targetTime: '14:00',
        priority: 'medium',
        notes: '',
        completed: false,
        createdAt: 2010,
        dueDate: '2026-11-29',
        origin: 'standalone',
        postponeCount: 0,
      },
    },
  });
  assert.equal(commitB1.ok, true);
  assert.equal(commitB1.rebased, true);

  const commitB2 = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: tabBView.revision, // Still simulating stale view!
    fallbackStore: tabBView,
    mutation: {
      type: 'INCREMENT_TASBIH',
      dateKey: '2026-11-29',
      dhikrId: 'subhanallah',
      delta: 1,
      nowMs: 2015,
    },
  });
  assert.equal(commitB2.ok, true);
  assert.equal(commitB2.rebased, true);

  // Simulate mid-read-commit race condition on Tab B confirming Fajr while Tab A toggles Dhuhr
  let interleavedOnce = false;
  const commitB3 = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: commitB2.store.revision,
    fallbackStore: commitB2.store,
    mutation: {
      type: 'SET_PRAYER_COMPLETED',
      dateKey: '2026-11-29',
      prayerId: 'fajr',
      completed: true,
      nowMs: 2025,
    },
    simulateInterleavedWriteAfterRead: () => {
      if (interleavedOnce) return;
      interleavedOnce = true;
      const latest = readValidatedStoreFromStorage(storage)!;
      const raced = applyStoreMutation(
        latest,
        {
          type: 'SET_PRAYER_COMPLETED',
          dateKey: '2026-11-29',
          prayerId: 'dhuhr',
          completed: true,
          nowMs: 2022,
        },
        { writerTabId: 'tab-A-raced' }
      );
      storage.setItem(
        STORE_V2_KEY,
        JSON.stringify({ ...raced, revision: latest.revision + 1 })
      );
    },
  });
  assert.equal(commitB3.ok, true);
  assert.equal(commitB3.rebased, true);
  assert.ok(commitB3.conflictAttempts >= 2);

  // Verify ALL concurrent updates from BOTH tabs survived cleanly with zero silent loss
  const finalStore = readValidatedStoreFromStorage(storage)!;
  assert.equal(finalStore.tasksById['task-a'].completed, true);
  assert.ok(finalStore.tasksById['task-b']);
  assert.equal(finalStore.globalTasbihTotals.subhanallah, 2);
  assert.equal(finalStore.dailyLogs['2026-11-29'].prayersCompleted.fajr, true);
  assert.equal(finalStore.dailyLogs['2026-11-29'].prayersCompleted.dhuhr, true);

  // Verify executionHistory is strictly monotonic and contains all events
  for (let i = 1; i < finalStore.executionHistory.length; i += 1) {
    assert.ok(finalStore.executionHistory[i].seq > finalStore.executionHistory[i - 1].seq);
  }
  assert.equal(finalStore.executionHistory.length, 5);
});

test('fresh install initializes cleanly without pre-completed prayers and enforces Phase 1 AI policy guards', () => {
  const storage = new MemoryStorage();
  const res = runV1ToV2Migration(storage, {
    fallbackDateKey: '2026-11-29',
    nowMs: 5000,
  });

  assert.equal(res.ok, true);
  assert.equal(res.status, 'fresh_install');
  const prayers = res.store.dailyLogs['2026-11-29'].prayersCompleted;
  assert.equal(Object.values(prayers).some(Boolean), false);
  assert.equal(res.store.companionState.aiConsentGranted, false);

  assert.equal(AI_ARCHITECTURE_POLICY.aiEnabledInCurrentPhase, false);
  assert.equal(AI_ARCHITECTURE_POLICY.anonymousSessionIsNotUserIdentity, true);
  assert.equal(AI_ARCHITECTURE_POLICY.freeTierSuitableForCommercial, false);
  assert.equal(AI_ARCHITECTURE_POLICY.models.complexReasoningDisabled.enabledByDefault, false);
});

test('final-retry lease contention never causes an unlocked write and leaves persisted state unchanged', () => {
  const storage = new MemoryStorage();
  const initial = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  const initialRaw = JSON.stringify(initial);
  storage.setItem(STORE_V2_KEY, initialRaw);

  let fakeNow = 10_000;
  // Another tab holds an active, non-expired cooperative lease
  storage.setItem(
    WRITE_LOCK_KEY,
    JSON.stringify({
      ownerTabId: 'tab-other',
      leaseToken: 'other-tok-1',
      acquiredAtMs: fakeNow,
      expiresAtMs: fakeNow + 1500,
    })
  );

  const res = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-contender',
    expectedRevision: initial.revision,
    fallbackStore: initial,
    maxAttempts: 4,
    nowProvider: () => fakeNow,
    mutation: {
      type: 'INCREMENT_TASBIH',
      dateKey: '2026-11-29',
      dhikrId: 'subhanallah',
      delta: 1,
      nowMs: 2000,
    },
  });

  assert.equal(res.ok, false);
  assert.equal(res.code, 'LOCK_CONTENTION');
  assert.equal(res.conflictAttempts, 4);
  // Persisted store MUST remain completely untouched (byte-for-byte identical)
  assert.equal(storage.getItem(STORE_V2_KEY), initialRaw);
  // Other tab's lease must NOT have been removed
  const activeLease = JSON.parse(storage.getItem(WRITE_LOCK_KEY)!);
  assert.equal(activeLease.ownerTabId, 'tab-other');
});

test('lease expiration before write aborts commit without overwriting newer persisted state', () => {
  const storage = new MemoryStorage();
  const initial = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  storage.setItem(STORE_V2_KEY, JSON.stringify(initial));

  let fakeNow = 20_000;
  const res = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-stalled',
    expectedRevision: initial.revision,
    fallbackStore: initial,
    maxAttempts: 2,
    leaseTtlMs: 1500,
    nowProvider: () => fakeNow,
    simulateLeaseExpiryBeforeWrite: () => {
      // Simulate stalled tab waking up after TTL elapsed and Tab B already advancing revision
      fakeNow += 2000;
      const newer = applyStoreMutation(
        initial,
        {
          type: 'SET_PRAYER_COMPLETED',
          dateKey: '2026-11-29',
          prayerId: 'fajr',
          completed: true,
          nowMs: 22_000,
        },
        { writerTabId: 'tab-B' }
      );
      storage.setItem(STORE_V2_KEY, JSON.stringify({ ...newer, revision: initial.revision + 1 }));
    },
    mutation: {
      type: 'INCREMENT_TASBIH',
      dateKey: '2026-11-29',
      dhikrId: 'alhamdulillah',
      delta: 5,
      nowMs: 20_000,
    },
  });

  // Fails cleanly because every attempt hit expired lease + newer revision
  assert.equal(res.ok, false);
  assert.equal(res.code, 'LEASE_EXPIRED');
  const persisted = readValidatedStoreFromStorage(storage)!;
  assert.equal(persisted.revision, initial.revision + 1);
  assert.equal(persisted.dailyLogs['2026-11-29'].prayersCompleted.fajr, true);
  assert.equal(persisted.globalTasbihTotals.alhamdulillah ?? 0, 0);
});

test('Web Locks SecurityError and file:// origin safely fall back without unhandled rejections', async () => {
  const fileCaps = detectConcurrencyCapabilities({ protocol: 'file:' });
  assert.equal(fileCaps.isFileOrigin, true);
  assert.equal(fileCaps.hasWebLocks, false);
  assert.equal(fileCaps.hasBroadcastChannel, false);
  assert.equal(fileCaps.fallbackGuarantee, 'cooperative_best_effort_non_atomic');

  const storage = new MemoryStorage();
  const initial = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  storage.setItem(STORE_V2_KEY, JSON.stringify(initial));

  const securityErr = Object.assign(new Error('SecurityError: opaque origin cannot use Web Locks'), {
    name: 'SecurityError',
  });

  // 1. Web Locks rejects with SecurityError -> cleanly falls back to cooperative localStorage lock
  const res = await commitMutationWithCrossTabLock({
    storage,
    tabId: 'tab-sec',
    expectedRevision: initial.revision,
    fallbackStore: initial,
    protocolOverride: 'https:',
    locksOverride: {
      request: () => Promise.reject(securityErr),
    },
    mutation: {
      type: 'INCREMENT_TASBIH',
      dateKey: '2026-11-29',
      dhikrId: 'allahuakbar',
      delta: 3,
      nowMs: 2000,
    },
  });

  assert.equal(res.ok, true);
  assert.equal(res.lockMechanism, 'storage_lease_cas');
  assert.equal(res.store.globalTasbihTotals.allahuakbar, 3);

  // 2. When Web Locks rejects AND cooperative lease is also contended -> resolves { ok: false }, never rejects
  const now = Date.now();
  storage.setItem(
    WRITE_LOCK_KEY,
    JSON.stringify({
      ownerTabId: 'tab-blocker',
      leaseToken: 'blk-1',
      acquiredAtMs: now,
      expiresAtMs: now + 5000,
    })
  );

  const failRes = await commitMutationWithCrossTabLock({
    storage,
    tabId: 'tab-sec-2',
    expectedRevision: res.store.revision,
    fallbackStore: res.store,
    protocolOverride: 'https:',
    locksOverride: {
      request: () => Promise.reject(securityErr),
    },
    mutation: {
      type: 'INCREMENT_TASBIH',
      dateKey: '2026-11-29',
      dhikrId: 'allahuakbar',
      delta: 7,
      nowMs: 3000,
    },
  });

  assert.equal(failRes.ok, false);
  assert.equal(failRes.code, 'LOCK_CONTENTION');
  assert.equal(readValidatedStoreFromStorage(storage)!.globalTasbihTotals.allahuakbar, 3);
});

test('failed persistence restores React-facing state to latest persisted revision and prevents overlapping obsolete rollback', async () => {
  const storage = new MemoryStorage();
  const initial = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  storage.setItem(STORE_V2_KEY, JSON.stringify(initial));

  let uiState = initial;
  const failures: PersistenceFailureEvent[] = [];

  // Part A: { ok: false } and rejected Promise restore latest persisted revision
  const coordA = createStoreDispatchCoordinator({
    storage,
    tabId: 'tab-ui',
    getCurrentStore: () => uiState,
    applyState: (next) => {
      uiState = next;
    },
    onPersistenceFailure: (ev) => failures.push(ev),
    commitFn: async () => Promise.reject(new Error('Simulated unexpected lock rejection')),
  });

  const failedCommit = await coordA.dispatch({
    type: 'INCREMENT_TASBIH',
    dateKey: '2026-11-29',
    dhikrId: 'subhanallah',
    delta: 9,
    nowMs: 2000,
  });

  assert.equal(failedCommit.ok, false);
  assert.equal(uiState.globalTasbihTotals.subhanallah ?? 0, 0);
  assert.equal(uiState.revision, initial.revision);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].restoredFromPersisted, true);
  assert.equal(failures[0].persistedUnreadable, false);

  // Part B: Overlapping commits: commit #1 fails AFTER commit #2 succeeded -> UI MUST keep commit #2
  let uiStateB = initial;
  const failuresB: PersistenceFailureEvent[] = [];
  let resolveCommit1!: (res: Awaited<ReturnType<typeof commitMutationWithCrossTabLock>>) => void;

  const coordB = createStoreDispatchCoordinator({
    storage,
    tabId: 'tab-ui-overlap',
    getCurrentStore: () => uiStateB,
    applyState: (next) => {
      uiStateB = next;
    },
    onPersistenceFailure: (ev) => failuresB.push(ev),
    commitFn: async (p) => {
      if (p.mutation.type === 'INCREMENT_TASBIH') {
        return new Promise((resolve) => {
          resolveCommit1 = resolve;
        });
      }
      return commitMutationWithCrossTabLock(p);
    },
  });

  const p1 = coordB.dispatch({
    type: 'INCREMENT_TASBIH',
    dateKey: '2026-11-29',
    dhikrId: 'subhanallah',
    delta: 5,
    nowMs: 3000,
  });
  const p2 = coordB.dispatch({
    type: 'SET_PRAYER_COMPLETED',
    dateKey: '2026-11-29',
    prayerId: 'dhuhr',
    completed: true,
    nowMs: 3001,
  });

  // Allow queued commitFn for p1 to enter before resolving commit #1 as failed
  await new Promise((r) => setTimeout(r, 0));
  resolveCommit1({
    ok: false,
    code: 'LOCK_CONTENTION',
    store: initial,
    rebased: false,
    conflictAttempts: 4,
    lockMechanism: 'storage_lease_cas',
    error: 'Simulated contention on commit 1',
  });

  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, false);
  assert.equal(r2.ok, true);
  assert.equal(uiStateB.dailyLogs['2026-11-29'].prayersCompleted.dhuhr, true);
  assert.equal(uiStateB.revision, initial.revision + 1);
  assert.equal(failuresB.length, 1);

  // Part C: Unreadable/corrupted persisted storage reports persistedUnreadable explicitly
  storage.setItem(STORE_V2_KEY, '{corrupted-json');
  const coordC = createStoreDispatchCoordinator({
    storage,
    tabId: 'tab-corrupt',
    getCurrentStore: () => uiStateB,
    applyState: (next) => {
      uiStateB = next;
    },
    onPersistenceFailure: (ev) => failuresB.push(ev),
  });
  const corruptRes = await coordC.dispatch({
    type: 'INCREMENT_TASBIH',
    dateKey: '2026-11-29',
    dhikrId: 'istighfar',
    delta: 1,
    nowMs: 4000,
  });
  assert.equal(corruptRes.ok, false);
  assert.equal(corruptRes.code, 'CORRUPTED_PERSISTED_STORE');
  assert.equal(failuresB[failuresB.length - 1].persistedUnreadable, true);
  // Optimistic increment was reverted back to last known valid state
  assert.equal(uiStateB.globalTasbihTotals.istighfar ?? 0, 0);
});

test('concurrent profile and memory field patches preserve independent field updates across tabs', () => {
  const storage = new MemoryStorage();
  const initial = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  storage.setItem(STORE_V2_KEY, JSON.stringify(initial));

  const staleRev = initial.revision;

  // Tab A updates wakeTime + reminder snooze + deferCountDelta +1
  const profA = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: staleRev,
    fallbackStore: initial,
    mutation: {
      type: 'UPDATE_PROFILE',
      patch: {
        wakeTime: '04:45',
        reminderPrefs: { snoozedUntilMs: 9_999_999 },
      },
      nowMs: 2000,
    },
  });
  assert.equal(profA.ok, true);

  const memA = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: profA.store.revision,
    fallbackStore: profA.store,
    mutation: {
      type: 'UPDATE_MEMORY',
      patch: { deferCountDelta: 2, slotScoreDeltas: { morning: 1 } },
      nowMs: 2005,
    },
  });
  assert.equal(memA.ok, true);

  // Tab B (from stale initial revision) updates sleepTime + companionTone + worshipGoals + acceptedPlansCountDelta +1
  const profB = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: staleRev,
    fallbackStore: initial,
    mutation: {
      type: 'UPDATE_PROFILE',
      patch: {
        sleepTime: '22:30',
        companionTone: 'firm',
        worshipGoals: { dailyQuranPages: 5 },
      },
      nowMs: 2010,
    },
  });
  assert.equal(profB.ok, true);
  assert.equal(profB.rebased, true);

  const memB = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: staleRev,
    fallbackStore: initial,
    mutation: {
      type: 'UPDATE_MEMORY',
      patch: { acceptedPlansCountDelta: 1, slotScoreDeltas: { morning: 2 }, lastCircumstance: 'busy' },
      nowMs: 2015,
    },
  });
  assert.equal(memB.ok, true);
  assert.equal(memB.rebased, true);

  const persisted = readValidatedStoreFromStorage(storage)!;
  assert.equal(persisted.companionState.profile.wakeTime, '04:45');
  assert.equal(persisted.companionState.profile.sleepTime, '22:30');
  assert.equal(persisted.companionState.profile.companionTone, 'firm');
  assert.equal(persisted.companionState.profile.reminderPrefs.snoozedUntilMs, 9_999_999);
  assert.equal(persisted.companionState.profile.worshipGoals.dailyQuranPages, 5);
  assert.equal(persisted.companionState.memory.deferCount, 2);
  assert.equal(persisted.companionState.memory.acceptedPlansCount, 1);
  assert.equal(persisted.companionState.memory.slotScores.morning, 2 + 1 + 2);
  assert.equal(persisted.companionState.memory.lastCircumstance, 'busy');
});

test('explicit task completion updates never reverse another tab update and conflicting transitions fail explicitly', () => {
  const storage = new MemoryStorage();
  const base = createEmptyStoreV2('2026-11-29', { tabId: 'tab-init', nowMs: 1000 });
  const seeded = applyStoreMutation(base, {
    type: 'ADD_TASK',
    dateKey: '2026-11-29',
    nowMs: 1001,
    task: {
      id: 'task-explicit-1',
      title: 'مراجعة الخطة',
      category: 'goal',
      targetTime: '11:00',
      priority: 'high',
      notes: '',
      completed: false,
      createdAt: 1001,
      dueDate: '2026-11-29',
      origin: 'standalone',
      postponeCount: 0,
    },
  });
  storage.setItem(STORE_V2_KEY, JSON.stringify(seeded));

  const staleRev = seeded.revision;

  // Tab A explicitly sets task completed = true
  const resA = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: staleRev,
    fallbackStore: seeded,
    mutation: {
      type: 'TOGGLE_TASK_COMPLETED',
      taskId: 'task-explicit-1',
      dateKey: '2026-11-29',
      completed: true,
      nowMs: 2000,
    },
  });
  assert.equal(resA.ok, true);
  assert.equal(resA.store.tasksById['task-explicit-1'].completed, true);

  // Tab B (stale UI also intending completed = true) rebases cleanly without reversing to false
  const resB = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: staleRev,
    fallbackStore: seeded,
    mutation: {
      type: 'TOGGLE_TASK_COMPLETED',
      taskId: 'task-explicit-1',
      dateKey: '2026-11-29',
      completed: true,
      nowMs: 2010,
    },
  });
  assert.equal(resB.ok, true);
  assert.equal(resB.store.tasksById['task-explicit-1'].completed, true);

  // Conflicting transition 1: setting inProgress on an already completed task MUST reject
  assert.throws(() => {
    applyStoreMutation(resB.store, {
      type: 'TOGGLE_TASK_IN_PROGRESS',
      taskId: 'task-explicit-1',
      inProgress: true,
      nowMs: 2020,
    });
  }, ConflictingStateTransitionError);

  const conflictRes = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: resB.store.revision,
    fallbackStore: resB.store,
    mutation: {
      type: 'TOGGLE_TASK_IN_PROGRESS',
      taskId: 'task-explicit-1',
      inProgress: true,
      nowMs: 2020,
    },
  });
  assert.equal(conflictRes.ok, false);
  assert.equal(conflictRes.code, 'CONFLICTING_STATE_TRANSITION');
  assert.equal(readValidatedStoreFromStorage(storage)!.revision, resB.store.revision);

  // Conflicting transition 2: deleting task in Tab A, then Tab B tries to complete it -> explicit failure
  const delRes = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: resB.store.revision,
    fallbackStore: resB.store,
    mutation: {
      type: 'DELETE_TASK',
      taskId: 'task-explicit-1',
      dateKey: '2026-11-29',
      nowMs: 2030,
    },
  });
  assert.equal(delRes.ok, true);

  const postDeleteToggle = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: resB.store.revision,
    fallbackStore: resB.store,
    mutation: {
      type: 'TOGGLE_TASK_COMPLETED',
      taskId: 'task-explicit-1',
      dateKey: '2026-11-29',
      completed: true,
      nowMs: 2040,
    },
  });
  assert.equal(postDeleteToggle.ok, false);
  assert.equal(postDeleteToggle.code, 'CONFLICTING_STATE_TRANSITION');

  // Conflicting transition 3: applying an unapproved/rejected recovery plan fails explicitly
  const recPropose = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-A',
    expectedRevision: delRes.store.revision,
    fallbackStore: delRes.store,
    mutation: {
      type: 'PROPOSE_RECOVERY_PLAN',
      dateKey: '2026-11-29',
      nowMs: 2050,
      recoveryPlan: {
        id: 'rec-conflict-1',
        goalId: 'goal-1',
        status: 'proposed',
        createdAt: 2050,
        triggerReason: 'مهام متأخرة',
        proposedTasks: [],
        proposedReschedules: [],
      },
    },
  });
  assert.equal(recPropose.ok, true);

  const badApply = commitMutationSyncWithCas({
    storage,
    tabId: 'tab-B',
    expectedRevision: recPropose.store.revision,
    fallbackStore: recPropose.store,
    mutation: {
      type: 'APPLY_RECOVERY_PLAN',
      recoveryPlanId: 'rec-conflict-1',
      dateKey: '2026-11-29',
      nowMs: 2060,
    },
  });
  assert.equal(badApply.ok, false);
  assert.equal(badApply.code, 'CONFLICTING_STATE_TRANSITION');
});

test('mid-restore QuotaExceededError rolls back every previously written key including nonexistent keys', () => {
  const storage = new MemoryStorage();
  const originalV1 = seedRealisticV1Storage(storage);

  const backupRes = createAndVerifyV1Backup(storage, 1700009000000);
  assert.equal(backupRes.ok, true);
  assert.ok(backupRes.backupKey);

  // Modify two existing v1 keys and delete one v1 key (so pre-restore state has a mix of modified & missing keys)
  const keys = Object.keys(originalV1).sort();
  assert.ok(keys.length >= 5);
  const existingModifiedKey = keys[0];
  const previouslyMissingKey = keys[1];
  const failingKey = keys[3];

  storage.setItem(existingModifiedKey, '"pre-restore-custom-value"');
  storage.removeItem(previouslyMissingKey);

  const preRestoreSnapshot = storage.snapshotEntries();

  // Simulate QuotaExceededError on the 4th key in restore loop
  storage.throwOnSetPredicate = (k) => k === failingKey;
  const restoreRes = restoreFromV1Backup(storage, backupRes.backupKey!);
  storage.throwOnSetPredicate = null;

  assert.equal(restoreRes.ok, false);
  assert.equal(restoreRes.restoredKeys, 0);
  assert.equal(restoreRes.rolledBack, true);
  assert.equal(restoreRes.rollbackOk, true);
  assert.ok(restoreRes.error?.includes('QuotaExceededError'));
  assert.equal(restoreRes.rollbackError, undefined);

  // Every single key in storage (including previouslyMissingKey!) MUST match preRestoreSnapshot identically
  assert.deepEqual(storage.snapshotEntries(), preRestoreSnapshot);
  assert.equal(storage.getItem(previouslyMissingKey), null);
  assert.equal(storage.getItem(existingModifiedKey), '"pre-restore-custom-value"');
  // Backup itself remains completely intact
  assert.equal(verifyV1Backup(storage, backupRes.backupKey!), true);

  // Separate reporting when rollback itself fails
  storage.throwOnSetPredicate = (k) => k === failingKey;
  storage.throwOnRemoveKey = previouslyMissingKey;
  const doubleFailRes = restoreFromV1Backup(storage, backupRes.backupKey!);
  storage.throwOnSetPredicate = null;
  storage.throwOnRemoveKey = null;

  assert.equal(doubleFailRes.ok, false);
  assert.equal(doubleFailRes.rollbackOk, false);
  assert.equal(doubleFailRes.rolledBack, false);
  assert.ok(doubleFailRes.error?.includes('QuotaExceededError'));
  assert.ok(doubleFailRes.rollbackError?.includes(previouslyMissingKey));
});

test('APPLY_RECOVERY_PLAN applies proposedReschedules and proposedTasks without mutating OriginalPlanSnapshot', () => {
  let store = createEmptyStoreV2('2026-11-30', { tabId: 'tab-rec', nowMs: 1000 });

  const goal: GoalPlan = {
    id: 'goal-rec-1',
    title: 'إتقان المراجعة',
    description: 'خطة مراجعة أسبوعية',
    domainId: 'quran',
    deadline: '2026-12-15',
    priority: 'high',
    escalationLevel: 'normal',
    status: 'active',
    createdAt: 1000,
    approvedAt: 1000,
    phases: [
      {
        id: 'ph-1',
        title: 'المرحلة ١',
        order: 1,
        milestones: [
          {
            id: 'ms-1',
            title: 'مراجعة الجزء الأول',
            order: 1,
            targetDate: '2026-11-28',
            dependencyIds: [],
            completed: false,
          },
        ],
      },
    ],
    risks: ['الانشغال'],
    assumptions: ['نصف ساعة يومياً'],
    references: [],
  };

  const originalTask: UnifiedTask = {
    id: 'gtask-orig-1',
    title: 'مراجعة الجزء الأول',
    category: 'prayer',
    priority: 'high',
    dueDate: '2026-11-28',
    targetTime: '09:00',
    durationMinutes: 45,
    notes: 'المرحلة ١',
    completed: false,
    createdAt: 1000,
    updatedAt: 1000,
    origin: 'original_plan',
    goalId: goal.id,
    milestoneId: 'ms-1',
    postponeCount: 1,
    originalDueDate: '2026-11-28',
  };

  store = applyStoreMutation(store, {
    type: 'APPROVE_GOAL_PLAN',
    goal,
    tasks: [originalTask],
    dateKey: '2026-11-30',
    nowMs: 1100,
  });

  const snapshotBefore = JSON.stringify(store.originalPlanSnapshots[goal.id]);

  store = applyStoreMutation(store, {
    type: 'PROPOSE_RECOVERY_PLAN',
    dateKey: '2026-11-30',
    nowMs: 1200,
    recoveryPlan: {
      id: 'rec-plan-1',
      goalId: goal.id,
      status: 'proposed',
      createdAt: 1200,
      triggerReason: 'تأخر المهمة الأصلية',
      proposedTasks: [
        {
          id: 'rec-step-1',
          title: 'خطوة استرداد سريعة (١٥ د)',
          category: 'prayer',
          priority: 'high',
          dueDate: '2026-11-30',
          targetTime: '11:00',
          durationMinutes: 15,
          notes: 'تقسيم المهمة',
          sourceMissedTaskId: originalTask.id,
        },
      ],
      proposedReschedules: [
        {
          taskId: originalTask.id,
          newDueDate: '2026-12-01',
          newTargetTime: '16:30',
          reason: 'إعادة جدولة متوازنة',
        },
      ],
    },
  });

  store = applyStoreMutation(store, {
    type: 'APPROVE_RECOVERY_PLAN',
    recoveryPlanId: 'rec-plan-1',
    dateKey: '2026-11-30',
    nowMs: 1300,
  });

  store = applyStoreMutation(store, {
    type: 'APPLY_RECOVERY_PLAN',
    recoveryPlanId: 'rec-plan-1',
    dateKey: '2026-11-30',
    nowMs: 1400,
  });

  assert.equal(store.recoveryPlans['rec-plan-1'].status, 'applied');
  assert.equal(store.tasksById['gtask-orig-1'].dueDate, '2026-12-01');
  assert.equal(store.tasksById['gtask-orig-1'].targetTime, '16:30');
  assert.equal(store.tasksById['gtask-orig-1'].originalDueDate, '2026-11-28');
  assert.equal(store.tasksById['gtask-orig-1'].postponeCount, 2);
  assert.equal(store.tasksById['gtask-orig-1'].recoveryPlanId, 'rec-plan-1');
  assert.ok(store.tasksById['rec-step-1']);
  assert.equal(store.tasksById['rec-step-1'].origin, 'recovery_plan');

  // OriginalPlanSnapshot remains byte-for-byte immutable and valid
  assert.equal(JSON.stringify(store.originalPlanSnapshots[goal.id]), snapshotBefore);
  const checkSnap = validateAndHydrateOriginalSnapshot(store.originalPlanSnapshots[goal.id]);
  assert.equal(checkSnap.valid, true);
  assert.equal(store.originalPlanSnapshots[goal.id].originalTasks[0].dueDate, '2026-11-28');
});


