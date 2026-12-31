import type { SourceItem } from "@/types/api";

export function sourceReadyForResearch(source: Pick<SourceItem, "status" | "active_revision_id" | "active_index_revision_id">): boolean {
  return source.status === "ready" && source.active_revision_id != null && source.active_index_revision_id != null;
}
