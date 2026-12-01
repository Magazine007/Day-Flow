import {
  GoalPhase,
  GoalPlan,
  OriginalPlanSnapshot,
  OriginalSnapshotTask,
  UnifiedTask,
} from './dayFlowStoreTypes';

/**
 * Explicit boundary disclosure:
 * Structural checksums + recursive deepFreeze protect against accidental code mutations,
 * reducer bugs, hydration regressions, and storage corruption. They do NOT provide
 * cryptographic tamper resistance against a local user editing LocalStorage via DevTools
 * (true tamper resistance requires server-side private-key signatures).
 */
export const INTEGRITY_PROTECTION_DISCLOSURE = {
  kind: 'structural_checksum' as const,
  protectsAgainst: [
    'accidental_code_mutation',
    'post_hydration_reference_mutation',
    'partial_write_or_storage_corruption',
  ],
  doesNotProtectAgainst: [
    'client_side_devtools_manual_storage_tampering',
  ],
} as const;

export function canonicalizeValue(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeValue(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${canonicalizeValue(obj[k])}`)
    .join(',')}}`;
}

/**
 * Synchronous deterministic 64-bit FNV-1a dual-pass digest (pure JS, works in Node & file://).
 */
export function computeCanonicalDigest(value: unknown): string {
  const canonical = canonicalizeValue(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < canonical.length; i += 1) {
    const code = canonical.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `fnv64:${p1}${p2}`;
}

export function deepClonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function deepFreeze<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return value;
  }
  const obj = value as unknown as object;
  if (seen.has(obj)) return value;
  seen.add(obj);

  if (Array.isArray(obj)) {
    for (const item of obj) {
      deepFreeze(item, seen);
    }
  } else {
    for (const key of Object.keys(obj)) {
      deepFreeze((obj as Record<string, unknown>)[key], seen);
    }
  }
  return Object.freeze(value);
}

function buildSnapshotBody(input: {
  goalId: string;
  title: string;
  deadline?: string;
  approvedAt: number;
  phases: readonly GoalPhase[];
  originalTasks: readonly OriginalSnapshotTask[];
}) {
  return {
    goalId: input.goalId,
    title: input.title,
    ...(input.deadline ? { deadline: input.deadline } : {}),
    approvedAt: input.approvedAt,
    phases: deepClonePlain(input.phases),
    originalTasks: deepClonePlain(input.originalTasks),
  };
}

export function createApprovedOriginalSnapshot(
  goal: GoalPlan,
  originalTasks: UnifiedTask[],
  approvedAt: number = Date.now()
): OriginalPlanSnapshot {
  const mappedTasks: OriginalSnapshotTask[] = originalTasks.map((t) => ({
    id: t.id,
    title: t.title,
    category: t.category,
    priority: t.priority,
    dueDate: t.dueDate ?? '',
    targetTime: t.targetTime,
    ...(typeof t.durationMinutes === 'number' ? { durationMinutes: t.durationMinutes } : {}),
    ...(t.milestoneId ? { milestoneId: t.milestoneId } : {}),
  }));

  const body = buildSnapshotBody({
    goalId: goal.id,
    title: goal.title,
    deadline: goal.deadline,
    approvedAt,
    phases: goal.phases,
    originalTasks: mappedTasks,
  });

  const integrityDigest = computeCanonicalDigest(body);
  const snapshot: OriginalPlanSnapshot = {
    ...body,
    integrityDigest,
    integrityKind: 'structural_checksum',
  };
  return deepFreeze(snapshot);
}

export interface SnapshotIntegrityCheckResult {
  valid: boolean;
  snapshot: OriginalPlanSnapshot | null;
  reason?: string;
}

export function validateAndHydrateOriginalSnapshot(
  raw: unknown
): SnapshotIntegrityCheckResult {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, snapshot: null, reason: 'Snapshot is not an object' };
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.goalId !== 'string' ||
    !obj.goalId.trim() ||
    typeof obj.title !== 'string' ||
    !obj.title.trim() ||
    typeof obj.approvedAt !== 'number' ||
    !Number.isFinite(obj.approvedAt) ||
    !Array.isArray(obj.phases) ||
    !Array.isArray(obj.originalTasks) ||
    typeof obj.integrityDigest !== 'string' ||
    obj.integrityKind !== 'structural_checksum'
  ) {
    return { valid: false, snapshot: null, reason: 'Missing or invalid snapshot fields' };
  }

  const candidateBody = buildSnapshotBody({
    goalId: obj.goalId,
    title: obj.title,
    deadline: typeof obj.deadline === 'string' ? obj.deadline : undefined,
    approvedAt: obj.approvedAt,
    phases: obj.phases as GoalPhase[],
    originalTasks: obj.originalTasks as OriginalSnapshotTask[],
  });

  const expectedDigest = computeCanonicalDigest(candidateBody);
  if (expectedDigest !== obj.integrityDigest) {
    return {
      valid: false,
      snapshot: null,
      reason: `Integrity digest mismatch (expected ${expectedDigest}, got ${obj.integrityDigest})`,
    };
  }

  const hydrated: OriginalPlanSnapshot = {
    ...candidateBody,
    integrityDigest: obj.integrityDigest,
    integrityKind: 'structural_checksum',
  };
  return {
    valid: true,
    snapshot: deepFreeze(hydrated),
  };
}

export function verifyStoreSnapshotsIntegrity(
  snapshots: Record<string, OriginalPlanSnapshot>
): { valid: boolean; corruptedGoalIds: string[]; reasons: Record<string, string> } {
  const corruptedGoalIds: string[] = [];
  const reasons: Record<string, string> = {};
  for (const [goalId, snap] of Object.entries(snapshots)) {
    const check = validateAndHydrateOriginalSnapshot(snap);
    if (!check.valid || check.snapshot?.goalId !== goalId) {
      corruptedGoalIds.push(goalId);
      reasons[goalId] = check.reason ?? 'Goal ID key mismatch';
    }
  }
  return {
    valid: corruptedGoalIds.length === 0,
    corruptedGoalIds,
    reasons,
  };
}
