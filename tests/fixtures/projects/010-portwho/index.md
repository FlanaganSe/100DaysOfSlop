---
title: "Portwho"
summary: "A command that tells you what is sitting on port 3000 and how long it has been there. Free, with a tip link."
type: "Command-line tool"
publishedAt: 2026-12-10T20:10:00.000Z
url: https://example.com/portwho
action: "Install it"
hours: 4
video: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
pitchedBy: { name: "u/portwatcher", url: "https://www.reddit.com/r/100daysofslop/" }
cover:
  src: ./cover.jpg
  alt: "A sample picture standing in for Portwho"
guess: { text: "50 installs.", at: 2026-12-10T14:16:00.000Z }
---

## It was a server I started three days ago in a folder I had forgotten.

Sample write-up for day 10. On the real site this is where I say what I made, who it was for and what a stranger can do with it today.

This paragraph pads the sample write-up so it clears the minimum length the build asks of a real day. It says nothing true and exists only in the test fixtures. A real write-up opens with the one detail I could not have written the day before, then says who saw the thing and what they did about it, and ends with what I would change.

## How it works

```js
const holder = ports.filter((p) => p.number === wanted && p.pid !== process.pid && !p.system && daysSince(p.startedAt) > 0);
```

| Flag | What it does | Used by anyone |
|---|---|---|
| --kill | Ends the process without asking | Yes |
| --since | Shows how long it has been there | No |

The install page was https://example.com/a-very-long-install-link/with-no-breaks-in-it-at-all/so-it-has-to-wrap-somewhere-on-a-phone-screen.

