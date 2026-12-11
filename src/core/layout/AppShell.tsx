import {
  ArrowLeftRight,
  Boxes,
  ChefHat,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Palette,
  QrCode,
  ScrollText,
  Settings2,
  ShieldAlert,
  Sparkles,
  Store,
  Users,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SkipTrayLogo } from '../../components/graphics';
import { Button, StatusPill } from '../../components/ui';
import { useAuth } from '../../core/auth';
import { useTenant } from '../../core/tenant';
import { formatTenantDomain } from '../../core/utils/formatters';
import { isSafeHttpUrl } from '../../core/utils/validators';
import type { UserRole } from '../../types/enums';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const UNI_ADMIN_NAV: NavItem[] = [
  { to: '/uni-admin/canteens', label: 'Canteens', icon: Store },
  { to: '/uni-admin/branding', label: 'Branding & Regional', icon: Palette },
  { to: '/uni-admin/strikes', label: 'Strikes & Discipline', icon: ShieldAlert },
  { to: '/uni-admin/payments', label: 'Payments & Intents', icon: CreditCard },
  { to: '/uni-admin/audit', label: 'Audit Logs', icon: ScrollText },
];

const STAFF_NAV: NavItem[] = [
  { to: '/staff/kitchen', label: 'Live Kitchen Kanban', icon: ChefHat },
  { to: '/staff/handover', label: 'Counter Handover', icon: QrCode },
  { to: '/staff/menu', label: 'Quick Menu & Specials', icon: Sparkles },
];

const CANTEEN_ADMIN_NAV: NavItem[] = [
  { to: '/canteen-admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/canteen-admin/menu', label: 'Menu Management', icon: UtensilsCrossed },
  { to: '/canteen-admin/inventory', label: 'Inventory & Stock', icon: Boxes },
  { to: '/canteen-admin/staff', label: 'Staff Directory', icon: Users },
  { to: '/canteen-admin/settings', label: 'Schedule & GST', icon: Settings2 },
  { to: '/canteen-admin/reviews', label: 'Reviews & No-Shows', icon: MessageSquareWarning },
];

function getNavItems(role: UserRole | undefined, isStaffArea: boolean): NavItem[] {
  if (role === 'UNI_ADMIN') return UNI_ADMIN_NAV;
  if (role === 'STAFF' || role === 'KITCHEN_STAFF') return STAFF_NAV;
  if (role === 'CANTEEN_ADMIN') return isStaffArea ? STAFF_NAV : CANTEEN_ADMIN_NAV;
  return [];
}

function getRoleSubtitle(role: UserRole | undefined, isStaffArea: boolean): string {
  if (role === 'UNI_ADMIN') return 'University Governance';
  if (role === 'CANTEEN_ADMIN') {
    return isStaffArea ? 'Canteen Admin · Web Counter' : 'Canteen Admin';
  }
  if (role === 'STAFF' || role === 'KITCHEN_STAFF') return 'Kitchen & Counter';
  return 'Campus Portal';
}

interface AppShellProps {
  headerSlot?: ReactNode;
  children?: ReactNode;
  maxWidthClass?: string;
}

export function AppShell({
  headerSlot,
  children,
  maxWidthClass = 'max-w-7xl',
}: AppShellProps) {
  const { profile, signOut } = useAuth();
  const { settings, tenantSlug } = useTenant();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const isStaffArea = location.pathname.startsWith('/staff');
  const navItems = getNavItems(profile?.role, isStaffArea);
  const subtitle = getRoleSubtitle(profile?.role, isStaffArea);
  const showCustomLogo = isSafeHttpUrl(settings.logo_url) && !logoError;

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const brandHeader = showCustomLogo ? (
    <div className="flex min-w-0 items-center gap-2.5">
      <img
        src={settings.logo_url!}
        alt={settings.display_name}
        onError={() => setLogoError(true)}
        className="h-9 w-9 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
      />
      <div className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-semibold text-slate-900">
          {settings.display_name}
        </span>
        <span className="block truncate text-[11px] font-medium text-slate-500">{subtitle}</span>
      </div>
    </div>
  ) : (
    <div className="flex min-w-0 items-center gap-2.5">
      <SkipTrayLogo subtitle={`${settings.display_name} · ${subtitle}`} />
    </div>
  );

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          {brandHeader}
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {tenantSlug && (
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-2">
            <p className="truncate font-mono text-[11px] text-slate-500">
              {formatTenantDomain(tenantSlug)}
            </p>
          </div>
        )}

        <nav aria-label="Campus Portal Navigation" className="space-y-1 p-3">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                  ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {profile?.role === 'CANTEEN_ADMIN' && (
          <div className="mx-3 mt-1 border-t border-slate-100 pt-3">
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {isStaffArea ? 'Administration' : 'Kitchen Backup'}
            </p>
            <NavLink
              to={isStaffArea ? '/canteen-admin' : '/staff/kitchen'}
              onClick={() => setDrawerOpen(false)}
              className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {isStaffArea ? (
                <>
                  <ArrowLeftRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Back to Canteen Admin</span>
                </>
              ) : (
                <>
                  <ChefHat className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Open Kitchen Counter</span>
                </>
              )}
            </NavLink>
          </div>
        )}
      </div>

      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-slate-900">
              {profile?.name ?? 'Operator'}
            </p>
            {profile?.role && (
              <StatusPill
                label={profile.role === 'UNI_ADMIN' ? 'UNI ADMIN' : profile.role.replace('_', ' ')}
                tone={profile.role === 'CANTEEN_ADMIN' ? 'amber' : 'indigo'}
              />
            )}
          </div>
          <p className="truncate text-xs text-slate-500">{profile?.email ?? ''}</p>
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
        <header className="sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2 lg:px-6">
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            {brandHeader}
          </div>

          <div className="hidden items-center gap-2 text-xs text-slate-500 lg:flex">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: 'var(--color-primary)' }}
              aria-hidden="true"
            />
            <span className="font-medium text-slate-700">{settings.display_name}</span>
            <span aria-hidden="true">·</span>
            <span>{settings.timezone}</span>
          </div>

          {headerSlot && <div className="flex flex-1 items-center justify-end">{headerSlot}</div>}
        </header>

        <main className={`mx-auto w-full flex-1 px-4 py-5 sm:px-6 sm:py-6 ${maxWidthClass}`}>
          {children ?? <Outlet />}
        </main>
      </div>
    </div>
  );
}
