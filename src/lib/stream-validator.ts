export interface StreamCheckResult {
  url: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  reason?: string;
}

export function isSafePublicHttpsStream(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function validateHlsStream(url: string, timeoutMs = 4500): Promise<StreamCheckResult> {
  const started = Date.now();
  if (!isSafePublicHttpsStream(url)) {
    return { url, ok: false, status: 0, latencyMs: 0, reason: "Invalid or non-HTTPS URL" };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "Mozilla/5.0 (compatible; GlobalTVNetwork/1.0)" },
      redirect: "follow",
      cache: "no-store",
    });
    const text = await res.text();
    clearTimeout(timer);
    const ok = res.ok && text.includes("#EXTM3U");
    return {
      url,
      ok,
      status: res.status,
      latencyMs: Date.now() - started,
      reason: ok ? undefined : res.ok ? "Not a valid #EXTM3U playlist" : `HTTP ${res.status}`,
    };
  } catch (err: unknown) {
    clearTimeout(timer);
    return {
      url,
      ok: false,
      status: 0,
      latencyMs: Date.now() - started,
      reason: err instanceof Error ? err.name : "Network error",
    };
  }
}
