import { secret, hasSession } from "./auth";
import { sign, verify } from "./crypto";
import type { Env, PageRow } from "./env";
import { HttpError, json, readCookie, readJson, setCookie } from "./http";
import { clientKey, rateLimit } from "./limits";
import { DEFAULT_BUTTON, DEFAULT_COPY, defaultHeadline, SLUG_PATTERN, type PublicPage, type Reward } from "./shared";

const UNLOCK_SECONDS = 90 * 24 * 60 * 60;
const FILE_LINK_SECONDS = 60 * 60;

export const findPage = (env: Env, slug: string) =>
  SLUG_PATTERN.test(slug) ? env.DB.prepare("SELECT * FROM pages WHERE slug = ?").bind(slug).first<PageRow>() : null;

// Drafts are visible only to a signed-in admin, for previewing.
async function visiblePage(request: Request, env: Env, slug: string) {
  const page = await findPage(env, slug);
  if (!page || (page.status !== "live" && !(await hasSession(request, env)))) {
    throw new HttpError(404, "This link isn't available.");
  }
  return page;
}

// Bound to the row id, so a deleted and recreated slug doesn't inherit old unlocks.
const unlockPurpose = (page: PageRow) => `unlock|${page.id}`;
const filePurpose = (page: PageRow) => `file|${page.id}|${page.file_key}`;

async function reward(env: Env, page: PageRow): Promise<Reward> {
  if (page.reward_type === "redirect") return { type: "redirect", url: page.redirect_url };
  if (page.reward_type === "file") {
    const token = await sign(secret(env), filePurpose(page), FILE_LINK_SECONDS);
    return { type: "file", url: `/api/gate/${page.slug}/file?t=${token}`, name: page.file_name };
  }
  return { type: "markdown", body: page.body_md };
}

const view = (page: PageRow): PublicPage => ({
  slug: page.slug,
  headline: page.headline || defaultHeadline(page.title),
  copy: page.copy || DEFAULT_COPY,
  buttonLabel: page.button_label || DEFAULT_BUTTON,
});

export async function getPage(request: Request, env: Env, slug: string) {
  const page = await visiblePage(request, env, slug);
  const unlocked = await verify(secret(env), unlockPurpose(page), readCookie(request, `u_${page.slug}`));
  return json({ ...view(page), ...(unlocked && { reward: await reward(env, page) }) });
}

const EMAIL_PATTERN = /^[^\s@<>()",;:\\]+@[^\s@<>()",;:\\]+\.[^\s@<>()",;:\\]{2,}$/;

export async function claim(request: Request, env: Env, slug: string) {
  const body = await readJson<{ name?: unknown; email?: unknown; website?: unknown }>(request);
  const page = await visiblePage(request, env, slug);

  // Honeypot: humans never see this field.
  if (body.website) throw new HttpError(400, "Something went wrong. Try again.");

  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!name || name.length > 100) throw new HttpError(400, "Enter your name.");
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) throw new HttpError(400, "Enter a valid email address.");

  const ip = await clientKey(request, env);
  // Generous: many phones share one carrier IP.
  await rateLimit(env, `claim:${ip}`, 30, 10 * 60);

  // Admin previews of a draft don't pollute the list.
  if (page.status === "live") {
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO signups (page_id, slug, name, email, created_at, ip_hash, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (page_id, email) DO NOTHING`,
      ).bind(page.id, page.slug, name, email, now, ip, (request.headers.get("user-agent") ?? "").slice(0, 300)),
      // Never overwrite an existing contact: anyone can type anyone's email.
      env.DB.prepare(
        `INSERT INTO contacts (email, name, first_slug, consent_at, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (email) DO NOTHING`,
      ).bind(email, name, page.slug, now, now),
    ]);
  }

  const token = await sign(secret(env), unlockPurpose(page), UNLOCK_SECONDS);
  return json({ ...view(page), reward: await reward(env, page) }, 200, {
    "Set-Cookie": setCookie(request, `u_${page.slug}`, token, UNLOCK_SECONDS, "Lax"),
  });
}

export async function download(request: Request, env: Env, slug: string) {
  const page = await visiblePage(request, env, slug);
  const token = new URL(request.url).searchParams.get("t") ?? undefined;
  if (!(await verify(secret(env), filePurpose(page), token))) {
    throw new HttpError(403, "This download link expired. Reload the page to get a new one.");
  }
  const file = await env.FILES.get(page.file_key, "stream");
  if (!file) throw new HttpError(404, "File not found.");
  // Only PDFs and images render in the browser. Anything else downloads, so it can't run script here.
  const inline = /^(application\/pdf|image\/(png|jpe?g|gif|webp))$/.test(page.file_type);
  return new Response(file as unknown as BodyInit, {
    headers: {
      "Content-Type": inline ? page.file_type : "application/octet-stream",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(page.file_name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
