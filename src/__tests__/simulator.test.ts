import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { scenarios } from "../data/scenarios";
import { simulate } from "../engine/simulator";
import type { SimulationConfig } from "../types";

const baseConfig: SimulationConfig = {
  scenarioId: "healthy",
  durationHours: 24,
  users: 100,
  requestsPerSecond: 25,
  capacity: 40,
  seed: 42,
};

describe("soak simulation", () => {
  it("is deterministic for the same configuration", () => {
    assert.deepEqual(simulate(baseConfig), simulate(baseConfig));
  });

  it("keeps the healthy baseline within thresholds", () => {
    const result = simulate(baseConfig);

    assert.equal(result.passed, true);
    assert.equal(result.findings.length, 0);
    assert.equal(result.points.length, 121);
  });

  it("detects cumulative memory degradation", () => {
    const result = simulate({ ...baseConfig, scenarioId: "memory-leak" });

    assert.equal(result.passed, false);
    assert.equal(result.findings.some((finding) => finding.metric === "Memory"), true);
    assert.notEqual(result.firstFailureHour, null);
  });

  it("detects time-triggered token expiration", () => {
    const result = simulate({ ...baseConfig, scenarioId: "token-expiry" });

    assert.equal(result.findings.some((finding) => finding.metric === "Error rate"), true);
  });

  it("produces finite, non-negative metrics for every scenario", () => {
    for (const scenario of scenarios) {
      const result = simulate({ ...baseConfig, scenarioId: scenario.id });
      for (const point of result.points) {
        assert.equal(Number.isFinite(point.latencyP95), true);
        assert.equal(Number.isFinite(point.errorRate), true);
        assert.ok(point.latencyP95 >= 0);
        assert.ok(point.errorRate >= 0);
      }
    }
  });
});
