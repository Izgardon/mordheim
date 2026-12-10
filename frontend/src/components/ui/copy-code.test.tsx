import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import { CopyCode } from "./copy-code";

describe("CopyCode", () => {
  // William, 10 Dec 2026: "Does it need both copy buttons?"
  it("copies only the link where the code has a page", async () => {
    const user = setupUser();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(<CopyCode code="EAGL2345" label="share code" link="https://x.test/w/EAGL2345" />);
    expect(screen.getByText("EAGL2345")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenLastCalledWith("https://x.test/w/EAGL2345");
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });

  it("copies the code without a page", async () => {
    const user = setupUser();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(<CopyCode code="NNSEVK" label="join code" />);
    await user.click(screen.getByRole("button", { name: "Copy join code" }));
    expect(writeText).toHaveBeenLastCalledWith("NNSEVK");
    expect(screen.queryByRole("button", { name: "Copy link" })).not.toBeInTheDocument();
  });
});
