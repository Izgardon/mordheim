import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AboutPage from "./AboutPage";
import { FEATURES } from "./about-copy";
import { render as renderHtml } from "./render";

describe("the What it does page", () => {
  it("names the app in its one top heading, each feature under its own, and sends sign-ins home", () => {
    render(<AboutPage />);

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Mordheim Chronicler",
    ]);
    for (const feature of FEATURES) {
      expect(screen.getByRole("heading", { level: 2, name: feature.title })).toBeInTheDocument();
    }
    for (const link of screen.getAllByRole("link", { name: "Sign in or create an account" })) {
      expect(link).toHaveAttribute("href", "/");
    }
    expect(screen.getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });

  it("gives every screenshot words and its size, so the page doesn't jump as they load", () => {
    render(<AboutPage />);

    for (const image of screen.getAllByRole("img")) {
      expect(image.getAttribute("alt")).toBeTruthy();
      expect(image).toHaveAttribute("width");
      expect(image).toHaveAttribute("height");
    }
  });

  it("renders to plain HTML a crawler reads without running the app", () => {
    const html = renderHtml();

    expect(html).toContain("<h1");
    expect(html).toContain("Use as much or as little of it as you like");
    expect(html).not.toContain("<script");
  });
});
