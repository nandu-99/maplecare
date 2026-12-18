import { describe, expect, it } from "vitest";
import { briefingStatus } from "./status";

describe("briefing readiness", () => {
  it("distinguishes an uncovered visit from one awaiting an acknowledgment", () => {
    const state = { assigned: false, published: true, acknowledged: false, blockingQuestion: false };
    expect(briefingStatus(state)).toBe("needs_coverage");
    expect(briefingStatus({ ...state, assigned: true })).toBe("acknowledgment_pending");
  });

  it("requires a published briefing and lets an open question block readiness", () => {
    const state = { assigned: true, published: false, acknowledged: false, blockingQuestion: false };
    expect(briefingStatus(state)).toBe("briefing_required");
    expect(briefingStatus({ ...state, published: true, acknowledged: true })).toBe("ready");
    expect(briefingStatus({ ...state, published: true, acknowledged: true, blockingQuestion: true }))
      .toBe("question_open");
  });
});
