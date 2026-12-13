#!/usr/bin/env bun
// Phone-width screenshots of a freebie, before and after sign-up, from a local `bun run dev:gate`.
// Local only, so a preview never adds a fake person to the real email list.
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const slug = process.argv[2];
if (!slug) throw new Error("Usage: bun scripts/gate-shot.ts <slug>");
const BASE = process.env.GATE_URL ?? "http://localhost:8788";
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) throw new Error("Only runs against a local server.");

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const profile = await mkdtemp(join(tmpdir(), "gate-shot-"));
const chrome = Bun.spawn(
  [CHROME, "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", "about:blank"],
  { stdout: "ignore", stderr: "ignore" },
);

try {
  const port = await waitFor(async () => (await Bun.file(join(profile, "DevToolsActivePort")).text()).split("\n")[0]);
  const targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
  const socket = new WebSocket(targets.find((t) => t.type === "page")!.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => ((socket.onopen = resolve), (socket.onerror = reject)));

  let id = 0;
  const pending = new Map<number, (message: any) => void>();
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    pending.get(message.id)?.(message);
  };
  const send = (method: string, params: object = {}) =>
    new Promise<any>((resolve, reject) => {
      pending.set(++id, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression: string) =>
    (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.value;

  const phone = { width: 390, deviceScaleFactor: 2, mobile: true };
  async function shoot(name: string) {
    await waitFor(() => run(`document.querySelector("h1") && [...document.images].every((i) => i.complete)`));
    await run("document.fonts.ready.then(() => true)");
    await send("Emulation.setDeviceMetricsOverride", { ...phone, height: 844 });
    const { cssContentSize } = await send("Page.getLayoutMetrics");
    await send("Emulation.setDeviceMetricsOverride", { ...phone, height: Math.ceil(cssContentSize.height) });
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    const path = join(".screenshots", `${slug}-${name}.png`);
    await Bun.write(path, Buffer.from(data, "base64"));
    const overflow = await run("document.documentElement.scrollWidth > document.documentElement.clientWidth");
    console.log(`${path}${overflow ? "  WARNING: scrolls sideways on a phone" : ""}`);
  }

  await mkdir(".screenshots", { recursive: true });
  await send("Emulation.setDeviceMetricsOverride", { ...phone, height: 844 });
  await send("Page.navigate", { url: `${BASE}/content/${slug}` });
  await shoot("form");

  const status = await run(
    `fetch(${JSON.stringify(`/api/gate/${slug}/claim`)}, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Preview Person", email: "preview@example.com" }) }).then((r) => r.status)`,
  );
  if (status !== 200) throw new Error(`Sign-up failed with ${status}. Is ${slug} published on the local server?`);
  await run("window.__old = true");
  await send("Page.reload");
  await waitFor(() => run("!window.__old && !document.querySelector('form') && !!document.querySelector('h1')"));
  await shoot("unlocked");
  socket.close();
} finally {
  chrome.kill();
  await chrome.exited;
  await rm(profile, { recursive: true, force: true });
}

async function waitFor<T>(check: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 100; i++) {
    const value = await check().catch(() => undefined);
    if (value) return value as T;
    await Bun.sleep(100);
  }
  throw new Error("Timed out waiting for the page.");
}
