import { RiArrowRightUpLine, RiDownloadLine } from "@remixicon/react";
import { StrictMode, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { api, ApiError } from "@/gate/api";
import { Guide } from "@/gate/guide";
import type { PublicPage } from "../../server/shared";
import "@/gate/gate.css";

const slug = location.pathname.split("/").filter(Boolean)[0]?.toLowerCase() ?? "";

function Shell({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-8 sm:px-6 sm:py-12">
      <main className={wide ? "w-full max-w-2xl" : "my-auto w-full max-w-md"}>{children}</main>
      <footer className="mt-8 text-caption-1-medium text-text-tertiary">
        <a
          href="https://jaxsonsprinkles.dev"
          className="inline-block rounded-md px-2 py-3 outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          jaxsonsprinkles.dev
        </a>
      </footer>
    </div>
  );
}

const card = "rounded-3xl border border-border-button-default bg-background-primary-default p-6 sm:p-8";
const heading = "text-title-2-medium text-balance break-words text-text-primary";

function Unlocked({ page }: { page: PublicPage }) {
  const reward = page.reward!;

  if (reward.type === "markdown") {
    return (
      <Shell wide>
        <article className={card}>
          <h1 className="text-body-medium mb-6 border-b border-separator-border pb-4 break-words text-text-secondary">
            {page.headline}
          </h1>
          <Guide body={reward.body} />
        </article>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className={`${card} flex flex-col gap-5`}>
        <h1 className={heading}>{page.headline}</h1>
        {reward.type === "redirect" ? (
          <ButtonLink href={reward.url} trailingIcon={RiArrowRightUpLine} className="h-11 w-full">
            Open it
          </ButtonLink>
        ) : (
          <>
            <p className="text-body-regular break-all text-text-secondary">{reward.name}</p>
            <ButtonLink href={reward.url} leadingIcon={RiDownloadLine} className="h-11 w-full">
              Open file
            </ButtonLink>
          </>
        )}
      </div>
    </Shell>
  );
}

function Form({ page, onUnlock }: { page: PublicPage; onUnlock: (page: PublicPage) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const next = await api<PublicPage>(`gate/${slug}/claim`, { method: "POST", json: values });
      onUnlock(next);
      // Straight to the guide when it lives elsewhere.
      if (next.reward?.type === "redirect") location.assign(next.reward.url);
    } catch (e) {
      setError((e as Error).message);
      setPending(false);
    }
  }

  return (
    <Shell>
      <form onSubmit={submit} className={`${card} flex flex-col gap-4`}>
        <div className="mb-1 flex flex-col gap-2">
          <h1 className={heading}>{page.headline}</h1>
          <p className="text-body-regular text-pretty break-words text-text-secondary">{page.copy}</p>
        </div>
        <Input label="Name" name="name" autoComplete="name" placeholder="Your name" maxLength={100} isRequired />
        <Input label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} isRequired />
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -start-[9999px] size-px opacity-0" />
        {error && (
          <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>
        )}
        <Button type="submit" disabled={pending} className="mt-1 h-11 w-full">
          {pending ? "One sec…" : page.buttonLabel}
        </Button>
        <p className="text-caption-1-medium text-center text-balance text-text-tertiary">
          I may email you now and then. Unsubscribe anytime.
        </p>
      </form>
    </Shell>
  );
}

function App() {
  const [page, setPage] = useState<PublicPage>();
  const [error, setError] = useState<ApiError>();

  const load = () => {
    setError(undefined);
    api<PublicPage>(`gate/${slug}`).then(setPage, setError);
  };
  useEffect(load, []);

  if (error) {
    const missing = error.status === 404;
    return (
      <Shell>
        <div className={`${card} flex flex-col items-start gap-3`}>
          <h1 className={heading}>{missing ? "This link isn't available." : "That didn't load."}</h1>
          <p className="text-body-regular text-text-secondary">
            {missing ? "Check the link from the video or DM and try again." : error.message}
          </p>
          {missing ? (
            <ButtonLink href="https://jaxsonsprinkles.dev" variant="secondary" className="h-11">Visit my site</ButtonLink>
          ) : (
            <Button variant="secondary" onClick={load} className="h-11">Try again</Button>
          )}
        </div>
      </Shell>
    );
  }

  if (!page) {
    return (
      <Shell>
        <div className={`${card} flex flex-col gap-4`} aria-busy="true" aria-label="Loading">
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </Shell>
    );
  }

  return page.reward ? <Unlocked page={page} /> : <Form page={page} onUnlock={setPage} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DirectionProvider locale="en-US">
      <App />
    </DirectionProvider>
  </StrictMode>,
);
