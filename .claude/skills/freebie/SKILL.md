---
name: freebie
description: Create and publish a freebie (lead magnet) on go.jaxsonsprinkles.dev to post on Instagram, where a name and email unlock a guide, a link or a file. Use for "make a freebie", "lead magnet", "comment X and I'll send you Y", or to update, unpublish or check signups on an existing one.
---

# freebie

Turn what Jaxson says plus the resources they show into a live page at
`https://go.jaxsonsprinkles.dev/content/<slug>`. Publishing goes through an API and is live in
seconds: no commit, no deploy.

Run every command from the repo, whatever directory you started in:

    cd ~/Downloads/codingprojects/jaxsonsprinkles.dev

If `scripts/gate.ts` is missing there, say so and stop.

## 1. Gather

Read every resource in full: attachments, pasted text, files, links. Ask only if you truly cannot
tell what the person should receive.

Pick **one** reward type:

| They showed | Publish as |
|---|---|
| Text, template, prompts, checklist, code, several notes | `--file guide.md` (a guide on the page, the default) |
| A URL (Notion, Google Doc, Drive, GitHub, a tool) | `--url` |
| A finished PDF, image, zip or other file, up to 25 MB | `--attach` |

A page holds one reward. For several files, merge into one PDF or zip them. Guides cannot host
local images (hosted `https://` image URLs work), so use a PDF when local images matter.

## 2. Name it

- **slug**: the comment keyword, short, lowercase, dashes: `email`, `resume`.
- **title**: the thing, lowercase, because the headline is "Here's your {title}."
- `--copy` and `--button` default to "Enter your name and email and it's yours." and "Get it".
  Change them only when asked or when the default is wrong.

Run `bun run gate list`. **If the slug exists, stop and ask** unless the request was to update that
freebie. Publishing to it overwrites the page.

## 3. Write

Write to a scratch directory, never into the repo. **The repo is public**: committing a freebie
gives it away without the email.

For a guide:

- Start with the useful thing. No intro about what the guide is, no sign-off.
- Put anything they will copy in a fenced block; each block gets a Copy button.
- `##` for sections. The page already shows the headline, so no `#` title.
- Short lines and narrow tables; followers read this on a phone.
- Never open with "thanks". No em dashes, no emoji headings.
- Keep Jaxson's words and facts. Do not invent numbers, results or testimonials.

Before publishing, check for yourself:

- Every link returns something real to a signed-out visitor: `curl -sIL <url>`. A Google Doc or
  Notion page that lands on a sign-in screen is not shared. Say so and do not publish it.
- Nothing in it is private: keys, tokens, personal emails or phone numbers, other people's names,
  or someone else's paid material. If you find any, stop and ask.

## 4. Preview

Start a local server in the background and wait for `Ready` (leave it alone if 8788 already answers):

    bun run dev:gate

Publish the same thing locally, then screenshot both screens at phone width:

    (set -a; . ./.dev.vars; GATE_URL=http://localhost:8788 GATE_TOKEN="$API_TOKEN" \
      bun run gate publish <slug> --title "..." --file /path/guide.md)
    bun scripts/gate-shot.ts <slug>

Read both PNGs in `.screenshots/`. Fix clipped or overflowing text, broken markdown and awkward
headline wraps, then run it again. Stop the server when done.

## 5. Publish

Asking for the freebie is the go-ahead to publish it. One exception: if you wrote most of the
content yourself (a topic or a few bullets in, a guide out), show the unlocked screenshot and wait
for a yes, because it goes out under Jaxson's name. Skip the wait if they said to just ship it.

Same command as the preview, without the `GATE_URL`/`GATE_TOKEN` wrapper:

    bun run gate publish <slug> --title "email format template" --file /path/guide.md
    bun run gate publish <slug> --title "notion tracker" --url https://...
    bun run gate publish <slug> --title "resume template" --attach /path/resume.pdf

## 6. Check it is live

    curl -s -o /dev/null -w "%{http_code}\n" https://go.jaxsonsprinkles.dev/content/<slug>   # 200
    curl -s https://go.jaxsonsprinkles.dev/api/gate/<slug>                                  # headline, copy, button
    bun run gate show <slug>                                                                # status live, right content

**Never submit the form on the live page.** It adds a fake person to the real email list.

Reply with the URL, the unlocked screenshot, and one line to paste in the caption:
`Comment "<slug>" and I'll send you my <title>.` Jaxson sends the DM themselves; nothing here
automates Instagram.

## Other requests

- Edit: `bun run gate show <slug>` to get the current content, change it, publish to the same slug.
- `bun run gate unpublish <slug>`, `delete <slug>` (emails are kept), `signups <slug>`,
  `contacts` (CSV of every email; keep it out of the repo). Confirm before unpublish or delete.
- `--draft` saves without going live. On a live slug it takes the page offline.

## Auth

The CLI reads `~/.config/jaxson-gate/config.json`; local preview reads `.dev.vars`. Never print or
commit either. If one is missing or returns 401, see `GATE.md`.
