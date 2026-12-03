import {
  Clock,
  LogOut,
  Menu,
  Palette,
  ScrollText,
  ShieldAlert,
  Store,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/ui';
import { useAuth } from '../../../core/auth';
import { formatTenantDomain } from '../../../core/utils/formatters';
import { isSafeHttpUrl } from '../../../core/utils/validators';
import { useUniAdminTheme } from '../context/UniAdminThemeContext';

const NAV_ITEMS = [
  { to: '/uni-admin/canteens', label: 'Canteens', icon: Store, end: false },
  { to: '/uni-admin/branding', label: 'Branding & Regional', icon: Palette, end: false },
  { to: '/uni-admin/strikes', label: 'Strikes & Discipline', icon: ShieldAlert, end: false },
  { to: '/uni-admin/audit', label: 'Audit Logs', icon: ScrollText, end: false },
] as const;

function TenantBrandHeader({ compact = false }: { compact?: boolean }) {
  const { settings, tenantSlug } = useUniAdminTheme();
  const [imgFailed, setImgFailed] = useState(false);

  const showLogo = isSafeHttpUrl(settings.logo_url) && !imgFailed;
  const initials = (settings.display_name || tenantSlug || 'ST').trim().slice(0, 2).toUpperCase();
  const domainLabel = formatTenantDomain(tenantSlug ?? 'campus');

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {showLogo ? (
        <img
          src={settings.logo_url!}
          alt={`${settings.display_name} logo`}
          onError={() => setImgFailed(true)}
          className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
        />
      ) : (
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold"
          style={{
            backgroundColor: 'var(--tenant-primary, #4F46E5)',
            color: 'var(--tenant-primary-fg, #FFFFFF)',
          }}
        >
          {initials}
        </div>
      )}
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold tracking-tight text-slate-900">
          {settings.display_name}
        </div>
        {!compact && (
          <div className="truncate font-mono text-[11px] text-slate-500">{domainLabel}</div>
        )}
      </div>
    </div>
  );
}

export function UniAdminLayout() {
  const { profile, signOut } = useAuth();
  const { settings } = useUniAdminTheme();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between gap-2 border-b border-slate-200 px-4">
          <TenantBrandHeader />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="University Governance Navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--tenant-primary-soft,#eef2ff)] text-[var(--tenant-primary-text,#4338ca)]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600">
          <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
          <span className="truncate">{settings.timezone || 'Asia/Kolkata'}</span>
        </div>

        <div className="mb-3 min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">
            {profile?.name ?? 'University Admin'}
          </p>
          <p className="truncate text-xs text-slate-500">{profile?.email ?? 'UNI_ADMIN'}</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleSignOut()}
          icon={<LogOut className="h-3.5 w-3.5" aria-hidden="true" />}
          className="w-full"
        >
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-slate-900/45 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="h-full w-64 border-r border-slate-200 bg-white shadow-xl">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-5 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <TenantBrandHeader compact />
          <div className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
