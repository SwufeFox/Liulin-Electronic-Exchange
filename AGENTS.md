<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository Guidelines

## Project Overview

**LLeeX 柳林电子交易所** — a campus marketplace for Southwest University of Finance and Economics students. One codebase, three products:

1. **市集 `/market`** — digital course resources, second-hand goods, wanted ads, experience posts. All four are one feed filtered by `Post.kind` (`RESOURCE | WANTED | EXPERIENCE | GOODS`), not separate boards.
2. **代课 `/substitute`** — an independent two-sided quote board (`SEEK` 求代课 / `TAKE` 接代课) keyed by trading date + contiguous class slot. Quotes are `Post` rows with the fifth stored kind, `SUBSTITUTE`, which never enters the 市集.
3. **Orders** — a ledger only. **The platform never handles money**; totals are reference amounts and both parties settle offline.

Stage is in-dev MVP: breaking changes are expected and **no compatibility layer is maintained**. Keep the brand spelling `LLeeX` (never `LEE`/`LLex`), Chinese UI copy, and the compliance wording in `README.md:44-56` (no payment processing, no identity/photo verification, credit is site-recorded only).

## Architecture & Data Flow

```
Server Component page  ─►  src/server/*  ─►  src/lib/db.ts (prisma)  ─►  Prisma 7  ─►  node:sqlite
Client form            ─►  src/app/actions/*  ─►  zod  ─►  src/server/* or inline SQL batch  ─►  revalidatePath
route.ts               ─►  access check  ─►  stream / redirect
```

- **Reads** live in async Server Components calling `src/server/*`. Database-backed pages export `const dynamic = "force-dynamic"` (home, market, post detail, orders, settings, sitemap); keep the export when you touch them.
- **Mutations** start in `src/app/actions/*` (`"use server"`) or the two beacon routes. Some actions delegate to `src/server/*`; others (`social`, `notices`, post creation) run their SQL batches inline.
- **Route handlers** exist only where a form cannot: `/api/notices` (browser push polling + ack), `/api/posts/views` (batched view beacons), `/go/[postId]` (`GET` counts then redirects; `HEAD` skips counting), `/files/[assetId]` (authorizes, then returns 410 — only external-link resources are supported). `robots.ts` / `sitemap.ts` are metadata routes, not handlers.
- **Two runtimes, one source tree.** Vite aliases (`vite.config.ts`) swap four module families for the Cloudflare Worker build: `db`→`db.cloudflare`, `runtime-env`→`runtime-env.cloudflare`, `server/mail`→`mail.cloudflare`, `lib/object-storage`→`object-storage.cloudflare`. Keep both sides in sync when changing those interfaces.
- **Transactional writes go through `runAtomicSqlBatch`** (`src/lib/db.ts`, `src/lib/db.cloudflare.ts`). Node runs it inside `prisma.$transaction`; the D1 client is proxied to throw on `$transaction` and uses D1 `batch()` instead. **Never call `prisma.$transaction` directly** — the Worker build fails closed. Order, stock, counter, report and quote mutations are expressed as single statements or batches.
- **`Post` is one table, two markets.** `SUBSTITUTE` is deliberately absent from `POST_KINDS`; the constant lives in `src/lib/substitute.ts`. Every marketplace query must exclude it (`posts.ts buildWhere`, the search SQL, related posts, `getPublishedPostIds`, sitemap) and every substitute query must filter to it.
- **Pagination is clamped.** `listPosts` normalises page/page size and maps out-of-range pages to the last page, returning the effective `page`; render pagination from the returned values. `listFeedPosts` is the count-free variant used by the home feed — add filters to `buildWhere` so both paths stay consistent.
- **Search** is a `MATERIALIZED` candidate window of the latest `SEARCH_CANDIDATE_LIMIT` (1000) published non-substitute posts, matched by `LIKE` on title/summary/body/tag/course code/author. Totals are matches *within the window* — do not describe them as global counts.
- **Denormalised counters** (`Post.viewCount/downloadCount/likeCount/favoriteCount/commentCount/salesCount`, `Tag.useCount`, `Post.seq`) are incremented with atomic SQL, never read-modify-write. `Post.seq` (displayed `№ 00024`) is allocated inside the create transaction. View counting is a client batch → `/api/posts/views` → per-visitor 30-minute dedupe, applied as **one atomic batch per beacon** (up to 25 ids) in `src/server/view-counter.ts`.
- **Orders** are `PENDING → ACCEPTED → COMPLETED`; only `PENDING` can become `CANCELLED` (both parties). Stocked listings (`GOODS`, `SUBSTITUTE`) decrement `Post.stock` on create and restore it on cancel. `CANCELLED` orders reject new messages. Paid downloads unlock only after the seller accepts (`canAccessPostResource` in `src/server/orders.ts`). One review per completed order raises the seller's `reputation`; duplicate-review races are caught and returned as an error.
- **Substitute slot math** — 12 periods/day, 15 valid contiguous 2–3 period windows, no half-day crossing — lives only in `src/lib/substitute.ts`. Never re-derive it. The book's cards are capped at `SUBSTITUTE_CARD_LIMIT`; counts/best/volume come from `groupBy`, never from the card subset.
- **Notices** are discrete `Notice` rows written by `notifyCounterparty` *after* the trade commit; the header red dot is computed separately in `src/server/attention.ts` (order attention via `src/lib/order-attention.ts`). Browser push only while a tab is open and `notifyBrowser` is on; notice email needs a verified `notifyEmail`, a 60 s cooldown, and SMTP/`EMAIL` config.
- **Identity** — `getCurrentUser` (React `cache()`) rejects non-`ACTIVE` users; `getCurrentSession` is the cheaper identity for account/session actions and enforces expiry plus `ACTIVE` status.
- **Security invariants**: opaque session token in `lee_session`, DB stores `sha256(token:authSecret)`; bcryptjs cost 10; visitor hashes for view/download dedupe (`src/lib/visitor.ts`); request bodies limited by `readBoundedJsonBody`; CSP and security headers in `next.config.ts`; Server Action body limit 128 kb.

## Key Directories

| Path | Purpose |
|---|---|
| `src/app/` | App Router: `market`, `substitute`, `post/[slug]`, `orders`, `publish`, `u/[username]`, `settings`, `admin`, `login`, `register`, plus `actions/`, `api/`, `files/`, `go/`, `eura/`. `globals.css` is the Tailwind v4 token source. |
| `src/app/actions/` | **All** Server Actions: `auth`, `account`, `posts`, `social`, `trade`, `substitute`, `notices`, `moderation`. |
| `src/server/` | Prisma-backed reads/business rules: `posts`, `orders`, `substitute`, `market`, `users`, `reports`, `notices`, `attention`, `view-counter`, `mail`, `mail.cloudflare`, `mail-budget`, `selects` (shared projections + inferred types). |
| `src/lib/` | Infrastructure and pure logic: `db`(+`db.cloudflare`), `node-sqlite-adapter`, `env`/`runtime-env`(+`.cloudflare`), `auth`, `domain`, `substitute`, `market`, `market-query`, `format`, `slug`, `search-params`, `notices`, `notice-token`, `daily-budget`, `view-batch`(+`-contract`), `order-attention`, `post-links`, `post-takedown`, `visitor`, `bounded-json-body`, `object-storage`(+`-cloudflare`), `cn`. |
| `src/components/` | Client and server UI modules. Interactive ones start with `"use client"`; primitives come from `@appica/ui-react`, never hand-rolled equivalents. |
| `src/worker/` | Cloudflare entry `index.ts` and `request-guard.ts`: URL/body caps, per-IP and global rate limits, daily request budgets. |
| `prisma/` | `schema.prisma` (Node) + `schema.sql`, `init-db.ts`, `seed.ts`; `worker/schema.prisma` mirrors the models for D1 with migrations in `prisma/worker/migrations/`. |
| `scripts/` | Build/debug wrappers, DB admin and migrations, TS loader, Node acceptance drivers. |
| `docs/`, `artifacts/` | Deployment/Cloudflare/email notes; committed UI screenshots for reference only. |

## Development Commands

```bash
npm install
cp .env.example .env
npm run db:reset        # db:init + db:seed — 8 demo accounts, password lee123456 (`linyuan` = MODERATOR, `demo` = USER)
npm run dev             # http://localhost:3000
```

| Command | Behaviour |
|---|---|
| `npm run dev` | `next dev`. |
| `npm run typecheck` | `next typegen && tsc --noEmit` — the real type gate (`next build` ignores TS errors). |
| `npm test` / `npm run lint` / `npm run verify` | `bun test`; ESLint (unused vars are errors except `^_`); typecheck + lint + test. |
| `npm run build` / `start` | `scripts/build.mjs` forces worker threads, then `next start`. Production build needs `SITE_URL`. |
| `npm run build:debug` / `start:debug` | Resets `prisma/debug.db`, builds to `.next-debug` with `storage-debug/`; start binds `127.0.0.1`. Never expose it. |
| `npm run db:init` | Applies `prisma/schema.sql` to SQLite, generates the client, runs the rerunnable report-key migration. |
| `npm run db:push` | `prisma db push` + generate + the same migration — the schema path used for deployed databases (no target guard; point `DATABASE_URL` deliberately). |
| `npm run db:seed` / `db:reset` / `db:studio` | Demo fixtures (8 accounts), init + seed, Prisma Studio. |
| `npm run db:admin -- --target local --db prisma/dev.db users list` | Account/post maintenance CLI; remote mode only prints SQL. |
| `npm run db:generate` / `db:check:worker` / `db:generate:worker` | Client generation; Worker schema parity check; D1 client generation. |
| `npm run db:migrate:worker:generate` / `db:migrate:worker` | Regenerate the init SQL / apply D1 migrations **locally** (`--local`). |
| `npm run e2e` / `e2e:orders` / `e2e:security` / `e2e:reports` / `e2e:statistics` | Node acceptance drivers, see Testing & QA. |
| `npm run test:daily-budget` / `check:read-queries` | Isolated-SQLite checks for the mail budget and bounded read queries. |
| `npm run dev:vinext` / `build:vinext` / `start:vinext` / `deploy:vinext` | Cloudflare path; deploy stays unrun until the Worker is acceptance-tested. |
| `npm run clean:vinext:dev-vars` | Removes `dist/server/.dev.vars` left by vinext dev. |

## Code Conventions & Common Patterns

- **Naming** — all files `kebab-case`. Components and modules use **named** exports; a default export is reserved for `page.tsx` / `layout.tsx` / `route.ts` / `error.tsx` / `not-found.tsx` roots.
- **Client boundary** — `"use client";` on line 1 for hooks, browser APIs and `useActionState`; `"use server";` on line 1 of every action module. Do not add either to presentational server components.
- **Action shape** — dominant pattern is `(previous: State, formData: FormData) => Promise<State>`, driven by `useActionState`, with a local `PublishState` / `AuthState` / `TradeState` / `SubstituteState` type: `{ ok?: true; message?: string; error?: string; fieldErrors?: Record<string,string>; slug?: string }`. Exceptions exist and are fine: `moderateReportAction(formData)` and `logoutAction()` redirect, `confirmRegistrationAction(token)` / `setNotifyBrowserAction(enabled)` / `ownerTogglePostTakedownAction(postId)` take direct arguments, read actions such as `getSecurityDataAction()` return data. Match the file you are editing.
- **Never throw for expected failures.** Return `{ error }` / `{ fieldErrors }` with Chinese copy. `redirect()` from `next/navigation` is the only sanctioned throw. Catch unexpected failures, log with a `[functionName]` prefix, return a generic message.
- **Validation** — module-level zod schema colocated in the action file with inline Chinese messages. `trade.ts` and parts of `social.ts` coerce `FormData` directly; follow the local style instead of converting it in passing.
- **Authorization** — check identity in the action (`getCurrentUser`, `getCurrentSession`, `requireUser`, `requireStaff`) **and** re-verify ownership in `src/server/*` with an `updateMany({ where: { id, ownerId, status } })` + `count === 0` guard so races fail closed. Admin pages call `requireStaff` themselves.
- **Mutation hygiene** — call `revalidatePath` for the routes a write actually changes (typical: `/market`, `/`, `/orders`, `/orders/<id>`, `/substitute`, `/post/<slug>`, `/u/<username>`, `/admin/reports`). Copy the nearest action rather than inventing a fixed list.
- **Money is integer cents** — `priceCents`, `shippingFeeCents`, `totalCents`, `rewardCents`; use `PRICE_FREE` / `PRICE_MIN_CENTS` / `PRICE_MAX_CENTS` from `src/lib/domain.ts` and the formatters in `src/lib/format.ts`. No floats.
- **Caching** — reuse `getCurrentUser` (React `cache()`) instead of re-querying the session; dedupe other per-request reads the same way. `getPostBySlug` is wrapped in `cache()` so `generateMetadata` and the page render share one detail read.
- **Links** — every internal `<Link>` sets `prefetch={false}`. This is deliberate (no viewport prefetching); keep it.
- **Imports** — `@/*` → `./src/*`; use it in new code. Some `src/server` / `src/lib` files still use relative imports.
- **Styling** — Tailwind v4 utilities plus the CSS variables in `src/app/globals.css`; use `@appica/ui-react` components and `cn()` instead of raw class assembly. Verify UI changes in **both** light and dark themes.
- **Copy** — comments and user-facing strings are Chinese; product nouns are 挂牌 / 市集 / 代课 / 行情 / 指数.

## Important Files

| File | Why it matters |
|---|---|
| `prisma/schema.prisma` | Node data model (string-backed enums, `Post` serving both markets, denormalised counters, indexes). `prisma/worker/schema.prisma` mirrors it; `db:check:worker` enforces parity. |
| `src/lib/db.ts` / `src/lib/db.cloudflare.ts` | Prisma client per runtime plus `runAtomicSqlBatch` — the portable transaction abstraction. |
| `src/lib/node-sqlite-adapter.ts` | Custom Prisma 7 driver adapter over Node's built-in `node:sqlite`; no native module needed. |
| `src/lib/env.ts` + `runtime-env*.ts` | Configuration surface for application code: defaults, path-traversal guards, production hard-fails. |
| `src/lib/auth.ts` | Session cookie, token hashing, `getCurrentUser` / `getCurrentSession` / `requireUser` / `requireStaff`, revocation, safe `next` paths. |
| `src/lib/domain.ts` | Enumerations, Chinese labels, price bounds, `isStaff`. |
| `src/lib/substitute.ts` | `SUBSTITUTE_KIND`, the 12-period / 15-slot model, quote math. |
| `src/server/posts.ts` / `src/server/orders.ts` | Core marketplace query (search window, substitute exclusion, page clamp); order lifecycle, stock, resource access, reviews. |
| `src/server/selects.ts` | Shared Prisma projections: `postCardSelect` for list cards (no tags/assets), `postDetailSelect` adds body/contact/tags/assets; `orderInclude` vs the lighter `orderListInclude`. |
| `src/server/attention.ts` + `src/lib/order-attention.ts` | Header badges and per-order action state. |
| `src/app/actions/posts.ts` | Reference Server Action: zod schema, cents normalisation, atomic post/tag write, revalidation. |
| `src/worker/request-guard.ts` | Ingress caps, rate limits, daily budgets; the Worker `fetch` entry wraps Vinext. |
| `next.config.ts` | CSP and security headers, `/about` `/guidelines` `/privacy` → `/eura` redirects, `serverExternalPackages`, 128 kb action limit. |
| `src/app/icon.svg` + `src/components/brand.tsx` | One logo coordinate set — change them together (see `BRAND.md`). |

## Runtime/Tooling Preferences

- **Node `^24.22.1 || >=26.12.1` is mandatory** (`.nvmrc` pins 24.22.1). The data layer uses built-in `node:sqlite`; `bcryptjs` keeps everything JavaScript-only. No native build step.
- **Bun is only the unit-test runner** (`bun test`; `bunfig.toml` sets the test root and also disables install scripts / repo-local cache). Scripts that execute project TypeScript outside Next (`db:*`, acceptance drivers) run under **Node** with `--experimental-strip-types --import ./scripts/register-ts.mjs`; `next build`/`start`, Prisma CLI and Wrangler run normally.
- **npm** is the package manager (`package-lock.json` authoritative, `.npmrc` pins the npmmirror registry and repo-local caches).
- **Configuration** — application code reads config through `src/lib/env.ts` / `runtime-env*.ts` (exceptions: `db.ts` reads `NODE_ENV`, `object-storage.ts` reads `STORAGE_DIR`); scripts, `next.config.ts`, `prisma/init-db.ts` and `prisma/seed.ts` read `process.env` directly. Production refuses to boot on a missing, example, or <32-char `AUTH_SECRET`, or a non-HTTPS / localhost `SITE_URL`. SMTP is all-or-nothing (`SMTP_HOST/USER/PASS/FROM`, optional `PORT`/`SECURE`); incomplete config yields `env.smtp === null`. AdSense and build/debug vars are not in `.env.example`.
- **Database URLs** — `file:./dev.db` is resolved relative to `prisma/` by `resolveDatabasePath()`; the runtime adapter would otherwise resolve against cwd. The `dev.db` in the repo root is unused.
- **Type gate** — `next.config.ts` sets `typescript.ignoreBuildErrors: true`, so `npm run typecheck` (part of `verify`) is the only real check.
- **Generated output is gitignored**: `.next/`, `.next-debug/`, `generated/`, `dist/`, `.vinext/`, `.wrangler/`, `storage*/`, `*.db`, caches. Never commit them.
- **Deployment** — only the Node path is supported: single instance with SQLite + uploads on durable storage, `npm ci && npm run db:push && npm run build && npm run start`. Never run `db:reset` / `db:seed` against staging. The Cloudflare Worker path (D1, `EMAIL`, R2 pending) is **not** deployable for full business writes.
- **Gotchas**
  - `src/lib/db.ts` reads `process.env.NODE_ENV` and `src/lib/object-storage.ts` reads `STORAGE_DIR` directly — the sanctioned exceptions to env centralisation in app code.
  - A normal production build needs `SITE_URL`; `src/lib/env.ts` throws at import time otherwise (the debug wrapper supplies `DEBUG_SITE_URL` / `https://preview.invalid`).
  - `tsconfig.json` includes `.next-debug/types/**`; a stale debug build can break `typecheck` after routes are deleted — remove the directory (or rerun `build:debug`).
  - `npm run db:generate` writes into shared `node_modules/@prisma/client`, affecting every git worktree.
  - `docs/cloudflare-adapters.md` still claims a Hyperdrive/PostgreSQL backend; the implemented path is D1 (`wrangler.jsonc`, `src/lib/db.cloudflare.ts`). `README.md`'s list of fail-closed Worker writes and `docs/email-service.md`'s "Node only" mail claim are also stale. Trust the code.
  - D1 migration `0003_notify_email_cooldown.sql` is a plain `ALTER TABLE`; rely on Wrangler's migration bookkeeping rather than rerunning SQL by hand. Node schema/report migrations are written to be rerunnable.
  - `prisma/postgresql-migrations/` is leftover PostgreSQL metadata; the implemented backends are SQLite (Node) and D1 (Worker). Ignore it when changing the schema.
  - A local `prisma/dev.db` created before a schema column was added makes auth queries 500 with `no such column`; run `npm run db:init` (rerunnable) to backfill compatibility columns.
  - The `prisma/schema.prisma` header references a non-existent `src/server/counters.ts`; counters are updated inline via `runAtomicSqlBatch`.

## Testing & QA

**Unit tests** — `bun test`: 81 tests / 609 expects across 12 files (`src/lib/*.test.ts` plus `src/worker/request-guard.test.ts`). They cover pure logic (slugs, formatting, substitute slot math, notice tokens, daily budget, view batching, takedown predicates, attention, worker guards). Keep new tests beside the module and assert observable behaviour.

**Acceptance scripts** — Node drivers in `scripts/`, each run through the TS loader:

| Script | Covers | Side effects |
|---|---|---|
| `e2e-http.mts` (`npm run e2e`) | Real HTTP against a **built + started** server (`E2E_BASE_URL`, default `:3210`): market filters/search, canonical + `Product` JSON-LD, post detail, signed-in orders/ownership, publishing, substitute separation, sitemap. | Uses the configured DB and seed data. |
| `e2e-security.mts` | Authorization/IDOR, hidden posts, moderation, method boundaries, paid downloads and `/go` redirects, attachment headers, ban and session expiry. | Server on `:3211` or `E2E_BASE_URL`; writes then cleans synthetic rows/files. |
| `e2e-orders.mts` | Service-level order lifecycle, delivery/fee rules, authorization, stock restoration, cancelled-order messaging, reviews, concurrent state races, substitute orders + quote withdrawal. | **Writes synthetic rows into the configured DB** (default `prisma/dev.db`). |
| `e2e-reports.mts` | Open-report de-duplication, concurrent moderation, legacy key migration. | Writes synthetic rows; cleans before/after; runs the migration script. |
| `e2e-statistics.mts` | Visitor identity, bounded bodies, view dedupe/cleanup, notice idempotency, `/go` counting, substitute aggregates, header attention. | Isolated temp DB under `.alma/`, removed in `finally`. |
| `check-daily-budget.mts` | Mail budget concurrency, SMTP/Worker mail branches, registration confirmation, notify-email cooldown. | Isolated temp DB; no real email sent. |
| `check-read-queries.mts` | Search window, page clamping, substitute aggregation and attention counts against real SQLite. | Isolated temp DB. |

**Expectations** — `npm run verify` must pass. Unit coverage is thin outside `src/lib`; for changes to orders, reports, auth, mail, views or search, run the matching acceptance script. `e2e-orders` and `e2e-reports` pollute `prisma/dev.db` — run `npm run db:reset` afterwards, or point `DATABASE_URL` at a temp DB seeded from `prisma/schema.sql`. UI work must be confirmed in a browser in light and dark themes.
