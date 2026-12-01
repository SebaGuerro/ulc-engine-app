"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refreshes the page every few seconds while a job is queued or running. */
export function AutoRefresh({ every = 8000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => router.refresh(), every); return () => clearInterval(t); }, [router, every]);
  return null;
}
