"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  ArchiveRestore,
  BarChart3,
  Bookmark,
  Film,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Search,
  Tv,
} from "lucide-react";
import { useAuth } from "./AuthProvider";

const navItems = [
  { href: "/dashboard", label: "My Shows", icon: LayoutDashboard },
  { href: "/movies", label: "Movies", icon: Film },
  { href: "/search", label: "Discover", icon: Search },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/settings/backup", label: "Backup", icon: ArchiveRestore },
  { href: "/settings/api-apps", label: "API Apps", icon: KeyRound },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  function onQuickSearch(e: FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      router.push(`/search?q=${encodeURIComponent(q)}`);
    } else {
      router.push("/search");
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap text-lg font-bold tracking-tight text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
              <Tv className="h-4 w-4" />
            </span>
            <span>
              Track<span className="text-indigo-400">IT</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition ${
                    active
                      ? "bg-indigo-500/15 text-indigo-300"
                      : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {/* Universal Search Bar + Button */}
          <form onSubmit={onQuickSearch} className="hidden items-center sm:flex">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search shows & movies..."
                className="w-36 rounded-l-lg border border-r-0 border-slate-700 bg-slate-900 py-1.5 pl-8 pr-2.5 text-xs text-white placeholder-slate-400 outline-none focus:border-indigo-500 xl:w-48"
              />
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-r-lg border border-indigo-600 bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500"
              title="Search movies & shows"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">Search</span>
            </button>
          </form>

          <Link
            href="/search"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 sm:hidden"
            title="Search"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            Search
          </Link>

          {loading ? (
            <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-800" />
          ) : user ? (
            <div className="flex shrink-0 items-center gap-2.5">
              <span className="hidden whitespace-nowrap text-xs text-slate-300 xl:inline">
                @{user.username}
              </span>
              <button
                onClick={handleLogout}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/login"
                className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
              >
                <Film className="h-3.5 w-3.5 shrink-0" />
                Get started
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Tablet / Mobile nav */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-800/70 px-4 py-2 lg:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? "bg-indigo-500/15 text-indigo-300"
                  : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
