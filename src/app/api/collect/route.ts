import crypto from "crypto";
import { NextRequest, NextResponse, connection } from "next/server";
import { verifyCollectionSecret } from "@/lib/news/auth";
import { runNewsCollection } from "@/lib/news/collector";
import { PipelineLockError, withPipelineLock } from "@/lib/pipeline/lock";

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  await connection();

  const auth = verifyCollectionSecret(req);
  if (!auth.configured) {
    return NextResponse.json(
      {
        status: "error",
        message: "Server collection secret is not configured.",
      },
      { status: 503 }
    );
  }

  if (!auth.authorized) {
    return NextResponse.json(
      {
        status: "error",
        message: "Unauthorized collection trigger.",
      },
      { status: 401 }
    );
  }

  try {
    let sourceIds: string[] | undefined;
    let limitPerSource: number | undefined;

    try {
      const body = (await req.json()) as {
        sourceIds?: string[];
        limitPerSource?: number;
      };
      if (Array.isArray(body?.sourceIds)) {
        sourceIds = body.sourceIds.filter((s) => typeof s === "string");
      }
      if (
        typeof body?.limitPerSource === "number" &&
        Number.isFinite(body.limitPerSource)
      ) {
        limitPerSource = Math.min(Math.max(Math.floor(body.limitPerSource), 1), 100);
      }
    } catch {
      // Optional JSON body
    }

    const lockOwner = `collect-${crypto.randomBytes(4).toString("hex")}`;
    const summary = await withPipelineLock(lockOwner, () =>
      runNewsCollection({
        triggeredBy: "api",
        sourceIds,
        limitPerSource,
      })
    );

    return NextResponse.json(
      {
        status: "ok",
        run: summary,
      },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof PipelineLockError) {
      return NextResponse.json(
        { status: "conflict", message: err.message },
        { status: 409 }
      );
    }
    return NextResponse.json(
      {
        status: "error",
        message: "News collection run failed.",
      },
      { status: 500 }
    );
  }
}
