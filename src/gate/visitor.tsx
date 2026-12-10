import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { DirectionProvider } from "@/components/foundations/direction/direction";
import { api, ApiError } from "@/gate/api";
import { action, Byline, Headline, quiet, Shell, SignupForm, Unlocked } from "@/gate/view";
import type { PublicPage } from "../../server/shared";
import "@/gate/gate.css";

const slug = location.pathname.match(/^\/content\/([^/]+)\/?$/i)?.[1].toLowerCase() ?? "";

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

  return <SignupForm page={page} pending={pending} error={error} onSubmit={submit} />;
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
        <Byline />
        <div className="flex flex-col gap-4">
          <Headline text={missing ? "This link isn't available." : "That didn't load."} />
          <p className={quiet}>{missing ? "Check the link from the video or DM and try again." : error.message}</p>
          {missing ? (
            <a href="https://jaxsonsprinkles.dev" className={`${action} mt-2`}>Visit my site</a>
          ) : (
            <button type="button" onClick={load} className={`${action} mt-2`}>Try again</button>
          )}
        </div>
      </Shell>
    );
  }

  if (!page) {
    return (
      <Shell>
        <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
          <Skeleton className="size-12 rounded-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-2xl" />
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
