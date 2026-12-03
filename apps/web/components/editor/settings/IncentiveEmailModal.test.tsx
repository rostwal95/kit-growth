import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import IncentiveEmailModal from "@/components/editor/settings/IncentiveEmailModal";
import { defaultIncentiveSettings } from "@/lib/draftStore";

describe("Incentive email editor", () => {
  it("filters legacy HTML in the editable preview and persists safe formatting", () => {
    const onSettingsChange = vi.fn();
    const body =
      '<p style="text-align: center;" data-authoring="legacy"><strong>Welcome</strong><img alt="legacy embed"><a href="https://example.test/">Read</a></p>';
    render(
      <IncentiveEmailModal
        open
        onOpenChange={vi.fn()}
        settings={{ ...defaultIncentiveSettings, body }}
        onSettingsChange={onSettingsChange}
      />,
    );

    const editor = screen.getByRole("textbox", { name: "Email body" });
    expect(editor.querySelector("strong")).toHaveTextContent("Welcome");
    expect(editor.querySelector("[data-authoring], img")).toBeNull();
    expect(editor.querySelector("a")).toHaveAttribute(
      "href",
      "https://example.test/",
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSettingsChange).toHaveBeenCalledWith(
      expect.objectContaining({
        body: `<p align="center"><strong>Welcome</strong><a href="https://example.test/">Read</a></p><p>It's good to have you!</p>`,
      }),
    );
  });
});
