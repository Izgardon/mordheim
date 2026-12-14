import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import PrivacyPage, { PRIVACY_CONTACT } from "./PrivacyPage";
import { render as renderHtml } from "./render";

describe("the privacy page", () => {
  it("has one top heading and a section for each thing a player needs to know", () => {
    render(<PrivacyPage />);

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Privacy",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "What it keeps",
      "What it's used for",
      "Who else handles it",
      "On your device",
      "Deleting your account",
      "Your rights",
    ]);
  });

  it("gives a way to write in, and links home and the What it does page as plain links", () => {
    render(<PrivacyPage />);

    for (const link of screen.getAllByRole("link", { name: PRIVACY_CONTACT })) {
      expect(link).toHaveAttribute("href", `mailto:${PRIVACY_CONTACT}`);
    }
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "What it does" })).toHaveAttribute("href", "/about");
  });

  it("renders to plain HTML a crawler reads without running the app", () => {
    const html = renderHtml();

    expect(html).toContain("<h1");
    expect(html).toContain("Who else handles it");
    expect(html).not.toContain("<script");
  });
});
