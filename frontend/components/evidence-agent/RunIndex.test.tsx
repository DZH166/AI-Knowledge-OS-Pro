import { describe, expect, it } from "vitest";

import { nextStepLabel } from "./RunIndex";

describe("run next-step guidance", () => {
  it("gives human-readable actions for attention states", () => {
    expect(nextStepLabel("awaiting_approval", false)).toContain("查看提案内容");
    expect(nextStepLabel("awaiting_input", false)).toContain("补充研究范围");
  });

  it("points completed research to its evidence-backed artifact", () => {
    expect(nextStepLabel("completed", true)).toContain("逐条核对引用");
    expect(nextStepLabel("insufficient_evidence", false)).toContain("查看缺口报告");
  });
});
