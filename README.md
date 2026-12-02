# 100 Days of Slop

A new business idea every day for 100 days, each with a page showing my guess, what happened, what it cost and what it made.

This is the site at [100daysofslop.com](https://100daysofslop.com): a static [Astro](https://astro.build)
build served from Cloudflare. Each project is one folder in `src/content/projects/`.

    pnpm install
    pnpm dev            # the real site
    pnpm dev:sample     # with sample projects, to see it full
    pnpm build          # type-check, build, check the built pages
    pnpm test           # the full run, in Chrome

How to publish a day, record money, and where everything lives: [AGENTS.md](AGENTS.md).
Pushing to `main` deploys: [DEPLOY.md](DEPLOY.md).
