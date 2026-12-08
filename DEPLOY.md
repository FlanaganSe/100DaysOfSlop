# Deploying

**Push to `main`. That is the whole deploy.**

GitHub Actions (`.github/workflows/deploy.yml`) installs, runs `pnpm build` (type check, build, check
the built pages), uploads `dist/` to Cloudflare, then runs `pnpm check:live` against
https://100daysofslop.com and tells Bing and the other IndexNow search engines what changed. If any step fails the site keeps serving the previous version. A pull
request runs the build and its checks but does not deploy.

    git push origin main
    gh run watch                 # follow the deploy
    pnpm check:live              # check the live site again, any time

To redeploy without a new commit: `gh workflow run deploy.yml`.
To go back to an earlier version: `git revert <commit> && git push`.

There is no deploy command to run from a laptop on purpose, so what is live always matches `main`.

## How it is set up

| Piece | Where | What it does |
|---|---|---|
| The site | Cloudflare Worker `100-days-of-slop`, static files only, no Worker script | Serves `dist/`. Settings are in `wrangler.jsonc`. |
| Domain | `routes` in `wrangler.jsonc` | Attaches `100daysofslop.com`; Cloudflare manages the DNS record and certificate. |
| Deploy credentials | GitHub repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` | The token can deploy this one Worker and edit routes on this one domain, nothing else. |
| `www` | Cloudflare DNS: proxied `A` record `www` → `192.0.2.1` (a placeholder). Rules → Redirect Rules: "Redirect www to the bare domain" | `www.100daysofslop.com/anything` → `https://100daysofslop.com/anything` (301). |
| HTTPS | Cloudflare SSL/TLS → Edge Certificates → Always Use HTTPS: on | `http://` → `https://` (301). |
| Response headers | `public/_headers` | Security headers, a year of caching for hashed files, and `noindex` on any `workers.dev` address. |
| Visitor counts | Cloudflare Web Analytics, added automatically by Cloudflare | No code in this repo. The security policy in `astro.config.ts` allows its script. |
| Where visitors came from, and clicks | Umami Cloud, free plan (100,000 events a month). The id is `analytics` in `src/lib/site.ts` | Reads `utm_source` and `utm_campaign` on links you post, and counts clicks on the product button, share, follow and Reddit links. It only records on the real domain. |
| IndexNow | `indexNow` in `src/lib/site.ts`, and the file of the same name in `public/` | `scripts/indexnow.ts` sends pages changed in the last two days. Google does not use it. |

The last three rows before analytics (`www`, HTTPS, token) were set by hand in the Cloudflare
dashboard on 2026-11-28 and are not in this repo. `pnpm check:live` fails if any of them stops working.

## If the token stops working

Cloudflare dashboard → Workers & Pages → `100-days-of-slop` → Settings → Builds → "API token for
external CI/CD" → Create token. Then, without pasting it anywhere else:

    gh secret set CLOUDFLARE_API_TOKEN     # paste the token when asked

## The email list

The list is on EmailOctopus (dashboard.emailoctopus.com, account "100 Days of Slop"), on the free plan.
Sign-ups come from the form in the dark block at the foot of every page.

- `newsletter` in `src/lib/site.ts` is the address the form sends to. It is the address of the
  EmailOctopus form named "Basic" (Grow → Forms). Set it to `""` and the form disappears, leaving the follow links.
- The site sends the sign-up itself (`src/components/Follow.astro`) instead of loading EmailOctopus's
  script, so no third-party code runs on the page. It sends two fields: `field_0`, the email
  address, and an empty decoy field that EmailOctopus uses to drop bots. If EmailOctopus changes
  those names, copy them from the form's own script: Grow → Forms → the form → "Add to your website".
- reCAPTCHA is switched off on that form (Settings → Bot protection). Leave it off: with it on,
  EmailOctopus refuses sign-ups that don't come from its own script.
- A new address is subscribed straight away, with no confirmation email. A confirmation email
  (double opt-in) is a paid EmailOctopus feature: Contacts → Consent & customisation. If you turn
  it on, change the message in `Follow.astro` to tell people to check their inbox.
- Emails are sent from sean@defaultyes.com, the only verified sender (account → Senders).
- The site tells people the email comes on Sundays. Nothing sends it automatically: write and send
  it in EmailOctopus → Campaigns.
- To check it works: sign up on the live site with an address of your own, then find it under
  Contacts → View contacts.

## After day 1 is live

- Submit `https://100daysofslop.com/sitemap.xml` (or inspect Day 1's canonical URL directly) in Google Search Console and Bing Webmaster Tools.
- **Cloudflare Dashboard → AI Crawl Control:** Verify `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, and `Googlebot` are allowed (not blocked by Cloudflare's default AI-blocking rule on newer zones).
- **Optional trailing-slash 301 polish:** Cloudflare Static Assets' built-in `force-trailing-slash` emits `307`. Adding one Cloudflare Single Redirect Rule (`301` appending `/` to extensionless non-slash paths) consolidates external non-slash backlinks permanently.
