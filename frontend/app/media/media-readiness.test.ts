import { describe, expect, it } from "vitest";

import { sourceReadyForResearch } from "./media-readiness";

describe("sourceReadyForResearch", () => {
  it("requires a ready source with both active revision layers", () => {
    expect(sourceReadyForResearch({ status: "ready", active_revision_id: 11, active_index_revision_id: 12 })).toBe(true);
  });

  it("keeps processing and legacy incomplete records out of research", () => {
    expect(sourceReadyForResearch({ status: "processing", active_revision_id: 11, active_index_revision_id: 12 })).toBe(false);
    expect(sourceReadyForResearch({ status: "ready", active_revision_id: null, active_index_revision_id: 12 })).toBe(false);
    expect(sourceReadyForResearch({ status: "ready", active_revision_id: 11, active_index_revision_id: undefined })).toBe(false);
  });
});
