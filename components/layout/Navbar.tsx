"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Film,
  User,
  LogOut,
  Shield,
  LayoutDashboard,
  Menu,
  X,
  Play,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import type { UnifiedContent } from "@/lib/types/content";

export function Navbar() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<UnifiedContent[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&limit=6`
        );
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.results || []);
          setShowSuggestions(true);
        }
      } catch {
        // Ignore transient search errors
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setShowSuggestions(false);
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0a0a0f]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-600 text-white shadow-lg shadow-red-600/30">
              <Play className="h-4 w-4 fill-current" />
            </span>
            <span className="bg-gradient-to-r from-white to-zinc-400 bg-clip-text text-transparent">
              CharmShow
            </span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-300 md:flex">
            <Link href="/" className="transition hover:text-white">
              Home
            </Link>
            <Link href="/search?type=movie" className="transition hover:text-white">
              Movies
            </Link>
            <Link href="/search?type=anime" className="transition hover:text-white">
              Anime
            </Link>
            <Link href="/search?type=series" className="transition hover:text-white">
              Series
            </Link>
            <Link href="/search?playableOnly=true" className="transition hover:text-red-400">
              Free Streams
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div ref={searchRef} className="relative hidden sm:block">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                placeholder="Search movies, anime, shows..."
                className="w-56 rounded-full border border-white/15 bg-white/5 py-1.5 pl-9 pr-4 text-sm text-white placeholder-zinc-400 outline-none transition focus:w-72 focus:border-red-500 focus:bg-white/10"
              />
            </form>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 shadow-2xl backdrop-blur-xl">
                {suggestions.map((item) => (
                  <Link
                    key={item.id}
                    href={`/watch/${encodeURIComponent(item.id)}`}
                    onClick={() => setShowSuggestions(false)}
                    className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-white/10"
                  >
                    {item.posterUrl ? (
                      <img
                        src={item.posterUrl}
                        alt={item.title}
                        className="h-12 w-9 rounded object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-9 items-center justify-center rounded bg-zinc-800">
                        <Film className="h-4 w-4 text-zinc-500" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{item.title}</p>
                      <p className="text-xs text-zinc-400">
                        {item.contentType.toUpperCase()} {item.releaseYear ? `• ${item.releaseYear}` : ""}
                        {item.isPlayable ? " • Streamable" : ""}
                      </p>
                    </div>
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleSearchSubmit}
                  className="w-full border-t border-white/10 bg-white/5 py-2 text-center text-xs font-medium text-red-400 hover:bg-white/10"
                >
                  View all results for &ldquo;{query}&rdquo;
                </button>
              </div>
            )}
          </div>

          {user ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/dashboard"
                className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium text-zinc-200 transition hover:bg-white/10"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>{user.name.split(" ")[0]}</span>
              </Link>
              {(user.role === "admin" || user.role === "moderator") && (
                <Link
                  href="/admin"
                  className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-sm font-medium text-amber-300 transition hover:bg-amber-500/20"
                >
                  <Shield className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              )}
              <button
                onClick={logout}
                title="Sign out"
                className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden items-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-red-500 md:flex"
            >
              <User className="h-4 w-4" />
              <span>Sign In</span>
            </Link>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-zinc-300 hover:bg-white/10 md:hidden"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#0a0a0f] px-4 py-4 md:hidden">
          <form onSubmit={handleSearchSubmit} className="mb-4">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies, anime, shows..."
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none"
            />
          </form>
          <div className="flex flex-col gap-3 text-sm text-zinc-300">
            <Link href="/" onClick={() => setMobileOpen(false)}>Home</Link>
            <Link href="/search?type=movie" onClick={() => setMobileOpen(false)}>Movies</Link>
            <Link href="/search?type=anime" onClick={() => setMobileOpen(false)}>Anime</Link>
            <Link href="/search?type=series" onClick={() => setMobileOpen(false)}>Series</Link>
            <Link href="/search?playableOnly=true" onClick={() => setMobileOpen(false)}>Free Streams</Link>
            {user ? (
              <>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)}>Dashboard</Link>
                {(user.role === "admin" || user.role === "moderator") && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)}>Admin</Link>
                )}
                <button onClick={logout} className="text-left text-red-400">Sign Out</button>
              </>
            ) : (
              <Link href="/login" className="font-semibold text-red-400" onClick={() => setMobileOpen(false)}>
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
