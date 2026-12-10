// Runs against a local `bun run dev:gate`. Needs .dev.vars (ADMIN_PASSWORD, SESSION_SECRET, API_TOKEN).
import { describe, expect, test } from "bun:test";
import { $ } from "bun";

const BASE = process.env.GATE_URL ?? "http://localhost:8788";
if (!/\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${BASE}/`)) throw new Error("These tests only run against a local server.");

const vars = Object.fromEntries(
  (await Bun.file(".dev.vars").text()).split("\n").filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)),
);
const run = Date.now().toString(36);
const slug = (name: string) => `t-${name}-${run}`;

const call = (path: string, init: RequestInit & { json?: unknown } = {}) =>
  fetch(`${BASE}${path}`, {
    redirect: "manual",
    ...init,
    headers: { ...(init.json !== undefined && { "Content-Type": "application/json" }), ...init.headers },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });
const auth = { Authorization: `Bearer ${vars.API_TOKEN}` };
const put = (s: string, json: object, headers: Record<string, string> = {}) =>
  call(`/api/admin/pages/${s}`, { method: "PUT", json, headers: { ...auth, ...headers } });
const claim = (s: string, email: string, extra: object = {}) =>
  call(`/api/gate/${s}/claim`, { method: "POST", json: { name: "Test Person", email, ...extra } });
const signups = async (s: string) => (await (await call(`/api/admin/pages/${s}/signups`, { headers: auth })).json() as any).signups;
const guide = { title: "email format template", rewardType: "markdown", bodyMd: "# SECRET-BODY", status: "live" };

describe("auth", () => {
  test("admin endpoints reject anonymous and bad tokens", async () => {
    expect((await call("/api/admin/pages")).status).toBe(401);
    expect((await call("/api/admin/contacts.csv")).status).toBe(401);
    expect((await call("/api/admin/pages", { headers: { Authorization: "Bearer nope" } })).status).toBe(401);
    expect((await call("/api/admin/pages", { headers: { Cookie: "gate_admin=9999999999.deadbeef" } })).status).toBe(401);
  });

  test("password login, session cookie, and cross-origin writes blocked", async () => {
    const wrong = await call("/api/admin/login", { method: "POST", json: { password: "wrong" }, headers: { Origin: BASE } });
    expect(wrong.status).toBe(401);
    const foreign = await call("/api/admin/login", { method: "POST", json: { password: vars.ADMIN_PASSWORD }, headers: { Origin: "https://evil.test" } });
    expect(foreign.status).toBe(403);
    const ok = await call("/api/admin/login", { method: "POST", json: { password: vars.ADMIN_PASSWORD }, headers: { Origin: BASE } });
    expect(ok.status).toBe(200);
    const cookie = ok.headers.get("set-cookie")!;
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Strict");
    const Cookie = cookie.split(";")[0];
    expect((await call("/api/admin/pages", { headers: { Cookie } })).status).toBe(200);
    const csrf = await call(`/api/admin/pages/${slug("csrf")}`, { method: "PUT", json: guide, headers: { Cookie, Origin: "https://evil.test" } });
    expect(csrf.status).toBe(403);
  });
});

describe("claim orderings", () => {
  test("claim before the page exists, then after publish", async () => {
    const s = slug("order");
    expect((await claim(s, "a@example.com")).status).toBe(404);
    await put(s, { ...guide, status: "draft" });
    const draft = await claim(s, "a@example.com");
    expect(draft.status).toBe(404);
    expect(await draft.text()).not.toContain("SECRET-BODY");
    await put(s, { status: "live" });
    expect((await claim(s, "a@example.com")).status).toBe(200);
  });

  test("reward is not exposed before a claim; the cookie unlocks it after", async () => {
    const s = slug("unlock");
    await put(s, guide);
    expect(await (await call(`/api/gate/${s}`)).text()).not.toContain("SECRET-BODY");
    const html = await (await call(`/content/${s}`)).text();
    expect(html).toContain("Here&#39;s your email format template.");
    expect(html).not.toContain("SECRET-BODY");
    const claimed = await claim(s, "b@example.com");
    const Cookie = claimed.headers.get("set-cookie")!.split(";")[0];
    expect(await (await call(`/api/gate/${s}`, { headers: { Cookie } })).text()).toContain("SECRET-BODY");

    // Unpublished after unlocking: gone.
    await put(s, { status: "draft" });
    expect((await call(`/api/gate/${s}`, { headers: { Cookie } })).status).toBe(404);

    // Deleted and recreated: the old cookie must not unlock the new page.
    await call(`/api/admin/pages/${s}`, { method: "DELETE", headers: auth });
    await put(s, guide);
    expect(await (await call(`/api/gate/${s}`, { headers: { Cookie } })).text()).not.toContain("SECRET-BODY");
  });

  test("duplicate and concurrent claims store one signup; one email on two pages stores both", async () => {
    const [one, two] = [slug("one"), slug("two")];
    await put(one, guide);
    await put(two, guide);
    const email = `dup-${run}@example.com`;
    const results = await Promise.all([claim(one, email), claim(one, email.toUpperCase()), claim(one, email)]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    await claim(two, email);
    expect(await signups(one)).toHaveLength(1);
    expect(await signups(two)).toHaveLength(1);
    const csv = await (await call("/api/admin/contacts.csv", { headers: auth })).text();
    expect(csv.split(email).length - 1).toBe(1);
  });

  test("bad input and honeypot are rejected and stored nowhere", async () => {
    const s = slug("bad");
    await put(s, guide);
    expect((await claim(s, "not-an-email")).status).toBe(400);
    expect((await claim(s, "c@example.com", { name: "  " })).status).toBe(400);
    expect((await claim(s, "c@example.com", { website: "spam" })).status).toBe(400);
    expect(await signups(s)).toHaveLength(0);
  });

  test("formula names are neutralised in the CSV", async () => {
    const s = slug("csv");
    await put(s, guide);
    await claim(s, `csv-${run}@example.com`, { name: "=HYPERLINK(1)" });
    expect(await (await call("/api/admin/contacts.csv", { headers: auth })).text()).toContain(`"'=HYPERLINK(1)"`);
  });
});

describe("publishing", () => {
  test("cannot go live without a reward, take a bad slug, or overwrite on create", async () => {
    expect((await put(slug("empty"), { ...guide, bodyMd: "" })).status).toBe(400);
    expect((await put("Bad_Slug", guide)).status).toBe(400);
    expect((await put(slug("js"), { title: "x", rewardType: "redirect", redirectUrl: "javascript:alert(1)" })).status).toBe(400);
    await put(slug("taken"), guide);
    expect((await put(slug("taken"), guide, { "If-None-Match": "*" })).status).toBe(409);
  });

  test("file reward downloads only with a signed link", async () => {
    const s = slug("file");
    await put(s, { title: "resume template", rewardType: "file" });
    expect((await put(s, { status: "live" })).status).toBe(400);
    await call(`/api/admin/pages/${s}/file`, {
      method: "PUT",
      body: "<script>alert(1)</script>",
      headers: { ...auth, "Content-Type": "text/html", "X-File-Name": "x.html" },
    });
    expect((await put(s, { status: "live" })).status).toBe(200);
    const { reward } = (await (await claim(s, "d@example.com")).json()) as any;
    expect((await call(`/api/gate/${s}/file`)).status).toBe(403);
    const file = await call(reward.url);
    expect(file.status).toBe(200);
    expect(file.headers.get("content-disposition")).toStartWith("attachment");
    expect(file.headers.get("content-type")).toBe("application/octet-stream");
  });

  test("CLI publishes a guide that is immediately live", async () => {
    const s = slug("cli");
    const file = `${process.env.TMPDIR ?? "."}/gate-${run}.md`;
    await Bun.write(file, "# From the CLI");
    const out = await $`bun scripts/gate.ts publish ${s} --title "cli guide" --file ${file}`
      .env({ ...process.env, GATE_URL: BASE, GATE_TOKEN: vars.API_TOKEN })
      .text();
    expect(out).toContain(`Live: ${BASE}/content/${s}`);
    expect((await call(`/content/${s}`)).status).toBe(200);
    expect((await call(`/content/${slug("nope")}`)).status).toBe(404);
    expect((await call(`/${s}`)).status).toBe(404);
  });
});

describe("recreated slug", () => {
  test("does not show the deleted page's signups, and keeps the contact", async () => {
    const s = slug("redo");
    await put(s, guide);
    await claim(s, `redo-${run}@example.com`);
    await call(`/api/admin/pages/${s}`, { method: "DELETE", headers: auth });
    await put(s, guide);
    expect(await signups(s)).toHaveLength(0);
    expect(await (await call("/api/admin/contacts.csv", { headers: auth })).text()).toContain(`redo-${run}@example.com`);
  });
});
