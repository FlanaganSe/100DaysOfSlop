# 100 Days of Slop

I'm Sean, a software engineer in Austin. I'm starting 100 businesses in 100 days: apps, websites, things off my 3D printer and some cold calls.
Each one gets a video and a page with my guess, my hours, what it cost, what it made and what happened later.

**[100daysofslop.com](https://100daysofslop.com)** · [YouTube](https://www.youtube.com/@100daysofslop) · [Threads](https://www.threads.com/@100daysofslop) · [X](https://x.com/flanagse) · [r/100daysofslop](https://www.reddit.com/r/100daysofslop/)

Got one I should try? [Pitch it](https://100daysofslop.com/pitch/).

## The days so far

<!-- days:start -->
Day 1 is next.
<!-- days:end -->

Every number is also in one file: [data.json](https://100daysofslop.com/data.json).

## How the site works

A static [Astro](https://astro.build) build served from Cloudflare. Each business is one folder in `src/content/projects/`.

    pnpm install
    pnpm dev            # the real site
    pnpm dev:sample     # with sample projects, to see it full
    pnpm build          # type-check, build, check the built pages
    pnpm test           # the full run, in Chrome

How to publish a day, record money, and where everything lives: [AGENTS.md](AGENTS.md).
How to write one up: [docs/writing.md](docs/writing.md). How people are meant to find it: [docs/seo.md](docs/seo.md).
Pushing to `main` deploys: [DEPLOY.md](DEPLOY.md).
