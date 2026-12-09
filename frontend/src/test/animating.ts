import { vi } from "vitest";

/**
 * Makes every element read as animating (jsdom runs no stylesheet, so nothing does otherwise),
 * for a test of what waits on an animation's end. Answers the spy, to restore.
 */
export function pretendAnimating(name = "plate-test", duration = "0.3s") {
  const real = window.getComputedStyle.bind(window);
  return vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
    const style = real(el, pseudo);
    return Object.assign(Object.create(style), {
      animationName: name,
      animationDuration: duration,
      animationDelay: "0s",
    });
  });
}
