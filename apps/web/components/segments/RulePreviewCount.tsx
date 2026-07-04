"use client";

import { Loader2, Users } from "lucide-react";

type RulePreviewCountProps = {
  count: number | null;
  loading?: boolean;
};

export default function RulePreviewCount({ count, loading }: RulePreviewCountProps) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-surface-muted px-3 py-2 text-sm">
      <Users className="h-4 w-4 text-text-muted" />
      <span className="text-text-muted">Matching subscribers:</span>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-text-muted" />
      ) : (
        <span className="font-semibold text-text">{count?.toLocaleString() ?? "—"}</span>
      )}
    </div>
  );
}
