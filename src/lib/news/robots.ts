const BOT_USER_AGENT = "NCR-Realty-Intelligence-Bot/1.0";

interface RobotsCacheEntry {
  disallowPaths: string[];
  fetchedAt: number;
}

const robotsCache = new Map<string, RobotsCacheEntry>();
const ROBOTS_TTL_MS = 1000 * 60 * 60; // 1 hour

function parseRobotsTxt(content: string): string[] {
  const lines = content.split(/\r?\n/);
  let currentApplies = false;
  const disallow: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.split("#")[0].trim();
    if (!line) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      const agent = value.toLowerCase();
      currentApplies =
        agent === "*" || agent.includes("ncr-realty-intelligence");
    } else if (directive === "disallow" && currentApplies && value) {
      disallow.push(value);
    }
  }

  return disallow;
}

export async function isUrlAllowedByRobots(targetUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(targetUrl);
    const origin = parsed.origin;
    const now = Date.now();
    let entry = robotsCache.get(origin);

    if (!entry || now - entry.fetchedAt > ROBOTS_TTL_MS) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(`${origin}/robots.txt`, {
          signal: controller.signal,
          headers: { "User-Agent": BOT_USER_AGENT },
        });
        if (res.ok) {
          const text = await res.text();
          entry = { disallowPaths: parseRobotsTxt(text), fetchedAt: now };
        } else {
          // If robots.txt returns 404/unavailable, assume public path unless explicitly blocked
          entry = { disallowPaths: [], fetchedAt: now };
        }
      } finally {
        clearTimeout(timer);
      }
      robotsCache.set(origin, entry);
    }

    const pathname = parsed.pathname + parsed.search;
    for (const rule of entry.disallowPaths) {
      if (rule === "/") return false;
      if (pathname.startsWith(rule)) return false;
    }

    return true;
  } catch {
    return true;
  }
}

export { BOT_USER_AGENT };
