'use client';

import {
  Activity,
  BarChart3,
  Bell,
  Check,
  CheckCheck,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Compass,
  FileText,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  PlusCircle,
  Trophy,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useSyncExternalStore, type ReactNode } from 'react';

import { RegionalAccentMark, StaticIllustration } from '@/components/arena/illustrations';
import { AmbientBackdrop } from '@/components/layout/ambient-backdrop';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { StatusBadge } from '@/components/ui/status-badge';
import { ToastProvider } from '@/components/ui/toast';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { signOutAction } from '@/features/auth/actions';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/features/submissions/actions';
import {
  type AuthorizedUser,
  ROLE_LABELS,
  getUniqueRoleCodes,
  resolveV3LandingRoute,
} from '@/lib/auth/rbac';
import {
  getUnifiedMobileTabs,
  getUnifiedTaskNavGroups,
  isNavItemActive,
  type NavIconKey,
  PARTICIPANT_PRIMARY_ACTION,
  resolveShellHeaderTitle,
} from '@/lib/navigation/config';
import { formatJakartaDateTime } from '@/lib/time/jakarta';
import { cn, getUserInitials } from '@/lib/utils';

export interface ShellNotificationItem {
  id: string;
  title: string;
  body: string;
  entity_type?: string | null;
  entity_id?: string | null;
  is_read: boolean;
  created_at: string;
}

const ICONS: Record<NavIconKey, typeof Home> = {
  home: Home,
  compass: Compass,
  trophy: Trophy,
  activity: Activity,
  plus: PlusCircle,
  barChart: BarChart3,
  checkSquare: CheckSquare,
  clipboard: ClipboardCheck,
  users: User,
  fileText: FileText,
  helpCircle: HelpCircle,
  menu: Menu,
};

const SIDEBAR_STORAGE_KEY = 'area3-sidebar-collapsed';
const SIDEBAR_EVENT = 'area3-sidebar-change';

function subscribeSidebar(callback: () => void): () => void {
  window.addEventListener(SIDEBAR_EVENT, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(SIDEBAR_EVENT, callback);
    window.removeEventListener('storage', callback);
  };
}

function getSidebarSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function resolveNotificationHref(
  notif: ShellNotificationItem,
  onEmployeeRoute: boolean,
  roles: readonly string[],
): string | null {
  if (notif.entity_type === 'submission' && notif.entity_id) {
    if (!onEmployeeRoute && (roles.includes('REVIEWER') || roles.includes('ADMIN'))) {
      return `/reviewer/queue?selected=${notif.entity_id}`;
    }
    if (roles.includes('EMPLOYEE')) {
      return `/employee/submissions/${notif.entity_id}`;
    }
    if (roles.includes('REVIEWER') || roles.includes('ADMIN')) {
      return `/reviewer/queue?selected=${notif.entity_id}`;
    }
  }
  if (notif.entity_type === 'reward_award' || notif.entity_type === 'reward') {
    return onEmployeeRoute || !roles.includes('ADMIN') ? '/employee/rewards' : '/admin/rewards';
  }
  if (notif.entity_type === 'campaign' && notif.entity_id && roles.includes('EMPLOYEE')) {
    return `/employee/campaigns/${notif.entity_id}`;
  }
  return null;
}

interface AppShellProps {
  user: AuthorizedUser;
  unreadNotifications?: number;
  notifications?: readonly ShellNotificationItem[];
  children: ReactNode;
}

export function AppShell({
  user,
  unreadNotifications = 0,
  notifications = [],
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const desktopCollapsed = useSyncExternalStore(subscribeSidebar, getSidebarSnapshot, () => false);

  function toggleDesktopSidebar() {
    const next = !getSidebarSnapshot();
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore restricted storage errors.
    }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }

  const userRoles = getUniqueRoleCodes(user);
  const hasEmployeeRole = userRoles.includes('EMPLOYEE');
  const onEmployeeRoute = pathname.startsWith('/employee');
  const landingHome = resolveV3LandingRoute(user);
  const headerTitle = resolveShellHeaderTitle(pathname);
  const navGroups = getUnifiedTaskNavGroups(user);
  const mobileTabs = getUnifiedMobileTabs(user);

  const initials = getUserInitials(user.fullName);

  function renderNavItems(collapsed: boolean, onNavigate?: () => void) {
    return (
      <div className="space-y-4">
        {hasEmployeeRole ? (
          <div>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href={PARTICIPANT_PRIMARY_ACTION.href}
                    onClick={onNavigate}
                    aria-label={PARTICIPANT_PRIMARY_ACTION.label}
                    className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[var(--surface-shadow)] transition-opacity hover:opacity-92"
                  >
                    <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">{PARTICIPANT_PRIMARY_ACTION.label}</TooltipContent>
              </Tooltip>
            ) : (
              <Link
                href={PARTICIPANT_PRIMARY_ACTION.href}
                onClick={onNavigate}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--surface-shadow)] transition-opacity hover:opacity-92"
              >
                <PlusCircle className="h-4 w-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                <span className="truncate">{PARTICIPANT_PRIMARY_ACTION.label}</span>
              </Link>
            )}
          </div>
        ) : null}

        <nav aria-label="Navigasi tugas AREA 3" className="space-y-3.5">
          {navGroups.map((group, groupIdx) => (
            <div
              key={group.id}
              className={cn('space-y-1', groupIdx > 0 && 'border-t border-border/70 pt-3')}
            >
              {!collapsed ? (
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {group.label}
                </p>
              ) : null}

              {group.items.map((item) => {
                const Icon = ICONS[item.icon];
                const isActive = isNavItemActive(pathname, item);
                const isCommandHighlight = item.id === 'ops-command-center' && isActive;
                const linkEl = (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    className={cn(
                      'group relative flex min-h-11 items-center rounded-lg text-sm transition-colors duration-150',
                      collapsed ? 'mx-auto h-11 w-11 justify-center' : 'gap-2.5 px-3 py-2',
                      isCommandHighlight
                        ? 'border border-brand-gold/45 bg-accent font-semibold text-accent-foreground'
                        : isActive
                          ? 'bg-primary/10 font-semibold text-primary dark:bg-elevated dark:text-foreground'
                          : 'font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )}
                  >
                    {isActive && !isCommandHighlight ? (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary dark:bg-brand-gold"
                      />
                    ) : null}
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0 transition-colors duration-150',
                        isCommandHighlight
                          ? 'text-brand-gold'
                          : isActive
                            ? 'text-primary dark:text-brand-gold'
                            : 'text-muted-foreground group-hover:text-foreground',
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </Link>
                );

                if (!collapsed) return linkEl;

                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <ToastProvider>
      <TooltipProvider delayDuration={180}>
        <div className="relative flex min-h-screen flex-col overflow-x-clip bg-background text-foreground md:flex-row">
          <AmbientBackdrop variant="shell" />
          {/* Tablet Portrait Adaptive Rail (md -> < lg) & Desktop Collapsible Sidebar (lg+) */}
          <aside
            aria-label="Navigasi samping"
            className={cn(
              'hidden md:sticky md:top-0 md:z-20 md:flex md:h-screen md:shrink-0 md:flex-col md:border-r md:border-border md:bg-card/95 md:backdrop-blur-xs md:transition-[width] md:duration-200',
              desktopCollapsed ? 'md:w-[72px] lg:w-[72px]' : 'md:w-[72px] lg:w-[236px]',
            )}
          >
            <div className="flex h-14 items-center justify-between border-b border-border/80 px-3">
              <Link
                href={landingHome}
                className={cn(
                  'flex min-w-0 items-center gap-2.5',
                  desktopCollapsed && 'lg:mx-auto',
                )}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-brand-navy text-xs font-bold tracking-wider text-brand-gold">
                  A3
                </div>
                <div className={cn('hidden min-w-0', !desktopCollapsed && 'lg:block')}>
                  <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                    AREA 3
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">Performance Hub</p>
                </div>
              </Link>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleDesktopSidebar}
                aria-label={desktopCollapsed ? 'Bentangkan sidebar' : 'Ciutkan sidebar'}
                className={cn('hidden h-10 w-10 lg:inline-flex', desktopCollapsed && 'lg:hidden')}
              >
                <PanelLeftClose className="h-4 w-4 text-muted-foreground" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto px-2.5 py-4">
              <div className="lg:hidden">{renderNavItems(true)}</div>
              <div className="hidden lg:block">{renderNavItems(desktopCollapsed)}</div>
            </div>

            <div className="border-t border-border/80 p-2.5">
              {desktopCollapsed ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={toggleDesktopSidebar}
                      aria-label="Bentangkan sidebar"
                      className="mx-auto hidden h-10 w-10 lg:flex"
                    >
                      <PanelLeftOpen className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="right">Bentangkan sidebar</TooltipContent>
                </Tooltip>
              ) : null}

              {!desktopCollapsed ? (
                <div className="hidden space-y-1 pb-2 lg:block">
                  <p className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    Sekunder
                  </p>
                  <Link
                    href="/guidebook"
                    className={cn(
                      'flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium transition-colors',
                      pathname.startsWith('/guidebook')
                        ? 'bg-primary/10 font-semibold text-primary dark:bg-elevated dark:text-foreground'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )}
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pusat Bantuan</span>
                  </Link>
                  <Link
                    href={hasEmployeeRole ? '/employee/profile' : '/profile'}
                    className={cn(
                      'flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-medium transition-colors',
                      pathname === '/profile' || pathname === '/employee/profile'
                        ? 'bg-primary/10 font-semibold text-primary dark:bg-elevated dark:text-foreground'
                        : 'text-muted-foreground hover:bg-muted/70 hover:text-foreground',
                    )}
                  >
                    <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Profil</span>
                  </Link>
                </div>
              ) : null}

              {!desktopCollapsed ? (
                <div className="hidden items-center justify-between px-2 py-1 text-[11px] text-muted-foreground lg:flex">
                  <span>Standar WIB (UTC+7)</span>
                  <span className="font-medium text-foreground/80">Area 3</span>
                </div>
              ) : null}
            </div>
          </aside>

          {/* Responsive Slide-over Navigation Sheet (Mobile & Tablet Portrait Drawer) */}
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetContent side="left" showCloseButton className="p-0 lg:hidden">
              <SheetHeader className="border-b border-border/80 pb-4">
                <div className="flex items-center gap-2.5 pr-8">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-gold/40 bg-brand-navy text-xs font-bold tracking-wider text-brand-gold">
                    A3
                  </div>
                  <div className="min-w-0">
                    <SheetTitle className="text-sm">AREA 3 Hub</SheetTitle>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {user.regionName ?? 'Regional Area 3'}
                    </p>
                  </div>
                </div>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-4">
                {renderNavItems(false, () => setDrawerOpen(false))}
              </div>
              <div className="border-t border-border/80 px-4 py-3">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Navigasi Sekunder
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <Link
                    href="/guidebook"
                    onClick={() => setDrawerOpen(false)}
                    className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-elevated/60 px-3 text-xs font-medium text-foreground hover:bg-muted/70"
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pusat Bantuan</span>
                  </Link>
                  <Link
                    href={hasEmployeeRole ? '/employee/profile' : '/profile'}
                    onClick={() => setDrawerOpen(false)}
                    className="flex min-h-10 items-center gap-2 rounded-lg border border-border bg-elevated/60 px-3 text-xs font-medium text-foreground hover:bg-muted/70"
                  >
                    <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Profil</span>
                  </Link>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Main Shell Column (keep z-auto so fixed Command View z-40 overlays sidebar z-20 cleanly) */}
          <div className="relative flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-1 border-b border-border/80 bg-card/90 px-2.5 backdrop-blur-md sm:gap-2 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0 lg:hidden"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Buka menu navigasi"
                  aria-expanded={drawerOpen}
                >
                  <Menu className="h-4 w-4" />
                </Button>

                <div className="flex min-w-0 items-center gap-2">
                  <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md border border-brand-gold/40 bg-brand-navy text-[10px] font-bold tracking-wider text-brand-gold sm:flex md:hidden">
                    A3
                  </span>
                  <p className="truncate text-[12.5px] font-semibold tracking-tight text-foreground sm:text-sm">
                    {headerTitle}
                  </p>
                  {user.regionName ? (
                    <span className="hidden items-center gap-1.5 rounded-md border border-border bg-elevated px-2.5 py-1 text-xs font-medium text-foreground/85 sm:inline-flex">
                      <RegionalAccentMark regionName={user.regionName} />
                      <span>{user.regionName}</span>
                    </span>
                  ) : null}
                  <span
                    title="Lingkungan demonstrasi data sintetis"
                    className="hidden items-center rounded-md border border-brand-gold/40 bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground sm:inline-flex"
                  >
                    Demo
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                {hasEmployeeRole && onEmployeeRoute ? (
                  <Link
                    href={PARTICIPANT_PRIMARY_ACTION.href}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-primary px-2 text-[11.5px] font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-92 md:hidden"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Ajukan</span>
                  </Link>
                ) : null}

                <Link
                  href="/guidebook"
                  aria-label="Pusat Bantuan"
                  title="Pusat Bantuan & Panduan"
                  className={cn(
                    'hidden h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted/70 sm:inline-flex',
                    pathname.startsWith('/guidebook') &&
                      'border-brand-gold/50 bg-accent text-accent-foreground',
                  )}
                >
                  <HelpCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>

                {/* Interactive Notification Popover */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="relative h-10 w-10 shrink-0"
                      aria-label={`Notifikasi (${unreadNotifications} belum dibaca)`}
                    >
                      <Bell className="h-4 w-4" strokeWidth={1.75} />
                      {unreadNotifications > 0 ? (
                        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-gold px-1 text-[10px] font-bold text-[#14283E] ring-2 ring-card tabular-nums">
                          {unreadNotifications > 9 ? '9+' : unreadNotifications}
                        </span>
                      ) : null}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[min(22rem,calc(100vw-1.5rem))] p-0" align="end">
                    <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                      <p className="text-sm font-semibold text-foreground">Notifikasi</p>
                      <div className="flex items-center gap-2">
                        {unreadNotifications > 0 ? (
                          <form action={markAllNotificationsReadAction}>
                            <button
                              type="submit"
                              className="inline-flex min-h-8 items-center gap-1 rounded px-2 text-[11px] font-medium text-primary hover:bg-muted hover:underline dark:text-brand-gold"
                            >
                              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Tandai semua</span>
                            </button>
                          </form>
                        ) : null}
                        {unreadNotifications > 0 ? (
                          <Badge variant="gold">{unreadNotifications} baru</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Semua terbaca</span>
                        )}
                      </div>
                    </div>

                    {notifications.length > 0 ? (
                      <ul className="max-h-80 divide-y divide-border/80 overflow-y-auto">
                        {notifications.map((notif) => {
                          const dest = resolveNotificationHref(notif, onEmployeeRoute, userRoles);
                          return (
                            <li
                              key={notif.id}
                              className={cn(
                                'px-4 py-3 text-xs transition-colors',
                                !notif.is_read && 'bg-accent/35',
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                {dest ? (
                                  <Link
                                    href={dest}
                                    className="font-semibold text-foreground leading-5 hover:text-primary hover:underline dark:hover:text-brand-gold"
                                  >
                                    {notif.title}
                                  </Link>
                                ) : (
                                  <p className="font-semibold text-foreground leading-5">
                                    {notif.title}
                                  </p>
                                )}
                                {!notif.is_read ? (
                                  <form action={markNotificationReadAction}>
                                    <input type="hidden" name="notificationId" value={notif.id} />
                                    <button
                                      type="submit"
                                      aria-label={`Tandai dibaca: ${notif.title}`}
                                      className="inline-flex min-h-9 items-center gap-1 rounded px-2 text-xs font-medium text-primary hover:bg-muted dark:text-brand-gold"
                                    >
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Tandai</span>
                                    </button>
                                  </form>
                                ) : null}
                              </div>
                              <p className="mt-1 line-clamp-2 text-muted-foreground leading-5">
                                {notif.body}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                                {formatJakartaDateTime(notif.created_at, user.preferredLocale)}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <div className="flex flex-col items-center gap-2 px-4 py-7 text-center">
                        <StaticIllustration name="empty-queue" width={68} height={56} />
                        <p className="text-xs text-muted-foreground">
                          Belum ada notifikasi aktivitas terbaru.
                        </p>
                      </div>
                    )}

                    {hasEmployeeRole && onEmployeeRoute ? (
                      <div className="border-t border-border px-4 py-2.5">
                        <Link
                          href="/employee/submissions"
                          className="flex min-h-9 items-center justify-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                        >
                          Lihat Riwayat Aktivitas Saya
                        </Link>
                      </div>
                    ) : userRoles.includes('ADMIN') || userRoles.includes('REVIEWER') ? (
                      <div className="border-t border-border px-4 py-2.5">
                        <Link
                          href="/reviewer/queue"
                          className="flex min-h-9 items-center justify-center text-xs font-medium text-primary hover:underline dark:text-brand-gold"
                        >
                          Buka Antrean Verifikasi
                        </Link>
                      </div>
                    ) : null}
                  </PopoverContent>
                </Popover>

                <ThemeToggle />

                {/* Account Avatar Dropdown Menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label={`Menu akun ${user.fullName}`}
                      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-2 py-1 text-left transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                        {initials}
                      </span>
                      <span className="hidden max-w-[140px] truncate text-xs font-medium text-foreground lg:block">
                        {user.fullName}
                      </span>
                      <ChevronDown
                        className="hidden h-3.5 w-3.5 text-muted-foreground lg:block"
                        aria-hidden="true"
                      />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuLabel className="space-y-1.5 font-normal">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {user.fullName}
                        </p>
                        <StatusBadge status={user.status} />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        <span className="tabular-nums">{user.employeeCode}</span>
                        {user.regionName ? ` · ${user.regionName}` : ''}
                      </p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {userRoles.map((role) => (
                          <Badge key={role} variant="navy">
                            {ROLE_LABELS[role]}
                          </Badge>
                        ))}
                      </div>
                    </DropdownMenuLabel>

                    <DropdownMenuSeparator />

                    <DropdownMenuGroup>
                      <DropdownMenuItem asChild>
                        <Link href={hasEmployeeRole ? '/employee/profile' : '/profile'}>
                          <User className="h-4 w-4 text-muted-foreground" />
                          <span>Profil &amp; Preferensi</span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/guidebook">
                          <HelpCircle className="h-4 w-4 text-muted-foreground" />
                          <span>Pusat Bantuan</span>
                        </Link>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem
                      onSelect={() => {
                        const form = document.getElementById(
                          'area3-signout-form',
                        ) as HTMLFormElement | null;
                        form?.requestSubmit();
                      }}
                      className="text-destructive focus:bg-destructive-surface focus:text-destructive"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Keluar dari Sesi</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <form id="area3-signout-form" action={signOutAction} className="hidden" />

            {/* Fluid Workspace Main Surface */}
            <main className="w-full flex-1 px-4 pt-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] sm:px-6 md:py-7 lg:px-8">
              <div className="mx-auto w-full max-w-[1600px]">{children}</div>
            </main>
          </div>

          {/* Mobile Bottom Navigation (< md = < 768px only) */}
          {mobileTabs.length ? (
            <nav
              aria-label="Navigasi cepat AREA 3"
              className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs md:hidden"
            >
              <div
                className="grid gap-0.5"
                style={{
                  gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))`,
                }}
              >
                {mobileTabs.map((item) => {
                  const Icon = ICONS[item.icon];
                  if (item.action === 'drawer') {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        aria-expanded={drawerOpen}
                        className={cn(
                          'flex min-h-12 flex-col items-center justify-center gap-1 rounded-md px-1 text-[11px] font-medium transition-colors',
                          drawerOpen
                            ? 'font-semibold text-primary dark:text-brand-gold'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
                      </button>
                    );
                  }
                  const isActive = isNavItemActive(pathname, item);
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex min-h-12 flex-col items-center justify-center gap-1 rounded-md px-1 text-[11px] font-medium transition-colors',
                        isActive
                          ? 'font-semibold text-primary dark:text-brand-gold'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="max-w-full truncate">{item.shortLabel ?? item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </nav>
          ) : null}
        </div>
      </TooltipProvider>
    </ToastProvider>
  );
}
