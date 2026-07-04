import { describe, expect, it } from "vitest";
import { resolveAppRuntime } from "@/lib/runtime";

describe("resolveAppRuntime", () => {
  it("selects demo only for the explicit demo value", () => {
    expect(resolveAppRuntime("demo")).toBe("demo");
    expect(resolveAppRuntime(" DEMO ")).toBe("demo");
  });

  it("defaults unknown and missing values to api", () => {
    expect(resolveAppRuntime()).toBe("api");
    expect(resolveAppRuntime("production")).toBe("api");
  });
});
