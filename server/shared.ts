// Types and rules shared by the Worker, the admin UI and the CLI.
export type RewardType = "markdown" | "redirect" | "file";
export type Status = "draft" | "live";

export interface PageInput {
  title?: string;
  headline?: string;
  copy?: string;
  buttonLabel?: string;
  rewardType?: RewardType;
  bodyMd?: string;
  redirectUrl?: string;
  status?: Status;
}

export interface AdminPage extends Required<PageInput> {
  slug: string;
  fileName: string;
  signups: number;
  createdAt: string;
  updatedAt: string;
}

export interface Signup {
  name: string;
  email: string;
  slug: string;
  createdAt: string;
}

export type Reward =
  | { type: "markdown"; body: string }
  | { type: "redirect"; url: string }
  | { type: "file"; url: string; name: string };

export interface PublicPage {
  slug: string;
  headline: string;
  copy: string;
  buttonLabel: string;
  reward?: Reward;
}

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

// Where a gate link lives on the site: /content/<slug>.
export const linkPath = (slug: string) => `/content/${slug}`;
export const defaultHeadline = (title: string) => `Here's your ${title}.`;
export const DEFAULT_COPY = "Enter your name and email and it's yours.";
export const DEFAULT_BUTTON = "Get it";
