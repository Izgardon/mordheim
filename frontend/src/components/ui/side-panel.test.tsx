import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { SidePanel } from "./side-panel";

function Harness() {
  const [open, setOpen] = useState(true);
  return (
    <SidePanel
      open={open}
      onOpenChange={setOpen}
      kicker="Store"
      title="Buy wargear"
      actions="85 gc"
    >
      <p>Sword, 10 gc</p>
    </SidePanel>
  );
}

describe("SidePanel on the web", () => {
  it("is a drawer named by its title, with the kicker, actions and body", () => {
    render(<Harness />);

    const drawer = screen.getByRole("dialog", { name: "Buy wargear" });
    expect(drawer).toHaveAttribute("data-surface", "drawer");
    expect(drawer).toHaveTextContent("Store");
    expect(drawer).toHaveTextContent("85 gc");
    expect(drawer).toHaveTextContent("Sword, 10 gc");
  });

  it("closes from its close button", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "Close panel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens from its trigger", () => {
    function Triggered() {
      const [open, setOpen] = useState(false);
      return (
        <SidePanel
          open={open}
          onOpenChange={setOpen}
          title="New skill"
          trigger={<button type="button">Add new</button>}
        >
          <p>Name</p>
        </SidePanel>
      );
    }
    render(<Triggered />);

    fireEvent.click(screen.getByRole("button", { name: "Add new" }));

    expect(screen.getByRole("dialog", { name: "New skill" })).toBeInTheDocument();
  });
});

describe("SidePanel's dock and footer", () => {
  it("sit below the body, outside its scroll, the footer at the frame's foot", () => {
    render(
      <SidePanel
        open
        onOpenChange={() => undefined}
        title="Stash"
        dock={<p>Sword · Parry</p>}
        footer={<button type="button">Buy all</button>}
      >
        <p>Sword, 10 gc</p>
      </SidePanel>
    );

    const body = screen.getByText("Sword, 10 gc").parentElement;
    const dock = screen.getByText("Sword · Parry");
    const footer = screen.getByRole("button", { name: "Buy all" }).closest("footer");
    expect(body).not.toContainElement(dock);
    expect(body?.compareDocumentPosition(dock)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(dock.compareDocumentPosition(footer as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    // nothing after the footer in its view: no band under it
    expect(footer?.nextElementSibling).toBeNull();
  });
});
