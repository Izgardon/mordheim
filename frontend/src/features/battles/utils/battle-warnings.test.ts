import { beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";

import { toastBattleWarnings } from "./battle-warnings";

vi.mock("sonner", () => ({ toast: { warning: vi.fn() } }));

describe("toastBattleWarnings", () => {
  beforeEach(() => vi.mocked(toast.warning).mockClear());

  it("shows a warning once, however many saves answer it again (William, 28 Nov 2026)", () => {
    const finds = { code: "unusual_finds", message: "150 gc of finds in one battle." };

    toastBattleWarnings([finds]);
    toastBattleWarnings([finds]);
    toastBattleWarnings([finds]);

    expect(toast.warning).toHaveBeenCalledTimes(1);
  });

  it("shows it again when its words change", () => {
    toastBattleWarnings([
      { code: "unusual_xp", message: "Ulric earned 11 XP in one battle.", unit_key: "hero:1" },
    ]);
    toastBattleWarnings([
      { code: "unusual_xp", message: "Ulric earned 14 XP in one battle.", unit_key: "hero:1" },
    ]);

    expect(toast.warning).toHaveBeenCalledTimes(2);
  });
});
