import { getDatabase } from "@/lib/mongodb";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { PipelineLockDocument } from "@/types/collector";

const LOCK_ID = "ncr_pipeline_lock";
const LOCK_TTL_MS = 10 * 60 * 1000; // 10 minutes

export class PipelineLockError extends Error {
  constructor(
    message = "Another collection or AI pipeline run is already in progress."
  ) {
    super(message);
    this.name = "PipelineLockError";
  }
}

export async function withPipelineLock<T>(
  ownerRunId: string,
  fn: () => Promise<T>
): Promise<T> {
  const now = new Date();
  const lockUntil = new Date(now.getTime() + LOCK_TTL_MS);

  const db = await getDatabase();
  await ensureNewsIndexes(db);
  const locksCol = db.collection<PipelineLockDocument>(
    COLLECTIONS.PIPELINE_LOCKS
  );

  try {
    const acquired = await locksCol.findOneAndUpdate(
      {
        lockId: LOCK_ID,
        $or: [{ lockedUntil: { $lte: now } }, { ownerRunId }],
      },
      {
        $set: {
          lockId: LOCK_ID,
          ownerRunId,
          lockedAt: now,
          lockedUntil: lockUntil,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    if (!acquired || acquired.ownerRunId !== ownerRunId) {
      throw new PipelineLockError();
    }
  } catch (err: unknown) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000 || err instanceof PipelineLockError) {
      throw new PipelineLockError();
    }
    throw err;
  }

  try {
    return await fn();
  } finally {
    await locksCol.deleteOne({ lockId: LOCK_ID, ownerRunId });
  }
}
