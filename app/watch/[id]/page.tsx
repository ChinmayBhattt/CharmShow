import React from "react";
import { notFound } from "next/navigation";
import { getContentDetails } from "@/lib/services/content";
import { ContentDetailsClient } from "@/components/content/ContentDetailsClient";

export const dynamic = "force-dynamic";

export default async function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const details = await getContentDetails(decodeURIComponent(id));
  if (!details) {
    notFound();
  }

  return <ContentDetailsClient details={details} />;
}
