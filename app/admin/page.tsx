"use client";

import React, { useEffect, useState } from "react";
import {
  Shield,
  RefreshCw,
  PlusCircle,
  Users,
  Film,
  AlertCircle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

interface AdminOverview {
  analytics: {
    totalUsers: number;
    totalCatalogItems: number;
    openReports: number;
  };
  integrations: Record<string, boolean>;
  catalog: Record<string, unknown>[];
  syncJobs: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
}

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Add content form
  const [title, setTitle] = useState("");
  const [contentType, setContentType] = useState("movie");
  const [description, setDescription] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [posterUrl, setPosterUrl] = useState("");
  const [licenseName, setLicenseName] = useState("Creative Commons Attribution 4.0");
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadOverview = async () => {
    const res = await fetch("/api/admin/overview");
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setError(err.error || "Admin access required");
      return;
    }
    setData(await res.json());
  };

  useEffect(() => {
    if (user) loadOverview();
  }, [user]);

  const triggerSync = async () => {
    setSyncing(true);
    setActionMsg(null);
    const res = await fetch("/api/admin/sync", { method: "POST" });
    const d = await res.json();
    setSyncing(false);
    setActionMsg(res.ok ? `Sync completed (${d.itemsProcessed} items)` : d.error);
    loadOverview();
  };

  const handleAddContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionMsg(null);
    const res = await fetch("/api/admin/content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        contentType,
        description,
        streamUrl: streamUrl || undefined,
        posterUrl: posterUrl || undefined,
        licenseName,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setTitle("");
      setDescription("");
      setStreamUrl("");
      setPosterUrl("");
      setActionMsg("Authorized content added to catalog!");
      loadOverview();
    } else {
      setActionMsg(d.error || "Failed to add content");
    }
  };

  if (authLoading) {
    return <div className="mx-auto max-w-7xl p-8 text-sm text-zinc-400">Checking permissions...</div>;
  }

  if (!user || (user.role !== "admin" && user.role !== "moderator") || error) {
    return (
      <div className="mx-auto max-w-xl p-12 text-center">
        <Shield className="mx-auto mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold text-white">Protected Admin Dashboard</h1>
        <p className="mt-2 text-sm text-zinc-400">
          {error || "This area requires an admin or moderator role in Appwrite users_profiles."}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white sm:text-3xl">Admin Operations Console</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Manage catalog, authorized streams, third-party API sync, and audit logs.
          </p>
        </div>
        <button
          onClick={triggerSync}
          disabled={syncing}
          className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
          <span>{syncing ? "Synchronizing..." : "Trigger Content Sync"}</span>
        </button>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-xs text-white">
          {actionMsg}
        </div>
      )}

      {data && (
        <>
          {/* Analytics Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <Users className="h-5 w-5 text-blue-400" />
              <p className="mt-3 text-2xl font-black text-white">{data.analytics.totalUsers}</p>
              <p className="text-xs text-zinc-400">Total Registered Users</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <Film className="h-5 w-5 text-emerald-400" />
              <p className="mt-3 text-2xl font-black text-white">{data.analytics.totalCatalogItems}</p>
              <p className="text-xs text-zinc-400">Catalog Items in Appwrite</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <AlertCircle className="h-5 w-5 text-amber-400" />
              <p className="mt-3 text-2xl font-black text-white">{data.analytics.openReports}</p>
              <p className="text-xs text-zinc-400">Open Content Reports</p>
            </div>
          </div>

          {/* API Integrations Status */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <h2 className="mb-4 text-sm font-bold uppercase tracking-wider text-zinc-300">
              Provider Integration Status
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {Object.entries(data.integrations).map(([key, enabled]) => (
                <div
                  key={key}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs"
                >
                  {enabled ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <XCircle className="h-4 w-4 text-zinc-500" />
                  )}
                  <span className="capitalize text-zinc-200">{key}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Add Authorized Content */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-white">
              <PlusCircle className="h-5 w-5 text-red-500" />
              <span>Publish Authorized Video Content</span>
            </h2>
            <form onSubmit={handleAddContent} className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
              />
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
              >
                <option value="movie">Movie</option>
                <option value="anime">Anime</option>
                <option value="series">Web Series</option>
                <option value="tv">TV Show</option>
                <option value="documentary">Documentary</option>
              </select>
              <input
                type="url"
                placeholder="HLS (.m3u8) or MP4 Stream URL"
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="url"
                placeholder="Poster URL"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
              />
              <input
                type="text"
                placeholder="License Name"
                value={licenseName}
                onChange={(e) => setLicenseName(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none sm:col-span-2"
              />
              <textarea
                required
                rows={3}
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="rounded-xl border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white outline-none sm:col-span-2"
              />
              <button
                type="submit"
                className="w-fit rounded-xl bg-white px-5 py-2 text-xs font-bold text-black hover:bg-zinc-200"
              >
                Add to Catalog
              </button>
            </form>
          </section>

          {/* Recent Sync Jobs */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <h2 className="mb-3 text-base font-bold text-white">Recent Sync Jobs</h2>
            <div className="space-y-2 text-xs">
              {data.syncJobs.length === 0 ? (
                <p className="text-zinc-400">No sync jobs recorded yet.</p>
              ) : (
                data.syncJobs.map((job) => (
                  <div
                    key={String(job.$id)}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-black/30 px-3 py-2"
                  >
                    <span className="font-medium text-white">{String(job.jobType)}</span>
                    <span className="text-zinc-400">{String(job.itemsProcessed || 0)} items</span>
                    <span className="uppercase text-emerald-400">{String(job.status)}</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
