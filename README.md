# Medusa: "mark as paid" twice at once

Medusa 2.25.8, Postgres 16, one Node process, default modules. This is `apps/backend` of the official [dtc-starter](https://github.com/medusajs/dtc-starter) (commit 4e65b2f). The code that was added is in `reproduce.mjs`.

You need Node 22.23.4 or newer and Docker. The starter uses pnpm; `npx` downloads it.

This repo reproduces a race condition with payments in Medusa. If two "mark as paid" requests hit the same order right around the same time, both read the order before either of the write finishes. Since both see not_paid, both go through, so a 50 order ends up with two separate 50 payments recorded.

I used Claude Code to help trace the bug and scaffold the setup, then ran it locally and checked the duplicate payments in the Medusa dashboard myself.


```bash
npx pnpm@10.11.1 install --frozen-lockfile
cp .env.template .env
docker compose up -d --wait
npx medusa db:migrate
npx medusa user -e admin@example.com -p supersecret
npm run dev
```

When Medusa is ready, in a second terminal:

```bash
npm run reproduce
```

Stop and delete the database: `docker compose down -v`

## Output

```
One after the other: answers 200 and 400, order #79, total 50, captured 50, summary.paid_total 50
Both at once, try 1: answers 200 and 200, order #80, total 50, captured 50 + 50, summary.paid_total 50
Both at once, try 2: answers 200 and 200, order #81, total 50, captured 50 + 50, summary.paid_total 50
Both at once, try 3: answers 200 and 200, order #82, total 50, captured 50 + 50, summary.paid_total 100
Both at once, try 4: answers 200 and 200, order #83, total 50, captured 50 + 50, summary.paid_total 50
Both at once, try 5: answers 200 and 200, order #84, total 50, captured 50 + 50, summary.paid_total 50
```