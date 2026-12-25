const WINDOW_MS = 60_000;
const MAX_CLICKS_PER_WINDOW = 40;
const LINK_COOLDOWN_MS = 1_500;

type Bucket = {
  windowStart: number;
  count: number;
  lastByLink: Map<string, number>;
};

const buckets = new Map<string, Bucket>();

function callerKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

export function allowClick(request: Request, linkId: string): boolean {
  const now = Date.now();
  const key = callerKey(request);
  const current = buckets.get(key);
  const bucket =
    current && now - current.windowStart < WINDOW_MS
      ? current
      : { windowStart: now, count: 0, lastByLink: new Map<string, number>() };

  const last = bucket.lastByLink.get(linkId) ?? 0;
  if (now - last < LINK_COOLDOWN_MS) {
    buckets.set(key, bucket);
    return false;
  }
  if (bucket.count >= MAX_CLICKS_PER_WINDOW) {
    buckets.set(key, bucket);
    return false;
  }

  bucket.count += 1;
  bucket.lastByLink.set(linkId, now);
  buckets.set(key, bucket);
  return true;
}
