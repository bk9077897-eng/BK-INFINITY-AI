# BK INFINITY AI — Setup & API Documentation

## Running Inside This Workspace (Live Web MVP)
- **Frontend**: React 19 + Vite 8 + Tailwind CSS v4 (responsive desktop & mobile)
- **Backend**: Node.js Express (`server.ts`) mounting Vite middleware on port `3000`
- **Persistence**: Atomic server-side JSON store (`data/bk-infinity-db.json`) + binary asset directory (`data/assets/`)
- **AI Engine**: Server-side `@google/genai` Interactions API
  - Prompt Generator, Enhancer & Character Studio: `gemini-helium`
  - Standard Image Generator: `gemini-3.1-flash-lite-image` (requires billing-enabled API key)
  - Pro Image Generator (1K/2K/4K): `gemini-nano-banana-3` (requires billing-enabled API key)
  - Video Generator (3s–15s): `gemini-omni-1.2-flash` on `v1beta` (requires billing-enabled API key)

## External Services Requiring Production Credentials
1. **Billing-enabled Gemini API key** — required for `gemini-3.1-flash-lite-image`, `gemini-nano-banana-3`, and `gemini-omni-1.2-flash`.
2. **Supabase Project** — apply `blueprints/supabase_schema.sql` for managed Postgres, Auth, Storage, and RLS policies.
3. **Stripe or Razorpay** — live payment charging and webhook signature verification (currently Wallet top-ups and Plan changes operate in explicit **Preview Sandbox** mode).
4. **Python FastAPI & Flutter Android** — reference blueprints provided under `blueprints/`.

## Environment Variables (`.env.example`)
- `GEMINI_API_KEY` — Server-side AI key (never exposed to clients)
- `SESSION_SECRET` — Optional HMAC secret for bearer tokens (falls back to ephemeral CSPRNG key in dev)
- `ADMIN_PASSCODE` — Optional server-side admin passcode (otherwise first-run inline Admin Claim sets a scrypt hash)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — For standalone Supabase migration
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — For live billing verification

## Automated Tests
Run unit & security invariant tests with:
```bash
npm test
```

## REST API Surface
| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| GET | `/api/config` | Public | Plans, credit packs, costs, provider status |
| POST | `/api/auth/register` | Public | Register user with scrypt hash & 120 starter credits |
| POST | `/api/auth/login` | Public | Authenticate & issue HMAC Bearer token |
| GET | `/api/auth/me` | User | Fetch current authenticated profile |
| POST | `/api/admin/claim` | User | First-run admin setup or `ADMIN_PASSCODE` verification |
| POST | `/api/ai/enhance` | User | Enhance prompt (`gemini-helium`, 1 credit) |
| POST | `/api/ai/prompt` | User | Generate prompt blueprint (`gemini-helium`, 2 credits) |
| POST | `/api/ai/character` | User | Generate character bible (`gemini-helium`, 5 credits) |
| POST | `/api/ai/image` | User | Generate/edit image (10–38 credits, auto-refund on failure) |
| POST | `/api/ai/video` | User | Generate/animate video (45+ credits, auto-refund on failure) |
| GET | `/api/assets/:filename` | Public | Path-confined binary asset delivery |
| GET | `/api/templates` | Optional | Browse approved templates (paid prompts masked until unlocked) |
| POST | `/api/templates` | User | Submit community template (pending moderation) |
| POST | `/api/marketplace/:id/buy` | User | Atomic credit transfer (80% creator payout) |
| GET | `/api/projects` | User | List user gallery projects |
| DELETE | `/api/projects/:id` | User | Delete owned project & asset file |
| POST | `/api/projects/:id/publish` | User | Publish project to marketplace moderation queue |
| GET | `/api/wallet` | User | Fetch credit balance & transaction ledger |
| POST | `/api/wallet/topup` | User | Preview sandbox credit pack top-up |
| POST | `/api/subscription/select` | User | Preview sandbox plan upgrade/downgrade |
| GET | `/api/admin/overview` | Admin | Live usage analytics, plan distribution & logs |
| GET | `/api/admin/users` | Admin | Manage creator accounts |
| PATCH | `/api/admin/users/:id` | Admin | Update role, plan, or suspension state |
| POST | `/api/admin/credits` | Admin | Adjust user credit balance with audit reason |
| GET | `/api/admin/templates` | Admin | Moderate community template submissions |
| PATCH | `/api/admin/templates/:id` | Admin | Approve, reject, or feature template |
