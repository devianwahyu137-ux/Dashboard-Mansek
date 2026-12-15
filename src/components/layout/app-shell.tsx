'use client';

import {
  Award,
  BarChart3,
  CheckSquare,
  ClipboardCheck,
  Gift,
  Home,
  LogOut,
  Menu,
  PlusCircle,
  ShieldCheck,
  Trophy,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { signOutAction } from '@/features/auth/actions';
import {
  type AuthorizedUser,
  ROLE_HOME_ROUTES,
  ROLE_LABELS,
  type RoleCode,
  getUniqueRoleCodes,
} from '@/lib/auth/rbac';
import { cn } from '@/lib/utils';

interface WorkspaceMeta {
  role: RoleCode;
  href: string;
  label: string;
  subtitle: string;
  icon: typeof Award;
}

interface SubNavItem {
  href: string;
  label: string;
  icon: typeof Award;
  exact?: boolean;
}

const WORKSPACE_NAV_ITEMS: readonly WorkspaceMeta[] = [
  {
    role: 'EMPLOYEE',
    href: ROLE_HOME_ROUTES.EMPLOYEE,
    label: 'Workspace Employee',
    subtitle: 'Campaign & Pencapaian',
    icon: Award,
  },
  {
    role: 'REVIEWER',
    href: ROLE_HOME_ROUTES.REVIEWER,
    label: 'Workspace Reviewer',
    subtitle: 'Verifikasi Regional',
    icon: CheckSquare,
  },
  {
    role: 'ADMIN',
    href: ROLE_HOME_ROUTES.ADMIN,
    label: 'Workspace Admin',
    subtitle: 'Konfigurasi & Ledger',
    icon: ShieldCheck,
  },
  {
    role: 'MANAGEMENT',
    href: ROLE_HOME_ROUTES.MANAGEMENT,
    label: 'Workspace Management',
    subtitle: 'Ringkasan Eksekutif',
    icon: BarChart3,
  },
];

const EMPLOYEE_SIDEBAR_ITEMS: readonly SubNavItem[] = [
  { href: '/employee', label: 'Ringkasan', icon: Home, exact: true },
  { href: '/employee/campaigns', label: 'Campaign', icon: ClipboardCheck },
  { href: '/employee/submissions/new', label: 'Ajukan Pencapaian', icon: PlusCircle, exact: true },
  { href: '/employee/submissions', label: 'Riwayat Pengajuan', icon: Award, exact: true },
  { href: '/employee/leaderboard', label: 'Klasemen', icon: Trophy },
  { href: '/employee/rewards', label: 'Reward', icon: Gift },
  { href: '/employee/profile', label: 'Profil & Preferensi', icon: User },
];

const EMPLOYEE_MOBILE_TABS: readonly SubNavItem[] = [
  { href: '/employee', label: 'Ringkasan', icon: Home, exact: true },
  { href: '/employee/campaigns', label: 'Campaign', icon: ClipboardCheck },
  { href: '/employee/submissions/new', label: 'Ajukan', icon: PlusCircle, exact: true },
  { href: '/employee/submissions', label: 'Pengajuan', icon: Award, exact: true },
  { href: '/employee/leaderboard', label: 'Klasemen', icon: Trophy },
];

const ADMIN_SIDEBAR_ITEMS: readonly SubNavItem[] = [
  { href: '/admin', label: 'Ringkasan', icon: BarChart3, exact: true },
  { href: '/admin/campaigns', label: 'Campaign & Aturan', icon: ClipboardCheck },
  { href: '/admin/rewards', label: 'Reward', icon: Gift },
  { href: '/admin/participants', label: 'Peserta & Role', icon: User },
  { href: '/admin/audit', label: 'Audit & Ledger', icon: ShieldCheck },
  { href: '/admin/reports', label: 'Laporan & Ekspor', icon: BarChart3 },
];

const ADMIN_MOBILE_TABS: readonly SubNavItem[] = [
  { href: '/admin', label: 'Ringkasan', icon: BarChart3, exact: true },
  { href: '/admin/campaigns', label: 'Campaign', icon: ClipboardCheck },
  { href: '/admin/rewards', label: 'Reward', icon: Gift },
  { href: '/admin/participants', label: 'Peserta', icon: User },
  { href: '/admin/reports', label: 'Laporan', icon: BarChart3 },
];

const REVIEWER_ITEMS: readonly SubNavItem[] = [
  { href: '/reviewer', label: 'Ringkasan', icon: CheckSquare, exact: true },
  { href: '/reviewer/queue', label: 'Antrean Review', icon: ClipboardCheck },
];

const MANAGEMENT_ITEMS: readonly SubNavItem[] = [
  { href: '/management', label: 'Ringkasan Eksekutif', icon: BarChart3, exact: true },
  { href: '/management/reports', label: 'Laporan & Ekspor', icon: ClipboardCheck },
];

function isNavItemActive(pathname: string, item: SubNavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

interface AppShellProps {
  user: AuthorizedUser;
  jakartaTimestamp: string;
  children: ReactNode;
}

export function AppShell({ user, jakartaTimestamp, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const userRoles = getUniqueRoleCodes(user);
  const authorizedNavItems = WORKSPACE_NAV_ITEMS.filter((item) => userRoles.includes(item.role));

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeWorkspaceSection: {
    label: string;
    sidebarItems: readonly SubNavItem[];
    mobileTabs: readonly SubNavItem[];
  } | null = pathname.startsWith('/employee')
    ? {
        label: 'Menu Employee',
        sidebarItems: EMPLOYEE_SIDEBAR_ITEMS,
        mobileTabs: EMPLOYEE_MOBILE_TABS,
      }
    : pathname.startsWith('/admin')
      ? {
          label: 'Menu Administrator',
          sidebarItems: ADMIN_SIDEBAR_ITEMS,
          mobileTabs: ADMIN_MOBILE_TABS,
        }
      : pathname.startsWith('/reviewer')
        ? { label: 'Menu Reviewer', sidebarItems: REVIEWER_ITEMS, mobileTabs: REVIEWER_ITEMS }
        : pathname.startsWith('/management')
          ? {
              label: 'Menu Management',
              sidebarItems: MANAGEMENT_ITEMS,
              mobileTabs: MANAGEMENT_ITEMS,
            }
          : null;

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-5 p-4 lg:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-brand-navy text-xs font-bold tracking-wider text-brand-gold border border-brand-gold/40">
              A3
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight">AREA 3</p>
              <p className="truncate text-[11px] text-muted-foreground">
                Performance &amp; Rewards Hub
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup drawer navigasi"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="rounded-md border border-border bg-muted/45 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Akun Terverifikasi
            </span>
            <Badge variant="success">Aktif</Badge>
          </div>
          <div>
            <p className="truncate text-sm font-semibold">{user.fullName}</p>
            <p className="truncate font-mono text-xs text-muted-foreground">{user.employeeCode}</p>
          </div>
          <div className="flex flex-wrap gap-1 pt-0.5">
            {userRoles.map((role) => (
              <Badge key={role} variant="gold">
                {ROLE_LABELS[role]}
              </Badge>
            ))}
          </div>
          {user.regionName ? (
            <p className="flex items-center gap-1.5 pt-0.5 text-xs text-muted-foreground">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-success" strokeWidth={1.75} />
              <span className="truncate">{user.regionName}</span>
            </p>
          ) : null}
        </div>

        {authorizedNavItems.length > 1 ? (
          <nav aria-label="Pindah Workspace" className="space-y-1.5">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspace ({authorizedNavItems.length})
            </p>
            <div className="space-y-1">
              {authorizedNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-xs transition-colors',
                      isActive
                        ? 'bg-brand-navy text-brand-neutral border border-brand-gold/40 dark:bg-accent dark:text-accent-foreground'
                        : 'text-foreground hover:bg-muted',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isActive ? 'text-brand-gold' : 'text-muted-foreground',
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{item.label}</span>
                      <span
                        className={cn(
                          'block truncate text-[11px]',
                          isActive
                            ? 'text-brand-neutral/75 dark:text-muted-foreground'
                            : 'text-muted-foreground',
                        )}
                      >
                        {item.subtitle}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}

        {activeWorkspaceSection ? (
          <nav aria-label={activeWorkspaceSection.label} className="space-y-1">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {activeWorkspaceSection.label}
            </p>
            {activeWorkspaceSection.sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = isNavItemActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors',
                    isActive
                      ? 'border border-brand-gold/35 bg-accent font-semibold text-accent-foreground'
                      : 'text-foreground hover:bg-muted',
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0',
                      isActive ? 'text-accent-foreground' : 'text-muted-foreground',
                    )}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}
      </div>

      <div className="border-t border-border p-4 space-y-3">
        <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
          {jakartaTimestamp}
        </p>
        <form action={signOutAction}>
          <Button type="submit" variant="outline" className="min-h-11 w-full justify-start gap-2">
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
            <span>Keluar dari Sesi</span>
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row overflow-x-clip">
      {/* Mobile / Tablet Compact Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 lg:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-navy text-xs font-bold tracking-wider text-brand-gold border border-brand-gold/40">
            A3
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">AREA 3 Hub</p>
            <p className="truncate text-[11px] text-muted-foreground">
              {user.regionName ?? 'Area 3'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-10 w-10"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileMenuOpen}
          >
            <Menu className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Mobile / Tablet Slide-over Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigasi Aplikasi"
        >
          <button
            type="button"
            aria-label="Tutup menu latar belakang"
            className="fixed inset-0 bg-black/55"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] overflow-y-auto border-r border-border bg-card shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-border lg:bg-card">
        {sidebarContent}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="hidden lg:flex items-center justify-between border-b border-border bg-card px-8 py-3">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            One Team. One Challenge. One Achievement.
          </p>
          <div className="flex items-center gap-3">
            <span className="rounded-md border border-border bg-muted/40 px-2.5 py-1 font-mono text-xs text-muted-foreground tabular-nums">
              {jakartaTimestamp}
            </span>
            <ThemeToggle />
          </div>
        </div>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>

      {/* Mobile / Tablet Bottom Navigation (capped at <= 5 tabs for clean touch targets on 320px+) */}
      {activeWorkspaceSection ? (
        <nav
          aria-label={`Navigasi cepat ${activeWorkspaceSection.label}`}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur-xs px-1 pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <div
            className="grid gap-0.5"
            style={{
              gridTemplateColumns: `repeat(${activeWorkspaceSection.mobileTabs.length}, minmax(0, 1fr))`,
            }}
          >
            {activeWorkspaceSection.mobileTabs.map((item) => {
              const Icon = item.icon;
              const isActive = isNavItemActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 rounded-sm px-1 text-[10px] font-medium transition-colors',
                    isActive
                      ? 'text-primary dark:text-brand-gold font-semibold'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate max-w-full">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
