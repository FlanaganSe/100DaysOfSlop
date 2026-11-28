---
title: "Invoice Nag"
summary: "It emails your clients a polite reminder every three days until they pay you. Three freelancers signed up at $9."
type: Web app
icon: bell-ring
publishedAt: 2026-12-09T15:00:00.000Z
---

## What I made

Test write-up for day 9. On the real site this is where I say what I built and how long it took.

## Who I showed it to

Where it was listed, who saw it and what they said.

## What I'd do differently

- One thing
- Another thing

## How it works

```js
const overdue = invoices.filter((i) => !i.paid && daysSince(i.sentAt) > 3 && i.reminders < 5 && !i.client.unsubscribed);
```

| Plan | Price | Signed up | Still paying after a week |
|---|---|---|---|
| Solo | $9 a month | 3 | 3 |
| Team | $29 a month | 0 | 0 |

The checkout link was https://example.com/a-very-long-checkout-link/with-no-breaks-in-it-at-all/so-it-has-to-wrap-somewhere-on-a-phone-screen.
