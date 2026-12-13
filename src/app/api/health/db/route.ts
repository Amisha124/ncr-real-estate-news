import { NextResponse, connection } from "next/server";
import { checkDatabaseHealth, classifyMongoConnectionError } from "@/lib/mongodb";

export async function GET() {
  await connection();

  try {
    const health = await checkDatabaseHealth();

    return NextResponse.json(
      {
        status: "ok",
        connected: health.connected,
        database: health.database,
        latencyMs: health.latencyMs,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error) {
    const diag = classifyMongoConnectionError(error);

    return NextResponse.json(
      {
        status: "error",
        connected: false,
        code: diag.code,
        message: diag.safeHint,
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
