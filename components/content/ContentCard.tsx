"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Play, Star, Film, Info } from "lucide-react";
import type { UnifiedContent } from "@/lib/types/content";

interface ContentCardProps {
  item: UnifiedContent;
  rank?: number;
}

export function ContentCard({ item, rank }: ContentCardProps) {
  return (
    <motion.div
      whileHover={{ y: -6, scale: 1.03 }}
      transition={{ duration: 0.2 }}
      className="group relative flex-shrink-0 w-40 sm:w-48"
    >
      <Link href={`/watch/${encodeURIComponent(item.id)}`} className="block">
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/10 bg-zinc-900 shadow-lg">
          {item.posterUrl ? (
            <img
              src={item.posterUrl}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:brightness-75"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-900 p-3 text-center text-zinc-500">
              <Film className="mb-2 h-8 w-8" />
              <span className="line-clamp-2 text-xs">{item.title}</span>
            </div>
          )}

          {typeof rank === "number" && (
            <div className="absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-lg bg-black/80 text-lg font-black text-white ring-1 ring-white/20 backdrop-blur-md">
              {rank}
            </div>
          )}

          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 backdrop-blur-md">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            <span>{item.rating > 0 ? item.rating.toFixed(1) : "NR"}</span>
          </div>

          <div className="absolute left-2 top-2">
            {item.isPlayable ? (
              <span className="rounded bg-emerald-600/90 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
                Stream
              </span>
            ) : (
              <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
                Info
              </span>
            )}
          </div>

          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white shadow-xl shadow-red-600/40">
              {item.isPlayable ? (
                <Play className="h-5 w-5 fill-current pl-0.5" />
              ) : (
                <Info className="h-5 w-5" />
              )}
            </div>
          </div>
        </div>

        <div className="mt-2 px-0.5">
          <h3 className="truncate text-sm font-semibold text-zinc-100 group-hover:text-white">
            {item.title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400">
            <span className="uppercase">{item.contentType}</span>
            {item.releaseYear && <span>• {item.releaseYear}</span>}
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
