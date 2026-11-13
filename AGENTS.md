# Repository Guidelines

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Overview

**LLeeX 柳林电子交易所** serves Southwest University of Finance and Economics students. `/market` combines resources, wanted ads, experience posts, and second-hand goods; `/substitute` is a separate two-sided quote book for 求代课 / 接代课. Orders record agreements and bilateral completion; **the platform never handles money**. Settlement happens offline; site reputation is neither identity verification nor a transaction guarantee.

Keep the spelling `LLeeX`, Chinese UI copy, and product terms 挂牌 / 市集 / 代课 / 行情 / 指数. This is an in-development project: migrate callers directly rather than maintaining compatibility shims.

## Architecture & Data Flow

Async Server Components read through `src/server/` and the shared Prisma client. Client forms submit to `src/app/actions/`: authenticate → validate → call a service or SQL batch → `revalidatePath` → return action state. Route handlers cover notice polling/acknowledgement, view beacons, and authorized resource access.

- **Two runtimes:** Next.js on Node uses Prisma 7 with the custom `node:sqlite` adapter. Vinext on Cloudflare uses D1. `vite.config.ts` swaps database, runtime environment, mail, and object-storage modules for their Cloudflare implementations; keep paired interfaces aligned.
- **Atomic writes:** use `runAtomicSqlBatch` from `src/lib/db.ts`. Its Node implementation uses a Prisma transaction; its Worker implementation uses D1 `batch()` and rejects direct `$transaction` calls. Use conditional SQL/affected-row checks for ownership, status, and stock; increment counters atomically rather than read-modify-write.
- **One listing table, two markets:** `Post.kind = SUBSTITUTE` must stay out of marketplace feeds, search, related posts, and sitemap. Shared marketplace filters belong in `buildWhere` in `src/server/posts.ts`, used by both paginated and count-free feeds.
- **Bounded reads:** search matches within the latest `SEARCH_CANDIDATE_LIMIT` eligible posts, not the whole database. Render pagination from the effective `page` returned by `listPosts`. Substitute counts/prices/volume cover all matching quotes, not just the capped card subset; reuse slot/date math from `src/lib/substitute.ts`.
- **Order invariants:** `PENDING → ACCEPTED → COMPLETED`; completion needs both parties. Only pending orders may be cancelled. Goods/substitute stock is reserved on creation and restored on cancellation; cancelled orders reject new messages. Paid resource access unlocks after seller acceptance. Counterparty notices are emitted after the trade commits.
- **Resources:** current publishing supports external links. `src/app/files/[assetId]/route.ts` checks access and then returns 410; it does not serve uploads. Keep entitlement checks centralized in `canAccessPostResource` in `src/server/orders.ts`.

## Key Directories

| Path | Responsibility |
|---|---|
| `src/app/` | App Router pages, metadata routes, request handlers, and all Server Actions in `actions/`. |
| `src/server/` | Database-backed reads and domain services; shared Prisma projections in `selects.ts`. |
| `src/lib/` | Pure domain rules, auth/configuration, database adapters, and paired runtime implementations. |
| `src/components/` | Server presentation and client forms/interactions built from Appica primitives. |
| `src/worker/` | Guarded Cloudflare fetch entry, request limits, and daily budgets. |
| `prisma/` | Node Prisma schema/SQLite DDL, init/seed; Worker schema and D1 migrations under `worker/`. |
| `scripts/`, `docs/` | Build/DB/acceptance utilities; deployment, email, and Cloudflare operational notes. |

## Development Commands

Local setup below **clears and reseeds the configured database**; use disposable development data:

```bash
npm install
cp .env.example .env
npm run db:reset
npm run dev
```

| Command | Purpose / constraint |
|---|---|
| `npm run build` / `npm start` | Next production build/server; the build wrapper enables worker threads. Production environment validation applies during build. |
| `npm run typecheck` | `next typegen && tsc --noEmit`; required because Next builds ignore TypeScript errors. |
| `npm run lint` / `npm test` | ESLint / Bun unit tests. |
| `npm run verify` | Typecheck, lint, then unit tests; does not include acceptance scripts. |
| `npm run build:debug` / `npm run start:debug` | Reset/seed `prisma/debug.db`, build to `.next-ux-temp`, serve on loopback using `storage-debug/`. Development preview only. |
| `npm run db:init` | Apply SQLite DDL/backfills, generate Prisma client, migrate open-report keys. Rerunnable for older local DBs. |
| `npm run db:push` | Prisma schema push, client generation, report-key migration against configured `DATABASE_URL`. |
| `npm run db:admin -- --target local --db prisma/dev.db users list` | Account/post maintenance CLI; remote mode prints SQL instead of executing it. |
| `npm run db:check:worker` / `npm run db:generate:worker` | Check Node/Worker schema parity / check parity and generate D1 client. |
| `npm run db:migrate:worker` | Apply D1 migrations **locally** via Wrangler `--local`; not a remote deployment. |
| `npm run dev:vinext` / `npm run build:vinext` / `npm run start:vinext` | Worker dev on port 3001 / Worker build / local Wrangler preview. |

`db:seed` also clears application records; neither seed nor reset belongs on valuable databases. Node deployment uses `npm ci`, `npm run db:push`, `npm run build`, then `npm start`, with the intended production database and environment configured.

## Code Conventions & Common Patterns

- Match local TypeScript formatting: two spaces, double quotes, semicolons. Use kebab-case filenames, PascalCase components, and named exports; framework entry points use their required export shape. Prefer `@/` imports for `src/`.
- Put `"use server";` first in action modules and `"use client";` first in interactive components. Preserve `export const dynamic = "force-dynamic"` on database-backed pages that declare it.
- Forms commonly use `(previous: State, formData: FormData) => Promise<State>` with `useActionState`; client interaction state stays in React hooks. Direct-argument/read actions also exist: follow the nearest implementation rather than forcing every action into one signature.
- Validate at mutation boundaries, usually with a module-level Zod schema and Chinese messages. Return expected failures as `{ error }` or `{ fieldErrors }`; log unexpected failures with a `[functionName]` prefix and return generic copy. Do not swallow Next's `redirect()` control flow.
- Authenticate at the action boundary, then recheck resource ownership/party/status in the service or conditional mutation. Use `getCurrentUser`, `getCurrentSession`, `requireUser`, and `requireStaff`; cached identity rejects inactive/expired sessions. Revalidate the routes actually affected by a successful write.
- Follow direct imports of shared `prisma` and `env` modules; keep calculation-only rules in `src/lib/`. Reuse request-cached reads such as `getCurrentUser` and `getPostBySlug`, plus lightweight projections from `src/server/selects.ts`.
- Persist money as integer cents (`priceCents`, `totalCents`, etc.); reuse bounds/labels from `src/lib/domain.ts` and formatters from `src/lib/format.ts`.
- Use `@appica/ui-react` primitives, Tailwind v4 tokens in `src/app/globals.css`, and `cn()` for conditional classes. Internal Next links set `prefetch={false}`. Comments and user-facing strings are Chinese.

## Important Files

| File | Why to consult it |
|---|---|
| `src/app/layout.tsx`, `src/app/page.tsx` | Shared theme/header/metadata shell and home feed entry. |
| `src/app/actions/posts.ts`, `src/components/login-form.tsx` | Reference validation/atomic publishing action and `useActionState` form. |
| `src/server/posts.ts`, `src/server/orders.ts`, `src/server/substitute.ts` | Feed/search boundaries, trade lifecycle, and quote-book rules. |
| `src/lib/auth.ts`, `src/lib/env.ts` | Session/security guards and validated application configuration. |
| `src/lib/db.ts`, `src/lib/db.cloudflare.ts`, `src/lib/node-sqlite-adapter.ts` | Portable atomic-write API and runtime-specific persistence. |
| `prisma/schema.prisma`, `prisma/schema.sql`, `prisma/worker/schema.prisma` | Model/DDL sources: keep them and relevant D1 migrations consistent when changing schema. |
| `next.config.ts`, `vite.config.ts`, `wrangler.jsonc`, `package.json` | Security/body limits, runtime aliases/bindings, and authoritative command definitions. |
| `BRAND.md`, `src/components/brand.tsx`, `src/app/icon.svg` | Canonical branding; update both copies of logo geometry together. |

## Runtime/Tooling Preferences

- **Node `^24.22.1 || >=26.12.1` is required**; `.nvmrc` pins 24.22.1. Use **npm** and the authoritative `package-lock.json`. `.npmrc` selects npmmirror and a repository-local cache. Bun is the unit-test runner, not the application/database runtime.
- Project TypeScript scripts run under Node with `--experimental-strip-types`; scripts importing application modules additionally use `scripts/register-ts.mjs`. Prefer the npm commands, which supply these flags.
- Read application configuration through `src/lib/env.ts` and runtime accessors. Production requires a non-example `AUTH_SECRET` of at least 32 characters and a public HTTPS root `SITE_URL`. Node SMTP is enabled only when host, user, password, and sender are all configured; Worker mail uses the `EMAIL` binding.
- `file:./dev.db` resolves under `prisma/`; the root `dev.db` is not the default application database. A local missing-column error after schema changes usually requires the rerunnable `npm run db:init`.
- Supported deployment is a single Node instance with SQLite and persistent storage. Worker/D1 business deployment still needs integration/concurrency acceptance; Worker upload writes are disabled. Older PostgreSQL/Hyperdrive claims in `docs/cloudflare-adapters.md`, Node-only mail claims in `docs/email-service.md`, and disabled-write lists in `README.md` can be stale: use current adapters/config as evidence. `prisma/postgresql-migrations/` is historical, not the D1 migration path.
- Keep generated clients/builds, databases, storage, and caches uncommitted. `tsconfig.json` includes generated Next/debug types; stale generated route types can break typecheck after route removal.

## Testing & QA

`npm run verify` runs typecheck, ESLint, and Bun unit tests. Unit tests use `bun:test`, live beside pure modules in `src/lib/` and `src/worker/`, and assert observable behavior. No coverage threshold is configured; business workflows need the matching acceptance check.

| Change area | Command / prerequisites |
|---|---|
| Pure helpers, domain rules, Worker guards | `npm test` (or `bun test <path>` for a focused check). |
| Search, pagination, bounded reads, substitute aggregates | `npm run check:read-queries`; isolated SQLite. |
| Email budgets, confirmation, notice cooldown | `npm run test:daily-budget`; isolated SQLite, stubbed email delivery. |
| Views, notices, counters, attention | `npm run e2e:statistics`; isolated SQLite, no server needed. |
| Orders / report moderation | `npm run e2e:orders` / `npm run e2e:reports`; write to configured `DATABASE_URL`; reports also runs a migration. |
| HTTP pages / authorization and downloads | `npm run e2e` / `npm run e2e:security`; require a running app, default ports 3210 / 3211, overridden by `E2E_BASE_URL`. |

Isolated checks create temporary databases under `.alma/` and remove them in `finally`. For other acceptance scripts, use a disposable database initialized from `prisma/schema.sql`; the HTTP driver additionally expects seeded demo data. Security checks also write synthetic storage files. UI changes require browser verification in light and dark themes.
