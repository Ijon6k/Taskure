"use client";

import { useEffect } from "react";
import { Warning, ArrowCounterClockwise, ArrowLeft } from "@phosphor-icons/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Dashboard route error:", error);
  }, [error]);

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-surface-l0 text-theme-primary font-sans select-none min-h-[60vh]">
      <Card className="max-w-md w-full p-6 bg-surface-l2 border-theme-subtle space-y-4 shadow-xl">
        <div className="w-12 h-12 rounded-full bg-semantic-danger-subtle flex items-center justify-center mx-auto text-semantic-danger">
          <Warning className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold text-theme-primary tracking-tight">
            Failed to load page content
          </h2>
          <p className="text-[13px] text-theme-secondary leading-relaxed">
            {error?.message || "An unexpected error occurred while rendering this page."}
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <Button type="button" variant="primary" size="md" onClick={reset}>
            <ArrowCounterClockwise className="w-3.5 h-3.5" />
            <span>Reload View</span>
          </Button>

          <Button variant="outline" size="md" asChild>
            <Link href="/projects">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Projects</span>
            </Link>
          </Button>
        </div>
      </Card>
    </div>
  );
}
