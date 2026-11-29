# AGENTS.md — PartCycle

This file is for AI assistants (Claude Code, ChatGPT, Copilot, Cursor, or anything you paste it into). Not everyone on the team is using the same tool, so this is the one shared source of truth — paste it into whatever AI you're using so it has the same context as everyone else's.

If you're a human: this is also just a solid project README-for-AI. Skim it once, then point your AI at it.

---

## 1. What we're building

**PartCycle** is an AI-powered marketplace for used auto parts in the Kelowna / Okanagan area (Kelowna, West Kelowna, Lake Country, Vernon, Penticton, Peachland). It's a hackathon project (BCHacks).

**The core idea:** a seller — a salvage yard, a mechanic, or just someone with a wrecked/unwanted car — enters a VIN. We decode it (free, no key, via NHTSA vPIC) and then use an LLM (via OpenCode Go) to suggest a parts inventory for that vehicle (part name, category, suggested price range, likely-fit year range, confidence). The seller reviews, edits, removes, prices and publishes. Each part becomes its own searchable listing.

**Buyers** search by *their* vehicle + the part they need, see "likely compatible" results sorted by distance, as both a list and a map, and message the seller in-app. **No payments, no shipping** — buyer and seller arrange pickup themselves, like Facebook Marketplace.

**Valuation** (secondary feature): for a given vehicle, compare selling it whole vs. parting it out (net of labour, storage, unsold parts) vs. scrap — with the math shown, not just a number.

**Critical product rule:** AI suggestions are *not verified inventory*. Every screen that shows AI-suggested data must say so (amber "AI-suggested, not verified" banner). This is a trust/liability thing, not just UI polish — don't drop it when building a page that shows AI output.

**One account type.** Anyone can buy and sell. A profile just has an optional "business / salvage yard" flag — there's no separate seller account type.

**Design mockup** (what the screens should look toward): https://claude.ai/artifact/W4HcMWDKCGtUXzdWECN5fq

---

## 2. How we're building it

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router) + TypeScript, one repo for frontend and backend |
| Styling | Tailwind CSS + shadcn/ui |
| Fonts / brand | Space Grotesk (headings), Inter (body); green `#1F7A4D` primary; amber `#B45309` for AI / "verify this" notices |
| Backend | Supabase — Postgres, Auth, Storage, Realtime. **Row-level security (RLS) on every user-data table** — this is the actual security boundary, not just the UI |
| DB access | Supabase JS client + generated TypeScript types. **No ORM.** |
| AI | OpenCode Go (OpenAI-compatible chat completions, default model `glm-5.3-flash`, set via `OPENCODE_MODEL`), structured JSON output validated with **Zod**. Use a cheap model while developing; a better model is fine for the live demo (model chosen via env var). Cache AI results per VIN. **API key lives server-side only, never in client code.** |
| VIN decoding | NHTSA vPIC API (`DecodeVinValues`) — free, no key |
| Maps | Leaflet + OpenStreetMap via `react-leaflet`. Must load **client-only**: `dynamic(() => import(...), { ssr: false })` |
| Hosting | Vercel: merges to `main` deploy to production. No per-PR preview deploys; test PRs locally (`npm run dev` or Docker) |

### Data model (first draft — see migrations for the real thing once they exist)
- `profiles` — id (= auth user), display_name, city_id, phone, email, is_business, business_name
- `cities` — id, name, lat, lng
- `part_categories` — id, name, synonyms (text[]), avg_weight_kg
- `vehicles` — id, seller_id, vin, year, make, model, trim, engine, transmission, body, odometer_km, city_id, photo_urls (photos are for buyers to see condition — informational only, not AI-analyzed)
- `listings` — id, vehicle_id, seller_id, category_id, title, description, condition, price, fit_make, fit_model, fit_year_min, fit_year_max, city_id, lat, lng, image_url, status (draft/published/sold), ai_suggested (bool), created_at
- `conversations` — id, listing_id, buyer_id, seller_id, created_at, unique(listing_id, buyer_id)
- `messages` — id, conversation_id, sender_id, body, created_at, read_at
- `ai_cache` — vin, decoded_json, parts_json, created_at

### Conventions for any code you write
- Check for an existing shared component (`ListingCard`, `VehicleCard`, `ConditionBadge`, the "Likely compatible" / "Check fitment" badges, the AI notice banner) before building your own — they're meant to be reused across seller and buyer pages.
- Any AI route: Zod-validate the response, retry once on a bad parse, cache per VIN in `ai_cache`.
- Any page showing data a buyer could act on, where that data is AI-derived: show the "AI-suggested, not verified" disclaimer.
- Don't build a payment or shipping flow — explicitly out of scope.
- Don't build AI photo/damage analysis — vehicle photos are just for buyers to see condition, nothing analyzes them (#40 was dropped for this reason).
- Branch naming: `feature/<short-name>` or `<issue-number>-<short-name>`. Open a PR against `main`; link it to the issue it closes (`Closes #N`).
- Build against mocks/seed data rather than waiting on someone else's API route — the plan intentionally ships mock AI-parts data and seed marketplace data for exactly this reason (see issues #13 and #37 below).

---

## 3. Where the plan lives

All work is tracked as GitHub issues in this repo: https://github.com/IshaanShaffir/Okanagan-Reboot/issues

- **Labels:** `epic` (parent issue), `area:platform` / `area:seller` / `area:buyer` / `area:ai`, `priority:must` / `priority:should` / `priority:stretch`.
- **Milestones:** `M0 – Setup` (first ~2 hrs, everyone together) → `M1 – Core flow` (full demo path works end-to-end, ugly is fine) → `M2 – Polish` (map, seed data, valuation, mobile) → `M3 – Stretch & demo` (stretch features, rehearsal).
- **Epics** are parent issues (#1–#8) with a task list of their child issues, and real GitHub sub-issue links where supported.

If you're an AI helping with a specific issue, **open that issue first** and work to its body (Goal / Tasks / Done when / Depends on) — don't re-derive scope from this file alone, this file is background, the issue is the spec for that piece of work.

---

## 4. Who's doing what

Split by full-stack **feature**, not by frontend/backend layer — each person owns both the UI and the API routes for their feature so they're not blocked waiting on someone else's backend work.

### M0 — Foundation & setup (everyone, together, first)
Issue #1 (epic) + #9 Project setup/scaffold, #10 Supabase+Vercel deploy, #11 DB schema+migrations, #12 Part categories list, #13 AI parts JSON contract+Zod+mock data, #14 Shared UI components.
Nobody owns these individually — grab whichever's free and go. This unblocks everything below.

### CodeDenton (Denton) — Feature 1: Sell a vehicle
VIN → AI parts → publish, full stack (UI + API routes together).
Epics #3, #4. Issues: #18 VIN entry+decoded card, #24 VIN decode API route, #19 vehicle photo upload, #20 AI parts review screen, #25 AI parts generation API route, #21 publish selected parts as listings, #22 seller dashboard, #26 demo VINs+cached results.

### JessBeggz — Feature 2: Find a part
Search, map, listing detail, full stack.
Epic #5. Issues: #27 search page, #28 location filters+distance sort, #29 map view of results, #30 listing detail page, #37 seed marketplace data, #39 environmental impact stat.

### IshaanShaffir — Feature 3: Message the seller
Accounts + messaging, full stack.
Epics #2, #6. Issues: #15 sign up/log in/out, #16 profile+onboarding, #17 row-level security policies, #31 conversations+messages tables+RLS, #32 start a conversation from a listing, #33 inbox+thread pages, #34 realtime messages.

### KaidenSilver — Feature 4: Value it & launch it
Valuation + polish + demo prep.
Epics #7, #8. Issues: #35 valuation API route, #36 valuation page, #23 landing page, #38 loading/empty/error states+mobile pass, #41 demo script+README+rehearsal. (#40 AI photo damage detection was dropped — not in scope, see below.)

### Known integration points (small, late, don't block on them early)
- Feature 3's "start a conversation" (#32) needs Feature 2's listing detail page (#30) to exist — just needs the button/route, stub a fake listing id until then.
- Feature 4's valuation (#35) can reuse Feature 1's VIN-decode route (#24) instead of re-implementing VIN decoding.
- Feature 2 (buyer search) should test against its own seed data (#37) rather than waiting on Feature 1's real publish flow (#21) — wire up real listings as polish, not as a blocker.

---

## 5. If you're an AI picking up a task here

1. Read the specific GitHub issue assigned to your human — it has the real scope (Goal / Tasks / Done when / Depends on).
2. Check "Depends on" — if it names an issue that isn't done yet, ask whether to stub/mock it rather than blocking.
3. Reuse what's already built (shared UI components, the Zod schemas, the Supabase client helpers) before writing something new.
4. Keep the "AI-suggested, not verified" framing anywhere AI output reaches a user.
5. This is a hackathon — ugly-but-working beats pretty-but-incomplete, especially for anything tagged `priority:must` / milestone M1.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
