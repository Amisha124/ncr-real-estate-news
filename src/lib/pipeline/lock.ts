import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { PipelineLockDocument } from "@/types/collector";

const LOCK_ID = "ncr_pipeline_lock";
const LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DIGEST_LOCK_ID = "ncr_daily_digest_lock";
const DIGEST_LOCK_TTL_MS = 3 * 60 * 1000; // 3 minutes

export class PipelineLockError extends Error {
  constructor(
    message = "Another collection or AI pipeline run is already in progress."
  ) {
    super(message);
    this.name = "PipelineLockError";
  }
}

export const PIPELINE_LOCK_ID = LOCK_ID;

export async function acquireNamedLock(
  lockId: string,
  ownerRunId: string,
  ttlMs: number,
  errorMessage?: string
): Promise<void> {
  const now = new Date();
  const lockUntil = new Date(now.getTime() + ttlMs);

  const db = await getDatabase();
  await ensureNewsIndexes(db);
  const locksCol = db.collection<PipelineLockDocument>(
    COLLECTIONS.PIPELINE_LOCKS
  );

  try {
    const acquired = await locksCol.findOneAndUpdate(
      {
        lockId,
        $or: [{ lockedUntil: { $lte: now } }, { ownerRunId }],
      },
      {
        $set: {
          lockId,
          ownerRunId,
          lockedAt: now,
          lockedUntil: lockUntil,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    if (!acquired || acquired.ownerRunId !== ownerRunId) {
      throw new PipelineLockError(errorMessage);
    }
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000 || err instanceof PipelineLockError) {
      throw new PipelineLockError(errorMessage);
    }
    throw err;
  }
}

export async function releaseNamedLock(
  lockId: string,
  ownerRunId: string
): Promise<void> {
  try {
    const db = await getDatabase();
    const locksCol = db.collection<PipelineLockDocument>(
      COLLECTIONS.PIPELINE_LOCKS
    );
    await locksCol.deleteOne({ lockId, ownerRunId });
  } catch {
    // Ignore cleanup failures so background errors remain cleanly reported
  }
}

export async function acquirePipelineLock(ownerRunId: string): Promise<void> {
  return acquireNamedLock(LOCK_ID, ownerRunId, LOCK_TTL_MS);
}

export async function releasePipelineLock(ownerRunId: string): Promise<void> {
  return releaseNamedLock(LOCK_ID, ownerRunId);
}

export async function isPipelineLocked(): Promise<PipelineLockDocument | null> {
  const db = await getDatabase();
  const locksCol = db.collection<PipelineLockDocument>(
    COLLECTIONS.PIPELINE_LOCKS
  );
  return locksCol.findOne({
    lockId: LOCK_ID,
    lockedUntil: { $gt: new Date() },
  });
}

export async function withNamedLock<T>(
  lockId: string,
  ownerRunId: string,
  ttlMs: number,
  fn: () => Promise<T>,
  errorMessage?: string
): Promise<T> {
  await acquireNamedLock(lockId, ownerRunId, ttlMs, errorMessage);
  try {
    return await fn();
  } finally {
    await releaseNamedLock(lockId, ownerRunId);
  }
}

export async function withPipelineLock<T>(
  ownerRunId: string,
  fn: () => Promise<T>
): Promise<T> {
  return withNamedLock(LOCK_ID, ownerRunId, LOCK_TTL_MS, fn);
}

export async function withDigestLock<T>(
  ownerRunId: string,
  fn: () => Promise<T>
): Promise<T> {
  return withNamedLock(
    DIGEST_LOCK_ID,
    ownerRunId,
    DIGEST_LOCK_TTL_MS,
    fn,
    "Another daily Telegram digest run is already in progress."
  );
}
