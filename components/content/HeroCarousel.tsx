"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Info, Star, ChevronLeft, ChevronRight } from "lucide-react";
import type { UnifiedContent } from "@/lib/types/content";

export function HeroCarousel({ items }: { items: UnifiedContent[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [items.length]);

  if (!items || items.length === 0) {
    return null;
  }

  const current = items[index];

  return (
    <section className="relative h-[68vh] min-h-[460px] max-h-[720px] w-full overflow-hidden bg-zinc-950">
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0.3, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0.2 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0"
        >
          {current.backdropUrl || current.posterUrl ? (
            <img
              src={current.backdropUrl || current.posterUrl}
              alt={current.title}
              className="h-full w-full object-cover object-center"
            />
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-red-950/40 via-zinc-900 to-black" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0f] via-[#0a0a0f]/75 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-transparent to-black/40" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="rounded bg-red-600 px-2 py-0.5 uppercase tracking-wider text-white">
              Featured {current.contentType}
            </span>
            {current.isPlayable && (
              <span className="rounded bg-emerald-600/90 px-2 py-0.5 uppercase tracking-wider text-white">
                Instant Free Stream
              </span>
            )}
            {current.rating > 0 && (
              <span className="flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-amber-300 backdrop-blur-md">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {current.rating.toFixed(1)}
              </span>
            )}
            {current.releaseYear && (
              <span className="text-zinc-300">{current.releaseYear}</span>
            )}
          </div>

          <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
            {current.title}
          </h1>

          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
            {current.description}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={`/watch/${encodeURIComponent(current.id)}`}
              className="flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-black transition hover:bg-zinc-200"
            >
              {current.isPlayable ? (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Watch Now</span>
                </>
              ) : (
                <>
                  <Info className="h-4 w-4" />
                  <span>View Details &amp; Providers</span>
                </>
              )}
            </Link>
            <Link
              href={`/watch/${encodeURIComponent(current.id)}`}
              className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20"
            >
              <Info className="h-4 w-4" />
              <span>More Info</span>
            </Link>
          </div>
        </div>

        {items.length > 1 && (
          <div className="mt-8 flex items-center justify-between">
            <div className="flex gap-2">
              {items.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => setIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === index ? "w-8 bg-red-600" : "w-3 bg-white/30 hover:bg-white/60"
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setIndex((prev) => (prev - 1 + items.length) % items.length)}
                className="rounded-full border border-white/15 bg-black/50 p-2 text-white backdrop-blur-md hover:bg-white/20"
                aria-label="Previous slide"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setIndex((prev) => (prev + 1) % items.length)}
                className="rounded-full border border-white/15 bg-black/50 p-2 text-white backdrop-blur-md hover:bg-white/20"
                aria-label="Next slide"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
