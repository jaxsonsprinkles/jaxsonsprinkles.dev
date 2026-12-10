import * as admin from "./admin";
import { hasSession, login, logout, requireAdmin } from "./auth";
import type { Env } from "./env";
import { HttpError, json } from "./http";
import { claim, download, findPage, getPage } from "./public";
import { defaultHeadline, DEFAULT_COPY, linkPath } from "./shared";

const MAIN_SITE = "https://jaxsonsprinkles.dev";

async function api(request: Request, env: Env, path: string[]) {
  const { method } = request;
  const [scope, a, b, c] = path;

  if (scope === "gate" && a) {
    if (method === "GET" && !b) return getPage(request, env, a);
    if (method === "POST" && b === "claim") return claim(request, env, a);
    if (method === "GET" && b === "file") return download(request, env, a);
  }

  if (scope === "admin") {
    if (a === "login" && method === "POST") return login(request, env);
    if (a === "logout" && method === "POST") return logout(request);
    if (a === "session" && method === "GET") return json({ signedIn: await hasSession(request, env) });

    await requireAdmin(request, env);
    if (a === "contacts.csv" && method === "GET") return admin.exportContacts(env);
    if (a === "pages" && !b && method === "GET") return admin.listPages(env);
    if (a === "pages" && b && !c) {
      if (method === "GET") return admin.readPage(env, b);
      if (method === "PUT") return admin.savePage(request, env, b);
      if (method === "DELETE") return admin.deletePage(env, b);
    }
    if (a === "pages" && b && c === "file" && method === "PUT") return admin.uploadFile(request, env, b);
    if (a === "pages" && b && c === "signups" && method === "GET") return admin.listSignups(env, b);
  }

  throw new HttpError(404, "Not found.");
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

async function shell(request: Request, env: Env, asset: string, status: number, meta: Record<string, string>) {
  const response = await env.ASSETS.fetch(new Request(new URL(asset, request.url)));
  let html = await response.text();
  for (const [key, value] of Object.entries(meta)) html = html.replaceAll(`__${key}__`, () => escapeHtml(value));
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
    },
  });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.split("/").filter(Boolean);

  try {
    if (path[0] === "api") return await api(request, env, path.slice(1));
    if (request.method !== "GET" && request.method !== "HEAD") throw new HttpError(405, "Method not allowed.");
    if (!path.length) return Response.redirect(MAIN_SITE, 302);
    if (path[0] === "assets" || url.pathname === "/favicon.svg" || url.pathname === "/avatar.jpg") return await env.ASSETS.fetch(request);
    if (url.pathname === "/admin" || url.pathname === "/admin/") return await shell(request, env, "/admin", 200, {});

    // /content/<slug> is a gate link. Fill in the link-preview tags per slug.
    // Anything else gets the same "unavailable" page.
    const slug = path.length === 2 && path[0] === "content" ? path[1].toLowerCase() : "";
    const page = slug ? await findPage(env, slug) : null;
    const live = page?.status === "live";
    return await shell(request, env, "/", live ? 200 : 404, {
      TITLE: live ? page.headline || defaultHeadline(page.title) : "Link unavailable",
      DESCRIPTION: live ? page.copy || DEFAULT_COPY : "This link isn't available.",
      URL: `${url.origin}${slug ? linkPath(slug) : url.pathname}`,
    });
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: "Something went wrong. Try again." }, 500);
  }
}
