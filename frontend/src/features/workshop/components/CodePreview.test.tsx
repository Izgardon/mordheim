import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithQueryClient } from "@/test/query-test-utils";

import CodePreview from "./CodePreview";

vi.mock("../api/workshop-api", async (original) => ({
  ...(await original<typeof import("../api/workshop-api")>()),
  previewSharedCode: vi.fn(() => new Promise(() => {})),
}));

describe("CodePreview", () => {
  it("takes a pasted link as its code", () => {
    const onCode = vi.fn();
    renderWithQueryClient(<CodePreview id="code" code="" onCode={onCode} />);
    fireEvent.change(screen.getByLabelText("Code"), {
      target: { value: "https://thechronicler.co.uk/w/XCDT8WZQ" },
    });
    expect(onCode).toHaveBeenCalledWith("XCDT8WZQ");
  });
});
