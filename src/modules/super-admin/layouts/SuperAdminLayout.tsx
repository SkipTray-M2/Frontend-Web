import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { SkipTrayLogo } from '../../../components/graphics';
import { Button } from '../../../components/ui';
import { useAuth } from '../../../core/auth';

const NAV_ITEMS = [
  { to: '/super-admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/super-admin/tenants', label: 'University Tenants', icon: Building2, end: false },
  { to: '/super-admin/admins', label: 'University Admins', icon: Users, end: false },
  { to: '/super-admin/audit', label: 'Global Audit Logs', icon: ScrollText, end: false },
] as const;

export function SuperAdminLayout() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <SkipTrayLogo subtitle="Super Admin" />
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Super Admin Navigation" className="space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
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
        <div className="mb-3 min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">
            {profile?.name ?? 'Super Admin'}
          </p>
          <p className="truncate text-xs text-slate-500">{profile?.email ?? 'SUPER_ADMIN'}</p>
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
          <SkipTrayLogo subtitle="Super Admin" />
          <div className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
