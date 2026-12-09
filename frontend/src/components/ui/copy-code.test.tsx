import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { setupUser } from "@/test/user-event";

import { CopyCode } from "./copy-code";

describe("CopyCode", () => {
  it("copies the code, and the link to its page where it has one", async () => {
    const user = setupUser();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(<CopyCode code="EAGL2345" label="share code" link="https://x.test/w/EAGL2345" />);
    await user.click(screen.getByRole("button", { name: "Copy share code" }));
    expect(writeText).toHaveBeenLastCalledWith("EAGL2345");
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenLastCalledWith("https://x.test/w/EAGL2345");
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
  });

  it("offers no link without a page", () => {
    render(<CopyCode code="NNSEVK" label="join code" />);
    expect(screen.queryByRole("button", { name: "Copy link" })).not.toBeInTheDocument();
  });
});
