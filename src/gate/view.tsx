// What a visitor sees. Shared by the live page and the admin preview.
import { RiArrowRightUpLine, RiDownloadLine } from "@remixicon/react";
import { createContext, useContext, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Guide } from "@/gate/guide";
import type { PublicPage } from "../../server/shared";

// The admin preview draws these inside a small frame, so height follows the frame, not the window.
export const Framed = createContext(false);

export function Shell({ wide, children }: { wide?: boolean; children: ReactNode }) {
  const framed = useContext(Framed);
  return (
    <div className={`flex flex-col items-center px-6 py-10 ${framed ? "min-h-full" : "min-h-dvh sm:py-16"}`}>
      <main className={wide ? "w-full max-w-xl" : "my-auto w-full max-w-sm"}>{children}</main>
    </div>
  );
}

// A face, not a logo: this page continues a DM from a person.
export const Byline = () => (
  <div className="mb-6 flex items-center gap-3">
    <img src="/avatar.jpg" alt="" width={56} height={56} className="size-14 rounded-full object-cover" />
    <span className="text-body-medium text-text-secondary">Jaxson Sprinkles</span>
  </div>
);

const LEAD = "Here's your ";

// Two-tone like the home page: the lead-in recedes, the thing you're getting stands out.
export function Headline({ text }: { text: string }) {
  const lead = text.startsWith(LEAD) ? LEAD : "";
  return (
    <h1 className="text-[2rem] leading-[1.2] font-medium tracking-[-0.03em] text-balance break-words text-text-primary">
      {lead && <span className="text-text-tertiary">{lead}</span>}
      {text.slice(lead.length)}
    </h1>
  );
}

// Flat tint, no gradient or shadow.
export const action =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent-100 px-4 text-headline-medium text-accent-700 " +
  "outline-none transition-colors hover:bg-accent-200 focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-wait disabled:opacity-60";

export const quiet = "text-body-regular text-pretty break-words text-text-secondary";

export function Unlocked({ page }: { page: PublicPage }) {
  const reward = page.reward!;

  if (reward.type === "markdown") {
    return (
      <Shell wide>
        <Byline />
        <article>
          <header className="mb-8 border-b border-separator-border pb-8">
            <Headline text={page.headline} />
          </header>
          <Guide body={reward.body} />
        </article>
      </Shell>
    );
  }

  return (
    <Shell>
      <Byline />
      <div className="flex flex-col gap-6">
        <Headline text={page.headline} />
        {reward.type === "redirect" ? (
          <a href={reward.url} className={action}>
            Open it
            <RiArrowRightUpLine className="size-5" aria-hidden />
          </a>
        ) : (
          <div className="flex flex-col gap-3">
            <a href={reward.url} className={action}>
              Open file
              <RiDownloadLine className="size-5" aria-hidden />
            </a>
            <p className="text-center text-caption-1-medium break-all text-text-tertiary">{reward.name}</p>
          </div>
        )}
      </div>
    </Shell>
  );
}

// One grouped block with a hairline between rows, instead of two boxed fields.
function Field({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex h-14 cursor-text items-center gap-3 px-4">
      <span className="w-12 shrink-0 text-body-medium text-text-secondary">{label}</span>
      {/* 16px keeps iOS from zooming on focus. */}
      <input {...props} className="h-full min-w-0 flex-1 bg-transparent text-[1rem] text-text-primary outline-none placeholder:text-text-placeholder" />
    </label>
  );
}

export function SignupForm({ page, pending, error, onSubmit }: {
  page: PublicPage;
  pending?: boolean;
  error?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <Shell>
      <Byline />
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="mb-2 flex flex-col gap-3">
          <Headline text={page.headline} />
          <p className={quiet}>{page.copy}</p>
        </div>
        <div className="divide-y divide-separator-border overflow-hidden rounded-2xl border border-border-button-default transition-colors focus-within:border-accent-500">
          <Field label="Name" name="name" autoComplete="name" placeholder="Your name" maxLength={100} required />
          <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required />
        </div>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -start-[9999px] size-px opacity-0" />
        {error && (
          <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>
        )}
        <button type="submit" disabled={pending} className={action}>
          {pending ? "One sec…" : page.buttonLabel}
        </button>
      </form>
    </Shell>
  );
}
