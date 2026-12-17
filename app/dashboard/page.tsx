"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  History,
  Trash2,
  UserPlus,
  Lock,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

interface ProfileItem {
  id: string;
  name: string;
  isKids: boolean;
  maxAgeRating: string;
  hasPin: boolean;
}

interface WatchItem {
  $id: string;
  contentId: string;
  contentType: string;
  title: string;
  posterUrl?: string;
  watchedAt?: string;
}

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [watchlist, setWatchlist] = useState<WatchItem[]>([]);
  const [history, setHistory] = useState<WatchItem[]>([]);
  const [profiles, setProfiles] = useState<ProfileItem[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | undefined>();
  const [subscription, setSubscription] = useState<{
    plan: string;
    status: string;
    paymentsConfigured?: boolean;
  }>({ plan: "free", status: "active" });

  // New profile form
  const [newName, setNewName] = useState("");
  const [newIsKids, setNewIsKids] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    const [wlRes, histRes, profRes, subRes] = await Promise.all([
      fetch("/api/user/watchlist"),
      fetch("/api/user/history"),
      fetch("/api/user/profiles"),
      fetch("/api/subscriptions"),
    ]);

    if (wlRes.ok) setWatchlist((await wlRes.json()).items || []);
    if (histRes.ok) setHistory((await histRes.json()).items || []);
    if (profRes.ok) {
      const p = await profRes.json();
      setProfiles(p.profiles || []);
      setActiveProfileId(p.activeProfileId);
    }
    if (subRes.ok) {
      const s = await subRes.json();
      setSubscription({
        plan: s.subscription?.plan || "free",
        status: s.subscription?.status || "active",
        paymentsConfigured: s.paymentsConfigured,
      });
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  if (authLoading) {
    return <div className="mx-auto max-w-6xl p-8 text-sm text-zinc-400">Loading dashboard...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl p-12 text-center">
        <h1 className="text-2xl font-bold text-white">Sign in to view your Dashboard</h1>
        <p className="mt-2 text-sm text-zinc-400">
          Manage your watchlist, viewing profiles, parental controls, and watch history.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-xl bg-red-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-red-500"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const createProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/user/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        isKids: newIsKids,
        pin: newPin.length >= 4 ? newPin : undefined,
      }),
    });
    if (res.ok) {
      setNewName("");
      setNewPin("");
      setNewIsKids(false);
      setStatusMsg("Profile created!");
      loadData();
    } else {
      const d = await res.json();
      setStatusMsg(d.error || "Failed to create profile");
    }
  };

  const selectProfile = async (profile: ProfileItem) => {
    let pin: string | undefined;
    if (profile.hasPin) {
      pin = window.prompt(`Enter PIN for ${profile.name}:`) || undefined;
      if (!pin) return;
    }
    const res = await fetch("/api/user/profiles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: profile.id, pin }),
    });
    if (res.ok) {
      setActiveProfileId(profile.id);
      setStatusMsg(`Switched to profile: ${profile.name}`);
    } else {
      setStatusMsg("Invalid PIN");
    }
  };

  const clearHistory = async () => {
    await fetch("/api/user/history", { method: "DELETE" });
    setHistory([]);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            {user.email} • Role: <span className="uppercase text-zinc-200">{user.role}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs">
          <CreditCard className="h-4 w-4 text-emerald-400" />
          <div>
            <p className="font-semibold text-white uppercase">{subscription.plan.replace("_", " ")}</p>
            <p className="text-zinc-400">
              {subscription.paymentsConfigured ? "Billing active" : "Free tier (payments disabled)"}
            </p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-zinc-200">
          {statusMsg}
        </div>
      )}

      {/* Viewing Profiles & Parental Controls */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <ShieldCheck className="h-5 w-5 text-red-500" />
          <span>Viewing Profiles &amp; Parental Controls</span>
        </h2>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {profiles.map((p) => (
            <button
              key={p.id}
              onClick={() => selectProfile(p)}
              className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                activeProfileId === p.id
                  ? "border-red-500 bg-red-500/10"
                  : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
              }`}
            >
              <div>
                <p className="font-semibold text-white">{p.name}</p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {p.isKids ? "Kids Profile" : `Max Rating: ${p.maxAgeRating}`}
                </p>
              </div>
              {p.hasPin && <Lock className="h-4 w-4 text-amber-400" />}
            </button>
          ))}
        </div>

        <form
          onSubmit={createProfile}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-4"
        >
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Profile Name</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Kids, Alex"
              className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-zinc-400">4-Digit PIN (Optional)</label>
            <input
              type="password"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="1234"
              className="w-28 rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <label className="flex items-center gap-2 py-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={newIsKids}
              onChange={(e) => setNewIsKids(e.target.checked)}
              className="accent-red-600"
            />
            Kids Mode
          </label>
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-black hover:bg-zinc-200"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Profile
          </button>
        </form>
      </section>

      {/* My Watchlist */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Bookmark className="h-5 w-5 text-red-500" />
          <span>My Watchlist ({watchlist.length})</span>
        </h2>
        {watchlist.length === 0 ? (
          <p className="text-sm text-zinc-400">Your watchlist is empty. Explore titles to add them here.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-6">
            {watchlist.map((item) => (
              <Link
                key={item.$id}
                href={`/watch/${encodeURIComponent(item.contentId)}`}
                className="group overflow-hidden rounded-xl border border-white/10 bg-zinc-900"
              >
                {item.posterUrl && (
                  <img
                    src={item.posterUrl}
                    alt={item.title}
                    className="aspect-[2/3] w-full object-cover transition group-hover:scale-105"
                  />
                )}
                <p className="truncate p-2 text-xs font-medium text-white">{item.title}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Watch History */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <History className="h-5 w-5 text-red-500" />
            <span>Watch History</span>
          </h2>
          {history.length > 0 && (
            <button
              onClick={clearHistory}
              className="flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear History
            </button>
          )}
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-zinc-400">No watch history recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {history.map((h) => (
              <Link
                key={h.$id}
                href={`/watch/${encodeURIComponent(h.contentId)}`}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 hover:bg-white/[0.05]"
              >
                <div>
                  <p className="text-sm font-semibold text-white">{h.title}</p>
                  <p className="text-xs uppercase text-zinc-400">{h.contentType}</p>
                </div>
                {h.watchedAt && (
                  <span className="text-xs text-zinc-500">
                    {new Date(h.watchedAt).toLocaleDateString()}
                  </span>
                )}
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
