/**
 * An item's rules in its form (William, 7 Dec 2026: "should be able to minimise rules when creating
 * or editing items (should be expandable). also the button should just say add a rule not rule of
 * its own"; and Tab takes a roll's placeholder).
 */
import { render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { setupUser } from "@/test/user-event";

import { blankRule, type RuleDraft } from "../utils/item-form-values";
import RulesField from "./RulesField";

function Harness({ start }: { start: RuleDraft[] }) {
  const [rules, setRules] = useState(start);
  return (
    <RulesField
      rules={rules}
      shared={[]}
      onChange={setRules}
      errorOf={() => undefined}
      idPrefix="item"
    />
  );
}

const held = (): RuleDraft => ({
  ...blankRule(),
  name: "Heavy",
  text: "Takes both hands.",
  d6: [{ roll: "1-2", result: "Drops it" }],
});

describe("RulesField", () => {
  it("folds the rules it opened with to their names, and opens one on a click", async () => {
    const user = setupUser();
    render(<Harness start={[held()]} />);

    const head = screen.getByRole("button", { name: /^Heavy/ });
    expect(head).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Text")).not.toBeInTheDocument();

    await user.click(head);
    expect(screen.getByLabelText("Text")).toHaveValue("Takes both hands.");
    await user.click(head);
    expect(screen.queryByLabelText("Text")).not.toBeInTheDocument();
  });

  it("adds a rule open, from Add a rule", async () => {
    const user = setupUser();
    render(<Harness start={[]} />);

    await user.click(screen.getByRole("button", { name: "Add a rule" }));
    expect(screen.getByRole("button", { name: /New rule/ })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    expect(screen.getByLabelText("Name")).toBeInTheDocument();
    // the item's own rule wears no tag (William, 9 Dec 2026: "why does a new rule say This Item")
    expect(screen.getByRole("button", { name: /New rule/ })).toHaveTextContent(/^New rule$/);
  });

  it("takes a roll's placeholder on Tab, carrying on from the row before", async () => {
    const user = setupUser();
    render(<Harness start={[held()]} />);
    await user.click(screen.getByRole("button", { name: /^Heavy/ }));
    await user.click(screen.getByRole("button", { name: "Add a row" }));

    const roll = screen.getByLabelText("Roll 2");
    expect(roll).toHaveAttribute("placeholder", "3-4");
    await user.click(roll);
    await user.keyboard("{Tab}");
    expect(roll).toHaveValue("3-4");
    expect(screen.getByLabelText("Result 2")).toHaveFocus();
  });
});
