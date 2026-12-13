# go.jaxsonsprinkles.dev (gated links)

Someone enters their name and email and gets a guide, a link or a file. Links look like
`https://go.jaxsonsprinkles.dev/content/<slug>`.

Separate from the main site: Cloudflare Pages Functions, D1 (data), KV (files).

## Make a link

Publishing is instant. No deploy, no commit.

**In the browser:** open `https://go.jaxsonsprinkles.dev/admin`, sign in, press New link.

1. Slug: the end of the URL, e.g. `email` for `/content/email`.
2. What they're getting: e.g. `email format template`. The page headline becomes "Here's your email format template."
3. Pick Guide (markdown), Link or File, and add it.
4. Press Preview to see both screens a visitor gets, including unsaved edits.
5. Publish, then copy the link.

**From the terminal** (in this repo):

    bun run gate publish email  --title "email format template" --file guide.md
    bun run gate publish notion --title "notion tracker" --url https://...
    bun run gate publish resume --title "resume template" --attach resume.pdf

Add `--draft` to save without going live. Publishing an existing slug overwrites it.

Also: `bun run gate list`, `show <slug>`, `unpublish <slug>`, `delete <slug>`, `signups <slug>`,
`contacts` (CSV of every email). `bun run gate --help` lists all options.

**With an agent:** say what you want and show it the material, e.g. "make a freebie called email
from this template: <paste>". The `freebie` skill (`.claude/skills/freebie`) writes it, previews it
at phone width, publishes it and checks it is live. To use it from any folder:

    ln -s "$PWD/.claude/skills/freebie" ~/.claude/skills/freebie

## First-time setup (once)

You need a Cloudflare account (free plan is enough) and [bun](https://bun.sh). Run everything from this repo.

**1. Sign in.** `jaxsonsprinkles.dev` already uses Cloudflare nameservers, so a Cloudflare account
already holds its DNS. Sign in with **that** account, so the subdomain can be added in one click.
You can check at dash.cloudflare.com that the domain is listed. Nothing changes at Name.com.

    bun install
    bunx wrangler login

**2. Create the storage.** Each command prints an id. Paste it over the zeros in `wrangler.toml`
(`database_id`, then the KV `id`). If wrangler offers to edit the config for you, say no.

    bunx wrangler d1 create jaxson-gate
    bunx wrangler kv namespace create FILES

**3. Create the project.**

    bunx wrangler pages project create jaxson-gate --production-branch master

**4. Set the three secrets.** First your admin password (long and unique, you'll be prompted):

    bunx wrangler pages secret put ADMIN_PASSWORD --project-name jaxson-gate

Then the session key, and the CLI token, which is also saved on this computer for the CLI and agents:

    openssl rand -hex 32 | bunx wrangler pages secret put SESSION_SECRET --project-name jaxson-gate

    TOKEN=$(openssl rand -hex 32)
    echo "$TOKEN" | bunx wrangler pages secret put API_TOKEN --project-name jaxson-gate
    mkdir -p ~/.config/jaxson-gate
    printf '{"url":"https://go.jaxsonsprinkles.dev","token":"%s"}\n' "$TOKEN" > ~/.config/jaxson-gate/config.json
    chmod 600 ~/.config/jaxson-gate/config.json
    unset TOKEN

**5. Deploy.**

    bun run deploy:gate

**6. Add the subdomain.** In the Cloudflare dashboard: Workers & Pages, jaxson-gate, Custom domains,
Set up a custom domain, `go.jaxsonsprinkles.dev`. Cloudflare adds the DNS record. Wait until it says Active.

**7. Check it.** Sign in at `/admin`, make a test link, open it on your phone from an Instagram DM, then delete it.

## Later

- Code changes: `bun run deploy:gate`. Pushing to `master` only deploys the main site.
- New computer: repeat the `TOKEN` block in step 4, then deploy so the new token takes effect.
- Forgot the admin password: run the `ADMIN_PASSWORD` command again, then deploy.

## Local development

Create `.dev.vars` (ignored by git) with `ADMIN_PASSWORD`, `SESSION_SECRET` (32+ chars) and `API_TOKEN`, then:

    bun run dev:gate    # http://localhost:8788
    bun run test:gate   # in a second terminal
