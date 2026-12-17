"use client";

import React, { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    setMessage(data.message || "Check your inbox for recovery instructions.");
    setLoading(false);
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-950/90 p-8">
        <h1 className="text-xl font-bold text-white">Reset your password</h1>
        <p className="mt-1 text-xs text-zinc-400">
          Enter your email address and we will send a recovery link.
        </p>

        {message && (
          <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm text-white outline-none focus:border-red-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-500"
          >
            {loading ? "Sending..." : "Send Recovery Link"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-400">
          <Link href="/login" className="hover:text-white">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
