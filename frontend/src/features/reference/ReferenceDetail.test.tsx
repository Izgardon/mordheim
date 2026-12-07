/**
 * An open reference row: two columns on the web, one on a phone. William, 23 Nov 2026: on his
 * phone some warband templates on Reference → Warbands opened wider than the screen, cut off at
 * its edge, because the phone's column was sized to its content (one long line of rule pills)
 * rather than to the row.
 */
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Flavour, ReferenceDetail, RuleBlock } from "./ReferenceDetail";

function renderDetail(isMobile: boolean) {
  const { container } = render(
    <ReferenceDetail title="Dwarf Slayer Cult" isMobile={isMobile} aside={<p>Slayer list</p>}>
      <p>Deathwish</p>
    </ReferenceDetail>
  );
  return {
    root: container.firstElementChild as HTMLElement,
    main: screen.getByText("Deathwish").parentElement as HTMLElement,
    aside: screen.getByText("Slayer list").parentElement as HTMLElement,
  };
}

describe("ReferenceDetail", () => {
  it("makes both parts exactly the row's width on a phone, whatever they hold", () => {
    const { root, main, aside } = renderDetail(true);

    expect(root).toHaveClass("flex-col", "break-words");
    // a wrapping or start-aligned column flexbox sizes its parts to their content
    expect(root).not.toHaveClass("flex-wrap");
    expect(root).not.toHaveClass("items-start");
    expect(main).toHaveClass("w-full", "min-w-0");
    expect(aside).toHaveClass("w-full", "min-w-0");
  });

  it("keeps the web's two columns beside each other", () => {
    const { root, main, aside } = renderDetail(false);

    expect(root).toHaveClass("flex-wrap", "items-start", "break-words");
    expect(screen.getByRole("heading", { name: "Dwarf Slayer Cult" })).toBeInTheDocument();
    expect(main).toHaveClass("flex-[999_1_520px]");
    expect(main).not.toHaveClass("w-full");
    expect(aside).toHaveClass("flex-[1_1_300px]");
  });

  // William, 7 Dec 2026: "reduce the loss of width between each dropdown". A nested list reaches
  // out to the web's band, and to its right edge only with nothing beside it; a phone's is the row's.
  it("tells a nested list how far to reach on the web", () => {
    const { root } = renderDetail(false);
    expect(root).toHaveClass("[--nest-l:22px]", "[--nest-r:0px]");

    const { container } = render(
      <ReferenceDetail title="Combat" isMobile={false}>
        <p>Step Aside</p>
      </ReferenceDetail>
    );
    expect(container.firstElementChild).toHaveClass("[--nest-l:22px]", "[--nest-r:24px]");
  });

  it("leaves a phone's reach to the row around it", () => {
    const { root } = renderDetail(true);
    expect(root.className).not.toMatch(/--nest-/);
  });
});

/**
 * William, 6 Dec 2026: "hard to discern title with subtitle and then main description quickly".
 * An entry's name, the line about it and its rules read as three levels by colour too.
 */
describe("an entry's three levels of text", () => {
  it("sets the open row's name ivory and its kind in brass italic", () => {
    render(
      <ReferenceDetail title="Halberd" kind="Melee" isMobile={false}>
        <p>Two-handed</p>
      </ReferenceDetail>
    );

    expect(screen.getByRole("heading", { name: "Halberd" })).toHaveClass("text-title");
    expect(screen.getByText("Melee")).toHaveClass("italic", "text-subtitle");
  });

  it("sets a rule's name ivory over its text in parchment grey", () => {
    render(<RuleBlock name="Two-handed">A model armed with this weapon</RuleBlock>);

    expect(screen.getByRole("heading", { name: "Two-handed" })).toHaveClass("text-title");
    expect(screen.getByText("A model armed with this weapon")).toHaveClass("text-prose");
  });

  // Forge set the fluff line in Cinzel's italic, a paragraph of carved capitals
  it("sets the fluff line in the book serif's italic, not the carved capitals", () => {
    render(<Flavour>The halberd&apos;s heavy blade</Flavour>);

    const line = screen.getByText("The halberd's heavy blade");
    expect(line).toHaveClass("italic", "font-sans");
    expect(line).not.toHaveClass("font-display");
  });
});
