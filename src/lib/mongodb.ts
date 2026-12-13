import { Db, MongoClient, MongoClientOptions } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>;
};

const BASE_CLIENT_OPTIONS: MongoClientOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 6000,
  connectTimeoutMS: 6000,
  socketTimeoutMS: 20000,
  retryReads: true,
  retryWrites: true,
};

export type MongoDiagnosticCode =
  | "MISSING_CONFIG"
  | "ATLAS_TLS_OR_IP_REJECTED"
  | "DNS_RESOLUTION_FAILED"
  | "AUTH_FAILED"
  | "CONNECTION_FAILED";

export function classifyMongoConnectionError(error: unknown): {
  code: MongoDiagnosticCode;
  safeHint: string;
} {
  const msg = error instanceof Error ? error.message.toLowerCase() : "";

  if (msg.includes("missing mongodb_uri") || msg.includes("missing mongodb_db")) {
    return {
      code: "MISSING_CONFIG",
      safeHint: "Database environment configuration is incomplete.",
    };
  }

  if (
    msg.includes("tlsv1 alert internal error") ||
    msg.includes("ssl alert number 80") ||
    msg.includes("err_ssl_tlsv1_alert_internal_error")
  ) {
    return {
      code: "ATLAS_TLS_OR_IP_REJECTED",
      safeHint:
        "MongoDB Atlas rejected the TLS handshake with SSL Alert 80 (internal_error). On Atlas clusters, this occurs when the client's current outbound IP (or rotating CGNAT IP) is not permitted in Atlas Network Access.",
    };
  }

  if (msg.includes("enotfound") || msg.includes("querysrv") || msg.includes("etimedout")) {
    return {
      code: "DNS_RESOLUTION_FAILED",
      safeHint: "Unable to resolve or reach the MongoDB cluster host.",
    };
  }

  if (msg.includes("authentication failed") || msg.includes("bad auth")) {
    return {
      code: "AUTH_FAILED",
      safeHint: "MongoDB authentication failed.",
    };
  }

  return {
    code: "CONNECTION_FAILED",
    safeHint: "Unable to connect to MongoDB database.",
  };
}

function getMongoConfig(): { uri: string; dbName: string } {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB;

  if (!uri || uri.trim().length === 0) {
    throw new Error("Missing MONGODB_URI environment variable.");
  }

  if (!dbName || dbName.trim().length === 0) {
    throw new Error("Missing MONGODB_DB environment variable.");
  }

  return { uri: uri.trim(), dbName: dbName.trim() };
}

/**
 * Returns a cached MongoClient promise to avoid creating multiple connections
 * across Next.js hot reloads and serverless invocations.
 */
export async function getMongoClient(): Promise<MongoClient> {
  const { uri } = getMongoConfig();

  if (!globalForMongo._mongoClientPromise) {
    globalForMongo._mongoClientPromise = (async () => {
      // Prefer direct IPv4 first so allowlisted IPv4 addresses avoid carrier NAT64 egress translation,
      // falling back cleanly to dual-stack autoSelectFamily on IPv6-only networks.
      const ipv4Client = new MongoClient(uri, {
        ...BASE_CLIENT_OPTIONS,
        family: 4,
      });
      try {
        return await ipv4Client.connect();
      } catch (ipv4Err) {
        await ipv4Client.close().catch(() => undefined);
        const dualStackClient = new MongoClient(uri, {
          ...BASE_CLIENT_OPTIONS,
          autoSelectFamily: true,
        });
        try {
          return await dualStackClient.connect();
        } catch {
          await dualStackClient.close().catch(() => undefined);
          throw ipv4Err;
        }
      }
    })().catch((err) => {
      // Clear cached promise on connection failure so subsequent calls can retry
      globalForMongo._mongoClientPromise = undefined;
      throw err;
    });
  }

  return globalForMongo._mongoClientPromise;
}

/**
 * Returns the configured MongoDB database instance.
 */
export async function getDatabase(): Promise<Db> {
  const { dbName } = getMongoConfig();
  const client = await getMongoClient();
  return client.db(dbName);
}

/**
 * Executes a lightweight ping command against the configured database
 * and returns sanitized diagnostic metadata.
 */
export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  database: string;
  latencyMs: number;
}> {
  const start = Date.now();
  const { dbName } = getMongoConfig();
  const db = await getDatabase();
  await db.command({ ping: 1 });
  return {
    connected: true,
    database: dbName,
    latencyMs: Date.now() - start,
  };
}
