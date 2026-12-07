# SkipTray v2 — Web Portal

Multi-tenant React 19 + Vite 6 + TypeScript + Tailwind CSS v4 web portal for SkipTray campus dining operations. Connects to the external Django REST API (`/api/v1/`) and Supabase Auth + Realtime.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   - `VITE_API_URL` (or `VITE_API_BASE_URL`) — External Django REST API base URL (no trailing slash)
   - `VITE_SUPABASE_URL` — Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Supabase public anon key (never use `service_role` in the frontend)
   - `VITE_USE_MOCKS` — Set to `true` only in local dev for credential-free mock mode (`false` in production; Vite tree-shakes mocks out of `dist/`)
3. Start the local dev server (`http://localhost:5173`):
   ```bash
   npm run dev
   ```

## Verification Commands

```bash
npm run typecheck
npm run lint
npm run build
npm run audit:deps
```

## Portal Modules & Routes

- **Authentication & Guards (`src/pages/`, `src/core/auth/`):**
  - `/login` — Role-aware sign-in redirecting to the user's portal home (`SUPER_ADMIN` -> `/super-admin`, `UNI_ADMIN` -> `/uni-admin`, `STAFF` / `CANTEEN_ADMIN` -> `/staff`, other roles -> `/403`).
  - `/setup-password` — Mandatory first-login password rotation (`POST /api/v1/accounts/complete-password-setup`) enforced when `must_change_password === true`.
  - `/403` and `*` — Forbidden and 404 fallback pages.

- **Super Admin Control Plane (`src/modules/super-admin/` at `/super-admin/*`, `SUPER_ADMIN`):**
  - `/super-admin` — Platform metrics and recent provisioning events (`OverviewPage`).
  - `/super-admin/tenants` — University onboarding (with optional initial `UNI_ADMIN` provisioning), white-label/logo overrides, suspend/activate toggles, and slug-confirmed deletion with `409` active-order guard (`TenantsPage`).
  - `/super-admin/admins` — Paginated cross-tenant `UNI_ADMIN` directory and provisioning (`AdminsPage`).
  - `/super-admin/audit` — Global Provisioning and Security audit logs with capped CSV export (`AuditPage`).
  - Scoped `PhoneAccessGate` restricts `/super-admin/*` to tablet/desktop viewports (`>= 768px`).

- **University Governance Portal (`src/modules/uni-admin/` at `/uni-admin/*`, `UNI_ADMIN`):**
  - `/uni-admin/canteens` (alias `/canteens`) — Campus canteen directory, creation, `409`-guarded deletion, and `CANTEEN_ADMIN` provisioning with server-generated `temporary_password` support (`CanteensPage`).
  - `/uni-admin/branding` (alias `/branding`) — White-label branding (`display_name`, `logo_url`, `primary_color`, `timezone`), live preview, and draft reset (`BrandingPage`).
  - `/uni-admin/strikes` (alias `/strikes`) — Consumer strike and suspension directory with live countdowns and audited strike resets (`StrikesPage`).
  - `/uni-admin/audit` (alias `/audit`) — Tenant-scoped Provisioning, Strike, and Pickup Security audit logs (`UniAuditPage`).

- **Kitchen & Counter Staff Portal (`src/modules/staff/` at `/staff/*`, `STAFF` & `CANTEEN_ADMIN`):**
  - `/staff/kitchen` (alias `/kitchen`) — Live 4-column Kitchen Kanban (`PLACED`, `ACCEPTED`, `PREPARING`, `READY`) with Supabase Realtime updates (`useKitchenRealtime`), audio chime, batch preparation, quick rejection reason presets, and slot prep-delay broadcasts (`KitchenKanbanPage`).
  - `/staff/handover` (alias `/handover`) — Webcam QR scanning (`html5-qrcode`), USB QR input, 6-digit OTP keypad, `423` OTP lockout handling, `CANTEEN_ADMIN` OTP attempt resets, and physical ID manual override (`CounterHandoverPage`).
  - `/staff/menu` (alias `/menu`) — Instant sold-out switches, daily special tagging with expiry, and Realtime menu sync (`QuickMenuPage`).

## Architecture & Security Notes

- **In-memory auth session storage:** `src/core/supabase/client.ts` uses an in-memory `Map` storage adapter so auth tokens are never written to `localStorage` or `sessionStorage`.
- **Tenant header scoping:** `src/core/api/httpClient.ts` attaches `Authorization: Bearer <supabase_jwt>` and `X-Tenant-Slug` for campus requests, while exempting `/api/v1/platform/*`, `/api/v1/super-admin/*`, `/api/v1/audit/*`, `/api/v1/auth/me`, and `/api/v1/accounts/me`.
- **Dynamic white-label theming:** `src/core/tenant/TenantProvider.tsx` loads tenant branding from `/api/v1/tenants/current/settings` and sets `--color-primary`, `--color-primary-hover`, `--color-primary-soft`, and `--color-secondary` on `document.documentElement.style`.
- **Web essentials & hosting headers:** Includes `public/robots.txt`, `public/sitemap.xml`, `public/favicon.svg`, and a global React `ErrorBoundary`. Configure `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'; ...`, `Strict-Transport-Security`, and `X-Content-Type-Options: nosniff` at your CDN/reverse proxy.
