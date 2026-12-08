# 100 Days of Slop

I start one project a day for 100 days. Each gets a page with my guess, what I tried, what it cost and what happened next.

This is the site at [100daysofslop.com](https://100daysofslop.com): a static [Astro](https://astro.build)
build served from Cloudflare. Each project is one folder in `src/content/projects/`.

    pnpm install
    pnpm dev            # the real site
    pnpm dev:sample     # with sample projects, to see it full
    pnpm build          # type-check, build, check the built pages
    pnpm test           # the full run, in Chrome

How to publish a day, record money, and where everything lives: [AGENTS.md](AGENTS.md).
Pushing to `main` deploys: [DEPLOY.md](DEPLOY.md).
