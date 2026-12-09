import type { Env, PageRow } from "./env";
import { HttpError, json, readJson } from "./http";
import { findPage } from "./public";
import { MAX_FILE_BYTES, RESERVED_SLUGS, SLUG_PATTERN, type AdminPage, type PageInput } from "./shared";

type Row = PageRow & { signups: number };

const SELECT = "SELECT pages.*, (SELECT COUNT(*) FROM signups WHERE signups.page_id = pages.id) AS signups FROM pages";

const toAdmin = (r: Row): AdminPage => ({
  slug: r.slug,
  title: r.title,
  headline: r.headline,
  copy: r.copy,
  buttonLabel: r.button_label,
  rewardType: r.reward_type,
  bodyMd: r.body_md,
  redirectUrl: r.redirect_url,
  status: r.status,
  fileName: r.file_name,
  signups: r.signups,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listPages(env: Env) {
  const { results } = await env.DB.prepare(`${SELECT} ORDER BY pages.id DESC`).all<Row>();
  return json({ pages: results.map(toAdmin) });
}

export async function readPage(env: Env, slug: string) {
  const row = await env.DB.prepare(`${SELECT} WHERE slug = ?`).bind(slug).first<Row>();
  if (!row) throw new HttpError(404, "No page with that slug.");
  return json({ page: toAdmin(row) });
}

const LIMITS = { title: 120, headline: 160, copy: 600, buttonLabel: 40, bodyMd: 200_000, redirectUrl: 2000 } as const;

function field(input: PageInput, key: keyof typeof LIMITS, fallback: string) {
  const value = input[key];
  if (value === undefined) return fallback;
  if (typeof value !== "string" || value.length > LIMITS[key]) {
    throw new HttpError(400, `${key} must be text up to ${LIMITS[key]} characters.`);
  }
  return key === "bodyMd" ? value : value.trim();
}

function assertPublishable(page: PageRow) {
  if (page.reward_type === "markdown" && !page.body_md.trim()) throw new HttpError(400, "Write the guide before publishing.");
  if (page.reward_type === "redirect" && !page.redirect_url) throw new HttpError(400, "Add the link before publishing.");
  if (page.reward_type === "file" && !page.file_key) throw new HttpError(400, "Upload the file before publishing.");
}

// Create or partially update. `If-None-Match: *` makes it create-only.
export async function savePage(request: Request, env: Env, slug: string) {
  if (!SLUG_PATTERN.test(slug) || RESERVED_SLUGS.has(slug)) {
    throw new HttpError(400, "Slugs use lowercase letters, numbers and dashes. admin, api, assets and index are taken.");
  }
  const input = await readJson<PageInput>(request);
  const existing = await findPage(env, slug);
  if (existing && request.headers.get("if-none-match") === "*") throw new HttpError(409, "That slug is already used.");

  const now = new Date().toISOString();
  const next: PageRow = {
    id: existing?.id ?? 0,
    slug,
    title: field(input, "title", existing?.title ?? ""),
    headline: field(input, "headline", existing?.headline ?? ""),
    copy: field(input, "copy", existing?.copy ?? ""),
    button_label: field(input, "buttonLabel", existing?.button_label ?? ""),
    reward_type: input.rewardType ?? existing?.reward_type ?? "markdown",
    body_md: field(input, "bodyMd", existing?.body_md ?? ""),
    redirect_url: field(input, "redirectUrl", existing?.redirect_url ?? ""),
    file_key: existing?.file_key ?? "",
    file_name: existing?.file_name ?? "",
    file_type: existing?.file_type ?? "",
    status: input.status ?? existing?.status ?? "draft",
    created_at: existing?.created_at ?? now,
    updated_at: now,
  };

  if (!next.title) throw new HttpError(400, "Add a title.");
  if (!["markdown", "redirect", "file"].includes(next.reward_type)) throw new HttpError(400, "Unknown reward type.");
  if (!["draft", "live"].includes(next.status)) throw new HttpError(400, "Status is draft or live.");
  if (next.redirect_url && !/^https?:\/\//i.test(next.redirect_url)) {
    throw new HttpError(400, "The link must start with https://");
  }
  if (next.status === "live") assertPublishable(next);

  const values = [
    next.title, next.headline, next.copy, next.button_label, next.reward_type,
    next.body_md, next.redirect_url, next.status, next.updated_at,
  ];
  if (existing) {
    // File columns are left alone so a concurrent upload isn't undone.
    await env.DB.prepare(
      `UPDATE pages SET title = ?, headline = ?, copy = ?, button_label = ?, reward_type = ?,
       body_md = ?, redirect_url = ?, status = ?, updated_at = ? WHERE id = ?`,
    ).bind(...values, existing.id).run();
  } else {
    const result = await env.DB.prepare(
      `INSERT INTO pages (title, headline, copy, button_label, reward_type, body_md, redirect_url, status, updated_at, slug, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (slug) DO NOTHING`,
    ).bind(...values, slug, next.created_at).run();
    if (!result.meta.changes) throw new HttpError(409, "That slug is already used.");
  }
  return readPage(env, slug);
}

export async function uploadFile(request: Request, env: Env, slug: string) {
  const page = await findPage(env, slug);
  if (!page) throw new HttpError(404, "No page with that slug.");
  let name = "";
  try {
    name = decodeURIComponent(request.headers.get("x-file-name") ?? "").replace(/[\\/\r\n"]/g, "_").slice(-150);
  } catch {
    throw new HttpError(400, "Bad file name.");
  }
  if (!name) throw new HttpError(400, "Missing file name.");
  if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES) throw new HttpError(413, "Files can be up to 25 MB.");
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength) throw new HttpError(400, "That file is empty.");
  if (bytes.byteLength > MAX_FILE_BYTES) throw new HttpError(413, "Files can be up to 25 MB.");

  const key = `${page.id}/${crypto.randomUUID()}`;
  await env.FILES.put(key, bytes);
  await env.DB.prepare("UPDATE pages SET file_key = ?, file_name = ?, file_type = ?, updated_at = ? WHERE id = ?")
    .bind(key, name, request.headers.get("content-type") ?? "", new Date().toISOString(), page.id)
    .run();
  if (page.file_key) await env.FILES.delete(page.file_key);
  return readPage(env, slug);
}

// Signups and contacts are deliberately kept: deleting a page must not lose emails.
export async function deletePage(env: Env, slug: string) {
  const page = await findPage(env, slug);
  if (!page) throw new HttpError(404, "No page with that slug.");
  await env.DB.prepare("DELETE FROM pages WHERE id = ?").bind(page.id).run();
  if (page.file_key) await env.FILES.delete(page.file_key);
  return json({ ok: true });
}

export async function listSignups(env: Env, slug: string) {
  const page = await findPage(env, slug);
  if (!page) throw new HttpError(404, "No page with that slug.");
  // By id, so a recreated slug doesn't show the deleted page's signups.
  const { results } = await env.DB.prepare(
    "SELECT name, email, slug, created_at AS createdAt FROM signups WHERE page_id = ? ORDER BY id DESC",
  ).bind(page.id).all();
  return json({ signups: results });
}

// Spreadsheets run cells that start with these characters as formulas.
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replaceAll('"', '""')}"`;

export async function exportContacts(env: Env) {
  const { results } = await env.DB.prepare(
    "SELECT email, name, first_slug, created_at, unsubscribed_at FROM contacts ORDER BY created_at",
  ).all<Record<string, string | null>>();
  const columns = ["email", "name", "first_slug", "created_at", "unsubscribed_at"];
  const csv = [columns.join(","), ...results.map((r) => columns.map((c) => cell(r[c] ?? "")).join(","))].join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="contacts.csv"',
      "Cache-Control": "no-store",
    },
  });
}
