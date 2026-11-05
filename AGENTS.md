<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Repository Guidelines

## Project Overview

**LLeeX 柳林电子交易所** — a campus information marketplace for Southwest University of Finance and Economics students. Three things live on one codebase:

1. **市集 (marketplace)** — digital course resources, second-hand goods, wanted ads, experience posts.
2. **代课 (substitute market)** — a separate two-sided quote board for trading class-sitting slots.
3. **Orders** — intent/ledger only. **No payment is processed**; settlement happens offline between users.

Stage is MVP / in-dev: the core loop (搜索 → 挂牌 → 交易 → 评价) works, but the project deliberately makes breaking changes with **no compatibility layer**. Brand name is `LLeeX` — never `LEE` or `LLex`. Product and ops docs live in `README.md`; logo/colour rules in `BRAND.md`.

## Architecture & Data Flow

```
Page (SSR, force-dynamic)  ──►  src/server/*  ──►  Prisma 7 ──► node:sqlite
Client form ──► Server Action (src/app/actions/*) ──► zod ──► Prisma ──► revalidatePath
Route handler (route.ts) ──► access check ──► stream / redirect
```

- **Reads** happen in async Server Components via `src/server/*` modules. Pages set `export const dynamic = "force-dynamic"` whenever they touch the database.
- **Writes** happen only in Server Actions under `src/app/actions/`, which are `"use server"` modules. Every action follows `(previous: State, formData: FormData) => Promise<State>` and returns a state object instead of throwing; the matching client component drives it with `useActionState`.
- **Route handlers** exist only for non-form endpoints: `/files/[assetId]` (authorises then streams a download), `/go/[postId]` (download accounting + redirect), `/api/posts/views` (batched view counts), `/api/notices` (authenticated browser push), `robots.ts`, and `sitemap.ts`.
- **Two markets, one table.** `Post.kind` (`RESOURCE | WANTED | EXPERIENCE | GOODS`) is the marketplace; `kind = "SUBSTITUTE"` plus `subSide / subSlotId / subDate / subPeriods` is the substitute market. Marketplace queries must exclude it — see the `{ kind: { not: SUBSTITUTE_KIND } }` filter in `src/server/posts.ts`. Substitute listings never appear in `/market`, market counts, or the sitemap.
- **Denormalised counters** live on `Post` and are incremented atomically inside transactions. Post serial numbers come from `allocatePostSeq` (`src/server/posts.ts`), which must stay inside a transaction.
- **Orders are a ledger, not payments.** Status is `PENDING` → `ACCEPTED` → `COMPLETED`; `CANCELLED` exits from the first two. Chinese labels live in `ORDER_STATUS_META` (`src/lib/domain.ts`). Stocked listings (`GOODS` and `SUBSTITUTE`) decrement `Post.stock` inside the create transaction and increment it back on cancel. A paid download unlocks only after the seller accepts. One review per completed order increments the seller's `reputation`.
- **Goods delivery and amount semantics.** `Post.tradeMethod` controls whether checkout offers meetup, express, or both. `shippingFeeCents` is charged only as a reference amount for `EXPRESS`; the server validates the selected method. Order totals are listing references, not payment due; buyers and sellers can negotiate the final amount in order messages and settle offline. There is no separate structured agreed-price field.
- **Trust labels and cover images.** Credit/verification badges describe site-recorded levels, not verified student identity or transaction guarantees. `coverImageUrl` is an optional image URL, not a file-upload control; encourage genuine photos for physical goods and make no claim that listing photos are verified.
- **Substitute quotes** are a second board on the same `Post` table: `subSide` is `SEEK` (求代课) or `TAKE` (接代课), quote status is `OPEN | MATCHED | COMPLETED | CANCELLED`. Slot math — 12 periods/day, 15 valid 2–3 period windows, no half-day crossing — lives in `src/lib/substitute.ts`. Do not re-derive it.
- **Notices are events, not the red dot.** The header dot is still derived on each render. Discrete events (order placed — including a substitute take — accepted, completed, cancelled, message, review) are written to `Notice` by `notifyCounterparty` after the trade commit. Browser push only happens while a tab is open and `notifyBrowser` is on; notice email requires a verified `notifyEmail`, `notifyEmailOn`, and a complete SMTP config. Registration also requires a verified login email and SMTP. A missing SMTP config must not throw at boot.

## Key Directories

| Path | Purpose |
| --- | --- |
| `src/app/` | App Router routes. `actions/` holds **all** Server Actions; `api/`, `files/`, `go/` are route handlers; `globals.css` carries Tailwind v4 plus the light/dark design tokens. |
| `src/components/` | UI. Interactive ones start with `"use client"`. Presentational/server components coexist here. |
| `src/lib/` | Domain constants (`domain.ts`), formatting (`format.ts`), slugs (`slug.ts`), query parsing (`market-query.ts`, `search-params.ts`), auth (`auth.ts`), env (`env.ts`), Prisma client (`db.ts`), the SQLite adapter (`node-sqlite-adapter.ts`). |
| `src/server/` | Data access and business logic: `posts`, `orders`, `substitute`, `market`, `users`, `reports`, `selects` (shared Prisma projections), `attention` (header badge counts). Only this layer is expected to query Prisma for pages. |
| `prisma/` | `schema.prisma`, `init-db.ts`, `seed.ts`, `schema.sql`. |
| `scripts/` | Build/debug helpers, E2E drivers, DB migrations, TypeScript loader hooks. |
| `artifacts/` | Committed screenshots of the current LLeeX UI (`llex-*.png`). Reference only, not shipped. |

## Development Commands

```bash
npm install
cp .env.example .env
npm run db:reset         # db:init + db:seed — the fastest path to a working local DB
npm run dev              # http://localhost:3000
```

| Command | Notes |
| --- | --- |
| `npm run dev` | Turbopack dev server. `next dev` also rewrites the generated block at the top of this file. |
| `npm run typecheck` | `next typegen && tsc --noEmit` — the project's real type gate. |
| `npm test` | `bun test` (unit tests only). |
| `npm run lint` | ESLint (`eslint-config-next` + `@typescript-eslint`). |
| `npm run verify` | typecheck + lint + test. Run this before handing work back. |
| `npm run build` / `start` | Production build via `scripts/build.mjs`, which forces worker threads in sandboxed environments. |
| `npm run db:generate` | Prisma client only. |
| `npm run db:init` | Create the local SQLite file from `prisma/schema.sql` + run the open-report-key migration. |
| `npm run db:push` | `prisma db push` + generate + the same migration (the staging path). |
| `npm run db:seed` | 8 demo accounts, password `lee123456`; `linyuan` is ADMIN. |
| `npm run db:reset` | `db:init` + `db:seed` — use after any test that wrote to the dev database. |
| `npm run db:studio` | Prisma Studio. |
| `npm run build:debug` / `start:debug` | Isolated preview, see below. |
| `npm run e2e` / `e2e:orders` / `e2e:security` / `e2e:reports` / `e2e:statistics` | Node-only acceptance scripts, see Testing & QA. |
| `npm run test:daily-budget` / `check:read-queries` | Isolated SQLite acceptance for the daily budget and the bounded read queries. |
| `npm run dev:vinext` / `build:vinext` / `start:vinext` / `deploy:vinext` | Cloudflare Workers path, see Deployment. |

**Debug preview mode** produces a production-like build against separate data, so it never touches the working
set: `build:debug` resets and fills `prisma/debug.db`, writes uploads to `storage-debug/`, and emits to
`.next-debug` (chosen via `LEE_DEBUG_MODE=1` in `next.config.ts`). `start:debug` binds `127.0.0.1` only and
uses throwaway credentials plus `https://preview.invalid` as the metadata origin; override with
`DEBUG_SITE_URL`. Never expose it publicly and never deploy it.

## Code Conventions & Common Patterns

- **Naming** — every file is `kebab-case`. Components use **named** exports (`export function PostCard`); a **default** export is reserved for `page.tsx` / `layout.tsx` / `route.ts` roots.
- **Client boundary** — `"use client";` must be line 1 of any component using hooks, browser APIs, or `useActionState`. Server Actions modules start with `"use server";`.
- **Action shape** — always `(previous: State, formData: FormData) => Promise<State>`. State is a local type such as `PublishState` / `AuthState`: `{ ok?: true; message?: string; error?: string; fieldErrors?: Record<string, string> }`. Unused parameters are underscore-prefixed (`_previous`, `_formData`) because ESLint errors on unused vars unless they match `^_`.
- **Never throw for expected failures.** Return `{ error: "…" }` or `{ fieldErrors }` and let the form render it. User-facing strings are Chinese.
- **Validation** — a module-level `zod` schema colocated in the action file, with Chinese messages inline (`z.string().trim().min(4, "标题至少 4 个字")`).
- **Mutation hygiene** — call `revalidatePath(...)` for each affected route after a successful write, and return `{ ok: true, slug }` style payloads for client-side navigation.
- **Caching** — `cache()` is used to dedupe per-request work (see `getCurrentUser` in `src/lib/auth.ts`). Reuse it; do not re-query the session in a page and its header.
- **Imports** — `@/*` maps to `./src/*` and is the normal form in `src/app` and `src/components`. `src/server/*` and `src/lib/*` are inconsistent: some use `@/`, some use relative (`../lib/db`). Prefer `@/` in new code.
- **Money is integer cents.** Never introduce floats; reuse the `*_CENTS` constants in `src/lib/domain.ts`.
- **Authorization lives in the server layer**, not the page — `src/server/orders.ts`, `src/app/files/[assetId]/route.ts` and the actions check ownership/role and return an error object.
- **Comments and microcopy are Chinese**; match the surrounding voice.

## Important Files

| File | Why it matters |
| --- | --- |
| `src/lib/db.ts` | The single Prisma client. Prisma 7 **driver adapter** over Node's built-in `node:sqlite`; cached on `globalThis` outside production. |
| `src/lib/env.ts` | The only place allowed to read configuration. Also `resolveDatabasePath` / `resolveStorageKey` (path-traversal guard). |
| `src/lib/auth.ts` | Session cookie, bcrypt hashing, `getCurrentUser`, `requireUser` / `requireStaff`, session revocation. |
| `src/lib/domain.ts` | Enumerations and their Chinese labels — `POST_KINDS`, `LICENSES`, `TRADE_METHODS`, price bounds, `isStaff`. |
| `src/lib/substitute.ts` | Slot model for the 代课 board (12 periods/day, 15 valid 2–3 period slots, no half-day crossing). |
| `src/server/notices.ts`, `src/lib/notices.ts` | Event copy and delivery. Browser polling is `/api/notices`; settings live at `/settings/notices`. |
| `src/app/actions/posts.ts` | The reference Server Action: zod schema, slug allocation, file storage, `revalidatePath`. |
| `next.config.ts` | CSP headers, `/about` `/guidelines` `/privacy` → `/eura` redirects, `serverExternalPackages`, `LEE_DEBUG_MODE` dist dir. |
| `src/app/globals.css` | The design-token source of truth (`--background`, `--foreground`, `--primary`, `--brand-*`) for both themes. |
| `src/app/icon.svg`, `src/components/brand.tsx` | Logo geometry — the two files share one coordinate set; change them together. |

## Runtime/Tooling Preferences

- **Node 24.22.1+ (or 26.12.1+) is mandatory at runtime** (`engines` in `package.json`; `.nvmrc` pins 24.22.1). The data layer uses `node:sqlite`, which is why no native module is needed.
- **Bun is only for unit tests.** `bun test` cannot load `node:sqlite`, so anything touching the database — E2E scripts, `db:*`, builds — must run under **Node**.
- **npm** is the package manager (`package-lock.json` is authoritative). `.npmrc` pins the npmmirror registry and keeps `.npm-cache` inside the repo; `bunfig.toml` sets `ignoreScripts = true` and a local `.bun-cache`.
- The Cloudflare Workers path is only partly verified: D1 adapter and local migrations are wired, but Prisma D1 ignores transactions, so multi-step writes are not safe yet. See `docs/cloudflare-workers.md`.
- **Generated output is gitignored** — `.next/`, `.next-debug/`, `generated/`, `.vinext/`, `.wrangler/`, `/storage*`, `*.db`. Never commit them.
- **Gotchas that will bite you**
  - A production build requires `SITE_URL`; `src/lib/env.ts` throws at import time when it is missing or not HTTPS.
  - `tsconfig.json` deliberately includes `.next-debug/types/**` in the typecheck. Deleting a route while a stale debug build exists makes `npm run typecheck` fail with errors inside `.next-debug` — delete the directory (`build:debug` regenerates it).
  - `npm run db:generate` writes the Prisma client into `node_modules/@prisma/client`, which is shared by git worktrees: generating from one worktree changes the client for all of them.
  - The stale `dev.db` in the repository root is **unused** — every script resolves `file:./dev.db` relative to `prisma/`. Do not add code that reads the root copy.
  - Mail is optional. `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` must all be set or `env.smtp` stays `null`. Do not invent a sender.

## Deployment

**The Node path is the only supported one.** One application instance owning a SQLite file plus a local upload directory; keep both on durable storage. Multi-instance and network-mounted SQLite are unverified — do not scale horizontally without replacing the database and storage adapters.

A production process deliberately refuses to boot on bad configuration: `SITE_URL` must be an HTTPS non-localhost origin, `AUTH_SECRET` must be ≥32 characters and not the example value (regenerating it invalidates every session), and session cookies are `Secure`.

```bash
export DATABASE_URL="file:/srv/lee/data/lee.db"
export STORAGE_DIR="/srv/lee/storage"
export SITE_URL="https://<provisioned-host>"
export AUTH_SECRET="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))')"

npm ci && npm run db:push && npm run build && npm run start
```

`db:push` also regenerates the client and runs the idempotent open-report-key migration (oldest open report per reporter/target wins; later duplicates become rejected). Never run `db:reset` or `db:seed` against staging — both write demo fixtures. Provision the host name and persistent volume outside this repository.



```bash
npm run db:generate:worker
npm run db:migrate:worker
npm run build:vinext
npm run start:vinext
```

`build:vinext` generates the Worker Prisma client from `prisma/worker/schema.prisma`; `src/lib/db.cloudflare.ts` connects through `PrismaD1` using Wrangler binding `DB`. `prisma/worker/migrations/0001_init.sql` initializes an empty D1 database. Run `npm run db:migrate:worker` for the local D1 database only; this command uses Wrangler `--local`. Prisma D1 ignores `$transaction`, so current multi-step writes are not atomic and the full app is not ready for deployment. Migration does not import SQLite records. R2, Email Service, sender setup, Worker runtime behavior, and bundle size remain to be verified. See `docs/cloudflare-workers.md` for the limits and commands.

The dry run validates the bundle only; `npm run deploy:vinext` must not be run until bindings, database schema/data migration, sender setup, and Worker end-to-end checks are complete. The latest dry run listed only `ASSETS` and `EMAIL` and reported 3,988 KiB gzip; this exceeds Cloudflare's documented [3 MiB free-plan Worker size limit](https://developers.cloudflare.com/workers/platform/limits/), so confirm the account plan or reduce the bundle before deployment. Vinext writes local `.env` variables to `dist/server/.dev.vars`; `build:vinext` keeps it for `wrangler dev`. The file is under ignored `dist/`; run `npm run clean:vinext:dev-vars` before sharing or publishing build artifacts. A green bundle does not mean database-backed routes work.

## Testing & QA

Two tiers, and they do not share a runner:

**Unit tests** — `bun test`, colocated as `src/lib/*.test.ts`: `format.test.ts`, `market.test.ts`, `slug.test.ts`, `substitute.test.ts` (35 tests, 72 expects). Keep new unit tests beside the module they cover and assert observable behaviour, not implementation details.

**Acceptance scripts** — Node-only drivers in `scripts/`, run via the `register-ts.mjs` loader so they can import `src/` TypeScript directly:

| Script | Covers |
| --- | --- |
| `e2e-http.mts` | Real HTTP against a running instance: marketplace filters, canonical/`Product` JSON-LD, logged-in order pages, unauthorized access, sitemap. Needs `E2E_BASE_URL` and a built + started server. |
| `e2e-orders.mts` | Order lifecycle (create → accept → complete → review → cancel) incl. stock restoration, driving `src/server/orders.ts` directly. |
| `e2e-security.mts` | Authorization boundaries, downloads, session behaviour. Defaults to port 3211. |
| `e2e-reports.mts` | Duplicate open-report de-duplication, concurrent moderation, and legacy-data migration. |
| `e2e-statistics.mts` | Visitor identity trust boundary, bounded JSON bodies, notice idempotency, `/go` counting, view dedupe/cleanup, substitute book/index aggregates and header counts. |
| `check-daily-budget.mts` | Daily email budget plus the registration/notify-email cooldown paths. |
| `check-read-queries.mts` | Search candidate window, substitute aggregation, market aggregates and attention counting against the previous implementations. |

Both service-layer scripts **write to the real `prisma/dev.db`** and insert synthetic rows — run `npm run db:reset` afterwards. There is no coverage threshold configured; `npm run verify` (typecheck + lint + test) is the bar a change must clear, and UI changes should additionally be confirmed in a browser in **both** light and dark themes.
