"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  ArchiveRestore,
  BarChart3,
  Bell,
  Bookmark,
  CalendarDays,
  Film,
  History,
  KeyRound,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Monitor,
  Moon,
  Palette,
  Search,
  Sun,
  Tv,
  User,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { ThemeMode, useTheme } from "./ThemeProvider";

const primaryTabs = [
  { href: "/dashboard", label: "Shows", icon: LayoutDashboard },
  { href: "/movies", label: "Movies", icon: Film },
  { href: "/search", label: "Discover", icon: Search },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
];

const moreItems = [
  { href: "/lists", label: "Custom Lists", icon: ListOrdered },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/history", label: "Watch History", icon: History },
  { href: "/community", label: "Community", icon: Users },
  { href: "/stats", label: "Watch Stats", icon: BarChart3 },
  { href: "/settings/backup", label: "Backup & Restore", icon: ArchiveRestore },
  { href: "/settings/subscriptions", label: "Streaming Subscriptions", icon: Tv },
  { href: "/settings/notifications", label: "Notification Settings", icon: Bell },
  { href: "/settings/appearance", label: "Appearance & Theme", icon: Palette },
  { href: "/settings/api-apps", label: "Developer API Apps", icon: KeyRound },
  { href: "/activate", label: "Activate Device", icon: Tv },
];

const mobileThemeOptions: { mode: ThemeMode; label: string; icon: typeof Moon }[] = [
  { mode: "dark", label: "Dark", icon: Moon },
  { mode: "light", label: "Light", icon: Sun },
  { mode: "system", label: "Device", icon: Monitor },
];

export function MobileTabBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const { themeMode, setThemeMode } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = moreItems.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50 mx-3 mb-2 rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {user ? `Signed in as @${user.username}` : "More"}
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-1">
              {mobileThemeOptions.map((opt) => {
                const Icon = opt.icon;
                const selected = themeMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    onClick={() => setThemeMode(opt.mode)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                      selected
                        ? "bg-indigo-600 text-white"
                        : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {user && (
                <Link
                  href={`/u/${user.username}`}
                  onClick={() => setMoreOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                    pathname === `/u/${user.username}`
                      ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                      : "border-slate-800 bg-slate-950/70 text-slate-200 hover:bg-slate-800"
                  }`}
                >
                  <User className="h-4 w-4 shrink-0" />
                  <span>My Profile</span>
                </Link>
              )}
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                      active
                        ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                        : "border-slate-800 bg-slate-950/70 text-slate-200 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800/90 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-5">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                onClick={() => setMoreOpen(false)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition ${
                  active ? "text-indigo-400" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition ${
              moreOpen || isMoreActive
                ? "text-indigo-400"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
