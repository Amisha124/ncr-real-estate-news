import { NextRequest, NextResponse, connection } from "next/server";
import { getDatabase } from "@/lib/mongodb";
import { verifyCollectionSecret } from "@/lib/news/auth";
import { COLLECTIONS, ensureNewsIndexes } from "@/lib/news/dbIndexes";
import { syncSourceRegistry } from "@/lib/news/sources";
import { NewsSourceDocument } from "@/types/collector";

export async function GET() {
  await connection();

  try {
    const db = await getDatabase();
    await ensureNewsIndexes(db);
    await syncSourceRegistry(db);

    const sources = await db
      .collection<NewsSourceDocument>(COLLECTIONS.NEWS_SOURCES)
      .find({}, { projection: { _id: 0 } })
      .sort({ enabled: -1, "reliability.score": -1 })
      .toArray();

    return NextResponse.json(
      {
        status: "ok",
        count: sources.length,
        sources,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "error",
        message: "Unable to load source health metrics.",
      },
      { status: 503 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  await connection();

  const auth = verifyCollectionSecret(req);
  if (!auth.configured) {
    return NextResponse.json(
      { status: "error", message: "Server collection secret not configured." },
      { status: 503 }
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      { status: "error", message: "Unauthorized request." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as { sourceId?: string; enabled?: boolean };
    if (!body?.sourceId || typeof body.enabled !== "boolean") {
      return NextResponse.json(
        { status: "error", message: "sourceId and boolean enabled are required." },
        { status: 400 }
      );
    }

    const db = await getDatabase();
    await ensureNewsIndexes(db);
    await syncSourceRegistry(db);

    const res = await db
      .collection<NewsSourceDocument>(COLLECTIONS.NEWS_SOURCES)
      .findOneAndUpdate(
        { sourceId: body.sourceId },
        { $set: { enabled: body.enabled, updatedAt: new Date().toISOString() } },
        { returnDocument: "after", projection: { _id: 0 } }
      );

    if (!res) {
      return NextResponse.json(
        { status: "error", message: "Source not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ status: "ok", source: res }, { status: 200 });
  } catch {
    return NextResponse.json(
      { status: "error", message: "Failed to update source configuration." },
      { status: 500 }
    );
  }
}
