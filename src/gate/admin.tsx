import { RiAddLine, RiArrowLeftLine, RiCheckLine, RiDeleteBinLine, RiDownloadLine, RiExternalLinkLine, RiEyeLine, RiFileCopyLine } from "@remixicon/react";
import { StrictMode, useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Chip } from "@/components/base/badges/chip";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { AlertDialog } from "@/components/base/modal/modal";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "@/components/base/table/table";
import { Textarea } from "@/components/base/textarea/textarea";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { api, ApiError } from "@/gate/api";
import { Preview } from "@/gate/preview";
import { DEFAULT_BUTTON, DEFAULT_COPY, defaultHeadline, linkPath, SLUG_PATTERN, type AdminPage, type RewardType, type Signup } from "../../server/shared";
import "@/gate/gate.css";

const card = "rounded-3xl border border-border-button-default bg-background-primary-default";

const link = (slug: string) => `${location.origin}${linkPath(slug)}`;

// Back/forward and refresh keep your place: #new, #edit/<slug>.
function useHash() {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const update = () => setHash(location.hash.slice(1));
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  return hash;
}

function CopyLink({ slug }: { slug: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <Button
      variant="secondary"
      size="small"
      leadingIcon={state === "copied" ? RiCheckLine : RiFileCopyLine}
      onClick={() => {
        navigator.clipboard.writeText(link(slug)).then(
          () => setState("copied"),
          () => setState("failed"),
        );
        setTimeout(() => setState("idle"), 2000);
      }}
    >
      {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy link"}
    </Button>
  );
}

const ErrorText = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-body-regular text-text-error-primary">{children}</p>
);

function LoadFailed({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className={`${card} flex flex-col items-start gap-3 p-6`}>
      <ErrorText>{message}</ErrorText>
      <Button variant="secondary" onClick={retry}>Try again</Button>
    </div>
  );
}

// Loads once per path; a 401 anywhere drops back to the login screen.
function useLoad<T>(path: string | null, onSignedOut: () => void) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const load = useCallback(() => {
    if (!path) return;
    setError("");
    api<T>(path).then(setData, (e: ApiError) => (e.status === 401 ? onSignedOut() : setError(e.message)));
  }, [path, onSignedOut]);
  useEffect(load, [load]);
  return { data, error, load };
}

function Login({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setPending(true);
    setError("");
    try {
      await api("admin/login", { method: "POST", json: { password } });
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <form onSubmit={submit} className={`${card} flex w-full max-w-sm flex-col gap-4 p-6 sm:p-8`}>
        <h1 className="text-title-2-medium">Admin</h1>
        <Input label="Password" name="password" type="password" autoComplete="current-password" isRequired autoFocus />
        {error && <ErrorText>{error}</ErrorText>}
        <Button type="submit" disabled={pending} className="h-11">{pending ? "Signing in…" : "Sign in"}</Button>
      </form>
    </div>
  );
}

function PageList({ onSignedOut }: { onSignedOut: () => void }) {
  const { data, error, load } = useLoad<{ pages: AdminPage[] }>("admin/pages", onSignedOut);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-title-2-medium">Links</h1>
        <div className="flex gap-2">
          <ButtonLink href="/api/admin/contacts.csv" variant="secondary" leadingIcon={RiDownloadLine}>Export emails</ButtonLink>
          <ButtonLink href="#new" leadingIcon={RiAddLine}>New link</ButtonLink>
        </div>
      </div>

      {error ? (
        <LoadFailed message={error} retry={load} />
      ) : !data ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : !data.pages.length ? (
        <div className={`${card} flex flex-col items-start gap-3 p-6`}>
          <p className="text-headline-medium">No links yet</p>
          <p className="text-body-regular text-text-secondary">Create one, publish it, and paste the URL into your DMs.</p>
          <ButtonLink href="#new" leadingIcon={RiAddLine}>New link</ButtonLink>
        </div>
      ) : (
        <ul className={`${card} divide-y divide-separator-border overflow-hidden`}>
          {data.pages.map((page) => (
            <li key={page.slug} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <a
                href={`#edit/${page.slug}`}
                className="min-w-0 rounded-md outline-none hover:opacity-70 focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                <span className="block truncate text-headline-medium">{page.title}</span>
                <span className="block truncate text-body-regular text-text-secondary">{linkPath(page.slug)}</span>
              </a>
              <div className="flex shrink-0 items-center gap-3">
                <Chip color={page.status === "live" ? "lime" : "gray"} variant="caption">{page.status === "live" ? "Live" : "Draft"}</Chip>
                <span className="text-body-regular tabular-nums text-text-secondary">
                  {page.signups} {page.signups === 1 ? "signup" : "signups"}
                </span>
                <CopyLink slug={page.slug} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Signups({ slug, onSignedOut }: { slug: string; onSignedOut: () => void }) {
  const { data, error, load } = useLoad<{ signups: Signup[] }>(`admin/pages/${slug}/signups`, onSignedOut);
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-headline-medium">Signups</h2>
      {error ? (
        <LoadFailed message={error} retry={load} />
      ) : !data ? (
        <Skeleton className="h-20 w-full" />
      ) : !data.signups.length ? (
        <p className="text-body-regular text-text-secondary">Nobody yet. They'll show up here as soon as someone fills in the form.</p>
      ) : (
        <div className={`${card} overflow-hidden p-2`}>
          <Table aria-label="Signups" size="sm">
            <TableHeader>
              <TableColumn isRowHeader>Name</TableColumn>
              <TableColumn>Email</TableColumn>
              <TableColumn>Date</TableColumn>
            </TableHeader>
            <TableBody>
              {data.signups.map((s) => (
                <TableRow key={s.email} id={s.email}>
                  <TableCell>{s.name}</TableCell>
                  <TableCell>{s.email}</TableCell>
                  <TableCell>{new Date(s.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

const blank = { slug: "", title: "", headline: "", copy: "", buttonLabel: "", rewardType: "markdown" as RewardType, bodyMd: "", redirectUrl: "" };

function Editor({ slug, onSignedOut }: { slug?: string; onSignedOut: () => void }) {
  const { data, error: loadError, load } = useLoad<{ page: AdminPage }>(slug ? `admin/pages/${slug}` : null, onSignedOut);
  const [saved, setSaved] = useState<AdminPage>();
  const [form, setForm] = useState(blank);
  const [file, setFile] = useState<File>();
  const [previewing, setPreviewing] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ error?: boolean; text: string }>();

  const adopt = (page: AdminPage) => {
    setSaved(page);
    setForm({ ...blank, ...page });
  };
  useEffect(() => {
    if (data) adopt(data.page);
  }, [data]);

  const set = (key: keyof typeof blank) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const fail = (e: ApiError) => (e.status === 401 ? onSignedOut() : setMessage({ error: true, text: e.message }));

  async function save(status: "draft" | "live") {
    const target = saved?.slug ?? form.slug;
    if (!SLUG_PATTERN.test(target)) return setMessage({ error: true, text: "Add a slug using lowercase letters, numbers and dashes." });
    setPending(true);
    setMessage(undefined);
    const { slug: _, ...fields } = form;
    const put = (body: object, create?: boolean) =>
      api<{ page: AdminPage }>(`admin/pages/${target}`, {
        method: "PUT",
        json: body,
        headers: create ? { "If-None-Match": "*" } : undefined,
      });
    try {
      let page = saved;
      // A new file has to exist before the page can go live.
      if (form.rewardType === "file" && file) {
        if (!page) {
          page = (await put({ ...fields, status: "draft" }, true)).page;
          setSaved(page);
        }
        await api(`admin/pages/${target}/file`, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type || "application/octet-stream", "X-File-Name": encodeURIComponent(file.name) },
        });
        setFile(undefined);
      }
      const result = await put({ ...fields, status }, !page);
      adopt(result.page);
      history.replaceState(null, "", `#edit/${target}`);
      setMessage({ text: status === "live" ? "Published. It's live now." : "Saved as a draft." });
    } catch (e) {
      fail(e as ApiError);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    try {
      await api(`admin/pages/${saved!.slug}`, { method: "DELETE" });
      location.hash = "";
    } catch (e) {
      fail(e as ApiError);
      throw e;
    }
  }

  const back = (
    <ButtonLink href="#" variant="ghost" size="small" leadingIcon={RiArrowLeftLine} className="mb-4 -ms-2">All links</ButtonLink>
  );

  if (slug && !saved) {
    return (
      <>
        {back}
        {loadError ? <LoadFailed message={loadError} retry={load} /> : <Skeleton className="h-96 w-full" />}
      </>
    );
  }

  const live = saved?.status === "live";

  return (
    <>
      {back}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-title-2-medium">{saved ? saved.slug : "New link"}</h1>
          {saved && <Chip color={live ? "lime" : "gray"} variant="caption">{live ? "Live" : "Draft"}</Chip>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="small" leadingIcon={RiEyeLine} onClick={() => setPreviewing(true)}>Preview</Button>
          {saved && live && (
            <ButtonLink href={link(saved.slug)} target="_blank" variant="ghost" size="small" trailingIcon={RiExternalLinkLine}>View</ButtonLink>
          )}
          {saved && <CopyLink slug={saved.slug} />}
        </div>
      </div>

      <form
        className={`${card} flex flex-col gap-5 p-5 sm:p-6`}
        onSubmit={(e) => {
          e.preventDefault();
          save("live");
        }}
      >
        <Input
          label="Slug"
          value={form.slug}
          onChange={(v) => set("slug")(v.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
          autoComplete="off"
          // Examples here avoid the e-word, or Safari offers to autofill your address.
          placeholder="resume"
          hint={saved ? "Fixed once created, so links you've shared keep working." : `${location.host}${linkPath(form.slug || "resume")}`}
          isReadOnly={!!saved}
        />
        <Input
          label="What they're getting"
          value={form.title}
          onChange={set("title")}
          autoComplete="off"
          placeholder="resume template"
          isRequired
          maxLength={120}
        />

        <div className="flex flex-col gap-1.5">
          <span className="text-body-medium text-text-secondary">Reward</span>
          <SegmentedControl
            aria-label="Reward type"
            selectedKeys={[form.rewardType]}
            onSelectionChange={(keys) => set("rewardType")(String([...keys][0]))}
          >
            <SegmentedControlItem id="markdown">Guide</SegmentedControlItem>
            <SegmentedControlItem id="redirect">Link</SegmentedControlItem>
            <SegmentedControlItem id="file">File</SegmentedControlItem>
          </SegmentedControl>
        </div>

        {form.rewardType === "markdown" && (
          <Textarea
            label="Guide (Markdown)"
            value={form.bodyMd}
            onChange={set("bodyMd")}
            rows={12}
            resize="vertical"
            hint="Wrap a template in ``` to give it a copy button."
          />
        )}
        {form.rewardType === "redirect" && (
          <Input label="Link to open" type="url" value={form.redirectUrl} onChange={set("redirectUrl")} placeholder="https://docs.google.com/…" />
        )}
        {form.rewardType === "file" && (
          <label className="flex flex-col gap-1.5">
            <span className="text-body-medium text-text-secondary">File (PDF or anything else, up to 25 MB)</span>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0])}
              className="w-full rounded-xl border border-border-button-default p-2 text-body-regular text-text-secondary file:me-3 file:min-h-8 file:cursor-pointer file:rounded-lg file:border-0 file:bg-background-tertiary-default file:px-3 file:text-text-primary"
            />
            {saved?.fileName && !file && <span className="text-caption-1-medium break-all text-text-tertiary">Current: {saved.fileName}</span>}
          </label>
        )}

        <details className="rounded-xl border border-border-button-default px-4">
          <summary className="cursor-pointer py-3 text-body-medium text-text-secondary">Customize the card text</summary>
          <div className="flex flex-col gap-4 pb-4">
            <Input label="Headline" value={form.headline} onChange={set("headline")} autoComplete="off" placeholder="Here's your …" maxLength={160} />
            <Textarea label="Text under it" value={form.copy} onChange={set("copy")} placeholder="Leave empty for the usual line" rows={2} maxLength={600} />
            <Input label="Button" value={form.buttonLabel} onChange={set("buttonLabel")} autoComplete="off" placeholder={DEFAULT_BUTTON} maxLength={40} />
          </div>
        </details>

        {message &&
          (message.error ? (
            <ErrorText>{message.text}</ErrorText>
          ) : (
            <p role="status" className="text-body-regular text-text-secondary">{message.text}</p>
          ))}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={pending} className="h-11">{pending ? "Saving…" : live ? "Save changes" : "Publish"}</Button>
          <Button variant="secondary" disabled={pending} onClick={() => save("draft")} className="h-11">
            {live ? "Unpublish" : "Save draft"}
          </Button>
          {saved && (
            <Button
              variant="ghost"
              iconOnly
              leadingIcon={RiDeleteBinLine}
              aria-label="Delete link"
              disabled={pending}
              onClick={() => setConfirming(true)}
              className="ms-auto size-11"
            />
          )}
        </div>
      </form>

      <Preview
        isOpen={previewing}
        onOpenChange={setPreviewing}
        page={{
          slug: saved?.slug ?? form.slug,
          headline: form.headline || defaultHeadline(form.title || "resume template"),
          copy: form.copy || DEFAULT_COPY,
          buttonLabel: form.buttonLabel || DEFAULT_BUTTON,
          reward:
            form.rewardType === "markdown"
              ? { type: "markdown", body: form.bodyMd.trim() ? form.bodyMd : "Your guide shows up here." }
              : form.rewardType === "redirect"
                ? { type: "redirect", url: form.redirectUrl }
                : { type: "file", url: "", name: file?.name ?? (saved?.fileName || "No file chosen yet") },
        }}
      />

      <AlertDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${saved?.slug}?`}
        description="The link stops working. Emails you've collected are kept."
        confirmLabel="Delete"
        onConfirm={remove}
      />

      {saved && <Signups slug={saved.slug} onSignedOut={onSignedOut} />}
    </>
  );
}

function App() {
  const [signedIn, setSignedIn] = useState<boolean>();
  const [error, setError] = useState("");
  const hash = useHash();
  const signedOut = useCallback(() => setSignedIn(false), []);
  const [everSignedIn, setEverSignedIn] = useState(false);
  useEffect(() => {
    if (signedIn) setEverSignedIn(true);
  }, [signedIn]);

  const check = () => {
    setError("");
    api<{ signedIn: boolean }>("admin/session").then((r) => setSignedIn(r.signedIn), (e: ApiError) => setError(e.message));
  };
  useEffect(check, []);

  if (error) return <div className="mx-auto max-w-sm p-4 pt-24"><LoadFailed message={error} retry={check} /></div>;
  if (signedIn === undefined) return null;
  const editing = hash.startsWith("edit/") ? hash.slice(5) : undefined;
  const inEditor = hash === "new" || !!editing;
  const login = !signedIn && <Login onDone={() => setSignedIn(true)} />;
  // A session that expires mid-edit hides the editor instead of unmounting it, so nothing typed is lost.
  if (login && !(everSignedIn && inEditor)) return login;

  return (
    <>
      {login}
      <main hidden={!signedIn} className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      {inEditor ? (
        <Editor key={editing ?? "new"} slug={editing} onSignedOut={signedOut} />
      ) : (
        <>
          <PageList onSignedOut={signedOut} />
          <Button
            variant="ghost"
            size="small"
            className="mt-6"
            onClick={() => api("admin/logout", { method: "POST" }).then(signedOut, (e) => setError(e.message))}
          >
            Sign out
          </Button>
        </>
      )}
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DirectionProvider locale="en-US">
      <App />
    </DirectionProvider>
  </StrictMode>,
);
