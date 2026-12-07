import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { nextRoll, tabFill } from "./tab-fill";

function Field({ placeholder }: { placeholder: string }) {
  const [value, setValue] = useState("");
  return (
    <input
      aria-label="Roll"
      placeholder={placeholder}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onKeyDown={tabFill(placeholder, setValue)}
    />
  );
}

describe("tabFill", () => {
  it("takes the placeholder on Tab when empty, and leaves a typed value", () => {
    render(<Field placeholder="1-2" />);
    const field = screen.getByLabelText("Roll");
    fireEvent.keyDown(field, { key: "Tab" });
    expect(field).toHaveValue("1-2");

    fireEvent.change(field, { target: { value: "5" } });
    fireEvent.keyDown(field, { key: "Tab" });
    expect(field).toHaveValue("5");
  });

  it("leaves it empty on Shift+Tab", () => {
    render(<Field placeholder="1-2" />);
    const field = screen.getByLabelText("Roll");
    fireEvent.keyDown(field, { key: "Tab", shiftKey: true });
    expect(field).toHaveValue("");
  });
});

describe("nextRoll", () => {
  it("carries on from the row before", () => {
    expect(nextRoll(undefined, "1-2")).toBe("1-2");
    expect(nextRoll("1-2", "1-2")).toBe("3-4");
    expect(nextRoll("3", "1")).toBe("4");
    expect(nextRoll("2-6", "1")).toBe("7-11");
    expect(nextRoll("Special", "1")).toBe("1");
  });
});
