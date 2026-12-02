# SkipTray v2 — Super Admin Control Plane (`admin.skiptray.com`)

Dedicated React 19 + Vite + TypeScript + Tailwind CSS web console for SkipTray `SUPER_ADMIN` operators. Connects to the externally hosted Django REST API (`/api/v1/`) and Supabase Auth.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   - `VITE_API_BASE_URL` — External Django REST API base URL (no trailing slash)
   - `VITE_SUPABASE_URL` — Supabase project URL
   - `VITE_SUPABASE_ANON_KEY` — Supabase public anon key (never use `service_role` in frontend)
   - `VITE_USE_MOCKS` — Set to `true` only in local dev for credential-free mock verification (`false` in production; Vite tree-shakes mocks out of `dist/`)
3. Start local dev server (`http://localhost:5173`):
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

## Security Notes

- **In-memory session storage:** Supabase Auth uses a custom in-memory storage adapter (`src/core/supabase/client.ts`) so `SUPER_ADMIN` tokens are never written to `localStorage` or `sessionStorage`.
- **Platform-root networking:** Requests send `Authorization: Bearer <supabase_jwt>` and never set `X-Tenant-Slug`.
- **Desktop/tablet only:** Phones (`< 768px` viewport or mobile phone User-Agent) are blocked at the UI gate.
- **Recommended hosting headers:** Configure `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'; ...`, `Strict-Transport-Security`, and `X-Content-Type-Options: nosniff` at your CDN/reverse proxy, and enforce MFA (`aal2`) + IP allowlisting on the Django/Supabase side for `SUPER_ADMIN`.

## HandOver

### What Has Been Done (2026-12-02)

- **Shared Multi-Module Foundation (`src/core/`, `src/components/`, `src/pages/`):**
  - Initialized React 19 + Vite 6 + TypeScript (`strict: true`) + Tailwind CSS v4 with light-mode tokens (`#F8FAFC` / `#4F46E5`) and `tabular-nums`.
  - Built reusable graphics and UI primitives under `src/components/graphics/` and `src/components/ui/` (including `ErrorBoundary`, `DataTable`, `Modal`, `Drawer`, `ConfirmSlugDeleteModal`, `CopyableField`, `StatusPill`, `ToastProvider`).
  - Implemented role-agnostic auth & networking in `src/core/`:
    - In-memory Supabase session storage (`src/core/supabase/client.ts`) and `AuthContext` verifying `GET /api/v1/accounts/me`.
    - Role-based routing in `src/core/auth/roleRoutes.ts` and `src/pages/LoginPage.tsx`: routes `SUPER_ADMIN` -> `/super-admin`, `UNI_ADMIN` -> `/uni-admin`, `STAFF` -> `/staff`, and signs out non-web roles (`STUDENT`, `TEACHER`, `CANTEEN_ADMIN`) to `/403`.
    - `httpClient` (`src/core/api/httpClient.ts`) attaches `Authorization: Bearer <supabase_jwt>` without `X-Tenant-Slug` and handles `401` redirects.
    - DEV-only mock transport (`src/core/api/mockTransport.ts`, `src/core/auth/mockAuthAdapter.ts`) tree-shaken out of production `dist/`.
  - Added web essentials: `public/robots.txt`, `public/sitemap.xml`, `public/favicon.svg`, `NotFoundPage` (`*`), and `ForbiddenPage` (`/403`).
- **Super Admin Module (`src/modules/super-admin/` at `/super-admin/*`):**
  - Scoped `PhoneAccessGate` (`src/modules/super-admin/components/PhoneAccessGate.tsx`) strictly to `/super-admin/*` (blocks `< 768px` viewports and mobile phone User-Agents; does not affect `/login`, `/uni-admin/*`, or `/staff/*`).
  - Implemented all 4 PRD 5A/5B views: **Overview** (`/super-admin`), **University Tenants** (`/super-admin/tenants` with onboard modal + chained `UNI_ADMIN` creation, settings drawer, status modal, slug-confirmed delete modal), **University Admins** (`/super-admin/admins`), and **Global Audit Logs** (`/super-admin/audit` with Provisioning & Security tabs and 1,000-row capped CSV export).
- **Checks Run:** `npm run typecheck`, `npm run lint` (`0` errors), `npm run build`, and `npm run audit:deps` (`0` high/critical vulnerabilities) all passed.

### What Other Devs Need to Do

1. **Mount `UNI_ADMIN` and `STAFF` Routing in `src/App.tsx`:**
   - Build your modules under `src/modules/uni-admin/` and `src/modules/staff/`.
   - Follow the `TODO(uni-admin agent)` and `TODO(staff agent)` comments in `src/App.tsx` to import `ProtectedRoute` and mount:
     - `/uni-admin/*` wrapped in `<ProtectedRoute allowedRoles={['UNI_ADMIN']}>`
     - `/staff/*` wrapped in `<ProtectedRoute allowedRoles={['STAFF']}>`
   - `src/core/auth/roleRoutes.ts` and `src/pages/LoginPage.tsx` already route `UNI_ADMIN` and `STAFF` to `/uni-admin` and `/staff`—no changes to `src/core/auth/` are needed for role routing.
2. **Campus `X-Tenant-Slug` Header (If Needed for `UNI_ADMIN` / `STAFF`):**
   - `src/core/api/httpClient.ts` currently omits `X-Tenant-Slug` so `SUPER_ADMIN` targets platform root (`slug="default"`). If campus endpoints require `X-Tenant-Slug`, add an opt-in header option on `RequestOptions` while keeping `SUPER_ADMIN` requests header-free.
3. **Live Backend & Production Verification:**
   - Configure `.env.local` (or deployment env vars) with live `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_USE_MOCKS=false`, then verify all flows end-to-end against the hosted Django REST API.
