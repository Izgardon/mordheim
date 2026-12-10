/** The killer's count ticks up as a kill lands (William, 10 Dec 2026), and never when first shown. */
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import TickCount from "./TickCount";

describe("TickCount", () => {
  it("drops a changed figure into place, and shows the first one still", () => {
    const { container, rerender } = render(<TickCount value={2} />);
    expect(container.textContent).toBe("2");
    expect(container.querySelector(".strike-tick")).toBeNull();
    rerender(<TickCount value={3} />);
    expect(container.querySelector(".strike-tick")?.textContent).toBe("3");
  });
});
