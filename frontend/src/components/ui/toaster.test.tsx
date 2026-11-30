import { act, render } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it, vi } from "vitest";

import { AppToaster } from "./toaster";

describe("AppToaster", () => {
  // the installed iPhone app draws the page under the status bar, which hid a toast's top
  it("keeps a phone's toasts below the status bar and the notch", async () => {
    const { container } = render(<AppToaster />);
    act(() => {
      toast("Kill logged.");
    });
    const toaster = await vi.waitFor(() => {
      const found = container.ownerDocument.querySelector<HTMLElement>("[data-sonner-toaster]");
      if (!found) throw new Error("no toaster yet");
      return found;
    });
    expect(toaster.style.getPropertyValue("--mobile-offset-top")).toContain("safe-area-inset-top");
  });
});
