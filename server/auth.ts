import { safeEqual, sha256, sign, verify } from "./crypto";
import type { Env } from "./env";
import { HttpError, json, readCookie, readJson, setCookie } from "./http";
import { clientKey, rateLimit } from "./limits";

const COOKIE = "gate_admin";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

export function secret(env: Env) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) throw new HttpError(500, "SESSION_SECRET is not configured.");
  return env.SESSION_SECRET;
}

// Changing the password signs every existing session out.
const purpose = async (env: Env) => `admin|${await sha256(env.ADMIN_PASSWORD ?? "")}`;

export async function hasSession(request: Request, env: Env) {
  if (!env.ADMIN_PASSWORD) return false;
  return verify(secret(env), await purpose(env), readCookie(request, COOKIE));
}

const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;

export async function requireAdmin(request: Request, env: Env) {
  const bearer = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (bearer) {
    if (env.API_TOKEN && (await safeEqual(bearer, env.API_TOKEN))) return;
    throw new HttpError(401, "Bad API token.");
  }
  if (!(await hasSession(request, env))) throw new HttpError(401, "Sign in first.");
  if (request.method !== "GET" && !sameOrigin(request)) throw new HttpError(403, "Cross-origin request blocked.");
}

export async function login(request: Request, env: Env) {
  if (!sameOrigin(request)) throw new HttpError(403, "Cross-origin request blocked.");
  if (!env.ADMIN_PASSWORD) throw new HttpError(500, "ADMIN_PASSWORD is not configured.");
  const { password } = await readJson<{ password?: unknown }>(request);
  await rateLimit(env, `login:${await clientKey(request, env)}`, 8, 15 * 60);
  await rateLimit(env, "login:all", 500, 60 * 60);
  if (typeof password !== "string" || !(await safeEqual(password, env.ADMIN_PASSWORD))) {
    throw new HttpError(401, "Wrong password.");
  }
  const token = await sign(secret(env), await purpose(env), SESSION_SECONDS);
  return json({ ok: true }, 200, { "Set-Cookie": setCookie(request, COOKIE, token, SESSION_SECONDS, "Strict") });
}

export const logout = (request: Request) =>
  json({ ok: true }, 200, { "Set-Cookie": setCookie(request, COOKIE, "", 0, "Strict") });
