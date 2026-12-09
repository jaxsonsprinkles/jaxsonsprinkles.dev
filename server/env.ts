import type { D1Database, KVNamespace } from "@cloudflare/workers-types";

export interface Env {
  DB: D1Database;
  FILES: KVNamespace;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  API_TOKEN?: string;
}

export interface PageRow {
  id: number;
  slug: string;
  title: string;
  headline: string;
  copy: string;
  button_label: string;
  reward_type: "markdown" | "redirect" | "file";
  body_md: string;
  redirect_url: string;
  file_key: string;
  file_name: string;
  file_type: string;
  status: "draft" | "live";
  created_at: string;
  updated_at: string;
}
