import { sha256 } from "./crypto";
import type { Env } from "./env";
import { HttpError } from "./http";

// A keyed hash, so stored rows never contain a raw IP.
export async function clientKey(request: Request, env: Env) {
  let ip = request.headers.get("cf-connecting-ip") ?? "local";
  // One IPv6 user usually holds a whole /64, so limit the prefix rather than the address.
  if (ip.includes(":")) {
    const [head, tail] = ip.split("::");
    const left = head ? head.split(":") : [];
    const right = tail ? tail.split(":") : [];
    const full = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
    ip = full.slice(0, 4).join(":");
  }
  return (await sha256(`${env.SESSION_SECRET}|${ip}`)).slice(0, 32);
}

export async function rateLimit(env: Env, key: string, max: number, windowSeconds: number) {
  const now = Math.floor(Date.now() / 1000);
  // Insert first, then count, so parallel requests can't all slip under the limit.
  await env.DB.prepare("INSERT INTO attempts (key, at) VALUES (?, ?)").bind(key, now).run();
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM attempts WHERE key = ? AND at > ?")
    .bind(key, now - windowSeconds)
    .first<{ n: number }>();
  await env.DB.prepare("DELETE FROM attempts WHERE at < ?").bind(now - 24 * 60 * 60).run();
  if ((row?.n ?? 0) > max) throw new HttpError(429, "Too many tries. Wait a few minutes and try again.");
}
