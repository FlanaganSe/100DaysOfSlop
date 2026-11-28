# Deploying

**Push to `main`. That is the whole deploy.**

GitHub Actions (`.github/workflows/deploy.yml`) installs, runs `pnpm build` (type check, build, check
the built pages), uploads `dist/` to Cloudflare, then runs `pnpm check:live` against
https://100daysofslop.com. If any step fails the site keeps serving the previous version. A pull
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

The last three rows before analytics (`www`, HTTPS, token) were set by hand in the Cloudflare
dashboard on 2026-11-28 and are not in this repo. `pnpm check:live` fails if any of them stops working.

## If the token stops working

Cloudflare dashboard → Workers & Pages → `100-days-of-slop` → Settings → Builds → "API token for
external CI/CD" → Create token. Then, without pasting it anywhere else:

    gh secret set CLOUDFLARE_API_TOKEN     # paste the token when asked

## Turning on the email form

Create a Buttondown newsletter, put its username in `newsletter` in `src/lib/site.ts`, and push.
Every "Follow along" button becomes an email form. Buttondown is free up to 100 subscribers;
sending each day automatically from the RSS feed is a paid add-on. The form has not been tested
against a real Buttondown account.

## After day 1 is live

Submit `https://100daysofslop.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.
Both need you to prove you own the domain; choose the DNS method and Cloudflare can add the record
for you.
