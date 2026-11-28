# Deploying

The site is plain files in `dist/`, uploaded to Cloudflare as a Worker with static assets and no
Worker script. `wrangler.jsonc` attaches it to `100daysofslop.com`.

## First time

1. Log in and deploy from this machine:

       pnpm exec wrangler login
       pnpm deploy

   Wrangler creates the Worker, the DNS record and the certificate for `100daysofslop.com`. If the
   domain already has an A, AAAA or CNAME record at the root, delete it in the Cloudflare dashboard
   first or the deploy is refused.

2. Check it:

       curl -sI https://100daysofslop.com/ | grep -i -E "^HTTP|x-robots-tag"    # 200, and no x-robots-tag line
       curl -s  https://100daysofslop.com/robots.txt                             # lists the sitemap
       curl -s -o /dev/null -w "%{http_code}\n" https://100daysofslop.com/nope/  # 404

3. Deploy on every push. In the Cloudflare dashboard: Workers & Pages, open `100-days-of-slop`,
   Settings, Builds, connect the GitHub repository `FlanaganSe/100DaysOfSlop`, branch `main`.
   Build command `pnpm build`, deploy command `npx wrangler deploy`. Turn on the build cache.
   Node comes from `.node-version` and pnpm from `packageManager` in `package.json`.

4. Send `www` to the bare domain. In DNS add a proxied `AAAA` record, name `www`, value `100::`.
   Then Rules, Redirect Rules, create from the "Redirect from WWW to root" template.

5. Turn on Web Analytics (Analytics & Logs, Web Analytics, add the site, automatic setup). Then load
   the home page in a browser and confirm the console shows no content security policy error. The
   policy in `astro.config.ts` already allows Cloudflare's script.

6. Once day 1 is live, submit `https://100daysofslop.com/sitemap.xml` in Google Search Console and
   Bing Webmaster Tools.

## Turning on the email form

Create a Buttondown newsletter, put its username in `newsletter` in `src/lib/site.ts`, and push.
Every "Follow by RSS" button becomes an email form. Buttondown is free up to 100 subscribers;
sending each day automatically from the RSS feed is a paid add-on.

## Not yet tested

- A build run by Cloudflare's own build service (step 3). The same commands pass in a clean Linux VM.
- Web Analytics under the content security policy (step 5).
- The email form against a real Buttondown account.
