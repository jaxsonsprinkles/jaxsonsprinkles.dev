# go.jaxsonsprinkles.dev (gated links)

Name and email unlock a guide, a link or a file. Separate from the main site: Cloudflare Pages Functions, D1 (data), KV (files).
Admin: `/admin`. CLI: `bun run gate --help`. Agent skill: `.claude/skills/gate-link`.

## Local

Create `.dev.vars` (ignored by git) with `ADMIN_PASSWORD`, `SESSION_SECRET` (32+ chars) and `API_TOKEN`, then:

    bun run dev:gate    # http://localhost:8788
    bun run test:gate   # in a second terminal

## First deploy

    bunx wrangler login
    bunx wrangler d1 create jaxson-gate          # paste database_id into wrangler.toml
    bunx wrangler kv namespace create FILES      # paste id into wrangler.toml
    bunx wrangler pages project create jaxson-gate --production-branch master
    bunx wrangler pages secret put ADMIN_PASSWORD   # long and unique
    bunx wrangler pages secret put SESSION_SECRET   # openssl rand -hex 32
    bunx wrangler pages secret put API_TOKEN        # openssl rand -hex 32
    bun run deploy:gate

Then in the Cloudflare dashboard: Workers & Pages, jaxson-gate, Custom domains, add `go.jaxsonsprinkles.dev`.
The domain's nameservers are already Cloudflare's, so the DNS record is managed there, not at Name.com.

For the CLI, write `~/.config/jaxson-gate/config.json` (`chmod 600`):

    {"url": "https://go.jaxsonsprinkles.dev", "token": "<API_TOKEN>"}

## Later deploys

`bun run deploy:gate`. Pushing to `master` only deploys the main site. Publishing links needs no deploy.
