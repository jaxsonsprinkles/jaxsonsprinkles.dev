#!/usr/bin/env bun
// Publish and manage gated links from the terminal. See .claude/skills/gate-link/SKILL.md.
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { linkPath, type AdminPage, type PageInput, type Signup } from "../server/shared";

const HELP = `Usage: bun run gate <command>

  publish <slug> --title "email format template" (--file guide.md | --url https://... | --attach file.pdf)
          [--headline ..] [--copy ..] [--button ..] [--draft]
  list
  show <slug>
  unpublish <slug>
  delete <slug>
  signups <slug>
  contacts            (CSV on stdout)

Config: GATE_URL and GATE_TOKEN, or ~/.config/jaxson-gate/config.json {"url": "...", "token": "..."}`;

const die = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const { values, positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: {
    title: { type: "string" },
    headline: { type: "string" },
    copy: { type: "string" },
    button: { type: "string" },
    file: { type: "string" },
    url: { type: "string" },
    attach: { type: "string" },
    draft: { type: "boolean" },
    help: { type: "boolean" },
  },
});
const [command, slug] = positionals;
if (values.help || !command) {
  console.log(HELP);
  process.exit(values.help ? 0 : 1);
}

const saved = await Bun.file(join(homedir(), ".config/jaxson-gate/config.json"))
  .json()
  .catch(() => ({}));
const base: string = (process.env.GATE_URL ?? saved.url ?? "https://go.jaxsonsprinkles.dev").replace(/\/$/, "");
const token: string = process.env.GATE_TOKEN ?? saved.token ?? die("No API token. Set GATE_TOKEN or write the config file.");

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(`${base}/api/admin/${path}`, {
    ...init,
    // Never forward the token to wherever a redirect points.
    redirect: "error",
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    die(`${response.status}: ${data?.error ?? response.statusText}`);
  }
  return response;
}
const get = async <T>(path: string) => (await request(path)).json() as Promise<T>;
const put = async (target: string, body: PageInput) =>
  (await request(`pages/${target}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => r.json())) as { page: AdminPage };

const needSlug = () => slug || die(`Missing slug.\n\n${HELP}`);

switch (command) {
  case "publish": {
    const target = needSlug();
    const sources = [values.file, values.url, values.attach].filter((v) => v !== undefined);
    if (sources.length > 1) die("Pick one of --file, --url or --attach.");

    const body: PageInput = {
      title: values.title,
      headline: values.headline,
      copy: values.copy,
      buttonLabel: values.button,
    };
    if (values.file !== undefined) {
      Object.assign(body, { rewardType: "markdown", bodyMd: await Bun.file(values.file).text() });
    }
    if (values.url !== undefined) Object.assign(body, { rewardType: "redirect", redirectUrl: values.url });

    if (values.attach !== undefined) {
      const attachment = Bun.file(values.attach);
      if (!(await attachment.exists())) die(`No such file: ${values.attach}`);
      // The page has to exist before a file can be attached. A live page stays live.
      await put(target, { ...body, rewardType: undefined });
      await request(`pages/${target}/file`, {
        method: "PUT",
        headers: { "Content-Type": attachment.type, "X-File-Name": encodeURIComponent(basename(values.attach)) },
        body: await attachment.arrayBuffer(),
      });
      body.rewardType = "file";
    }

    const { page } = await put(target, { ...body, status: values.draft ? "draft" : "live" });
    console.log(`${page.status === "live" ? "Live" : "Draft"}: ${base}${linkPath(page.slug)}`);
    break;
  }
  case "list": {
    const { pages } = await get<{ pages: AdminPage[] }>("pages");
    for (const p of pages) console.log(`${p.status.padEnd(5)}  ${String(p.signups).padStart(5)}  ${base}${linkPath(p.slug)}  ${p.title}`);
    if (!pages.length) console.log("No links yet.");
    break;
  }
  case "show":
    console.log(JSON.stringify((await get<{ page: AdminPage }>(`pages/${needSlug()}`)).page, null, 2));
    break;
  case "unpublish":
    await put(needSlug(), { status: "draft" });
    console.log(`Unpublished ${slug}.`);
    break;
  case "delete":
    await request(`pages/${needSlug()}`, { method: "DELETE" });
    console.log(`Deleted ${slug}. Collected emails are kept.`);
    break;
  case "signups": {
    const { signups } = await get<{ signups: Signup[] }>(`pages/${needSlug()}/signups`);
    for (const s of signups) console.log(`${s.createdAt}  ${s.email}  ${s.name}`);
    if (!signups.length) console.log("No signups yet.");
    break;
  }
  case "contacts":
    console.log(await (await request("contacts.csv")).text());
    break;
  default:
    die(HELP);
}
