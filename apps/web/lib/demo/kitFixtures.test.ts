import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import kitFixtures from "@/lib/demo/kitFixtures.json";
import { createFakeExternalServices } from "@/lib/services/fakes";

describe("Kit V4 fixtures", () => {
  it("keeps the API and web copies identical and redacted", () => {
    const apiFixture = JSON.parse(
      readFileSync(
        resolve(process.cwd(), "../api/config/kit_api/fixtures.json"),
        "utf8",
      ),
    );
    const serialized = JSON.stringify(kitFixtures);

    expect(kitFixtures).toEqual(apiFixture);
    expect(serialized).not.toMatch(/(?:sk_|pk_|kit_api_key|bearer\s)[a-z0-9_-]+/i);
    expect(serialized.match(/[a-z0-9._%+-]+@([a-z0-9.-]+)/gi)).toBeTruthy();
    expect(serialized.replaceAll("@example.test", "")).not.toMatch(/@[a-z0-9.-]+/i);
  });

  it("pages forward and backward through the fixture provider", async () => {
    const provider = createFakeExternalServices().kit;
    const first = await provider.listForms({ perPage: 2 });
    const second = await provider.listForms({
      perPage: 2,
      after: first.pagination.end_cursor,
    });
    const previous = await provider.listForms({
      perPage: 2,
      before: second.pagination.start_cursor,
    });

    expect(first.data.map((form) => form.id)).toEqual([51004, 51003]);
    expect(second.data.map((form) => form.id)).toEqual([51002, 51001]);
    expect(previous.data).toEqual(first.data);
    expect(second.meta).toMatchObject({ simulated: true, external_requests: false });
  });
});
