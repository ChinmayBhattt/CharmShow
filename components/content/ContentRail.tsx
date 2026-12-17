"use client";

import React, { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { UnifiedContent } from "@/lib/types/content";
import { ContentCard } from "./ContentCard";

interface ContentRailProps {
  title: string;
  subtitle?: string;
  items: UnifiedContent[];
  ranked?: boolean;
}

export function ContentRail({ title, subtitle, items, ranked = false }: ContentRailProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  if (!items || items.length === 0) return null;

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const offset = direction === "left" ? -600 : 600;
    scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
  };

  return (
    <section className="relative py-4">
      <div className="mb-3 flex items-end justify-between px-4 sm:px-6 lg:px-8">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>}
        </div>
        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            onClick={() => scroll("left")}
            aria-label={`Scroll ${title} left`}
            className="rounded-full border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => scroll("right")}
            aria-label={`Scroll ${title} right`}
            className="rounded-full border border-white/10 bg-white/5 p-1.5 text-zinc-300 transition hover:bg-white/15 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="no-scrollbar flex gap-4 overflow-x-auto px-4 pb-2 sm:px-6 lg:px-8"
      >
        {items.map((item, idx) => (
          <ContentCard
            key={item.id}
            item={item}
            rank={ranked ? idx + 1 : undefined}
          />
        ))}
      </div>
    </section>
  );
}
