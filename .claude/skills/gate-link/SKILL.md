---
name: gate-link
description: Publish a gated guide link on go.jaxsonsprinkles.dev/content/<slug> (name and email unlock a markdown guide, a link, or a file). Use when asked to make, update, unpublish or check a lead-magnet link, "comment X and I'll send you Y" page, or its signups.
---

# gate-link

Links go live in seconds through the API. No deploy.

1. Pick the slug (short, matches the comment keyword, e.g. `email`) and the title: the thing they get, lowercase, so "Here's your {title}." reads right.
2. Check it's free: `bun run gate list`. Publishing to an existing slug overwrites that page.
3. For a guide, write markdown to a temp file. Put anything they should copy in a ``` block. Show the user the content before publishing unless they wrote it.
4. Publish:
   - Guide: `bun run gate publish email --title "email format template" --file guide.md`
   - Link: `bun run gate publish notion --title "notion tracker" --url https://...`
   - File: `bun run gate publish resume --title "resume template" --attach resume.pdf`
   - Add `--draft` to preview first.
5. `curl -s -o /dev/null -w "%{http_code}" <url>` should print 200. Give the user the URL.

Other: `show`, `unpublish`, `delete`, `signups <slug>`, `contacts`.

Copy rules: never open with "thanks", no em dashes.

Auth: `~/.config/jaxson-gate/config.json` (`{"url","token"}`). Never print the token or commit it.
