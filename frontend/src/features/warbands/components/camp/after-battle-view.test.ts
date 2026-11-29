import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { readAfterBattleView, useAfterBattleView } from "./after-battle-view";

describe("useAfterBattleView", () => {
  afterEach(() => window.localStorage.clear());

  it("opens at first and remembers closing or dismissing per battle", () => {
    const { result } = renderHook(() => useAfterBattleView(7));
    expect(result.current.view).toBe("open");

    act(() => result.current.change("closed"));
    expect(result.current.view).toBe("closed");
    expect(readAfterBattleView(7)).toBe("closed");
    expect(readAfterBattleView(8)).toBe("open"); // another battle's is its own

    act(() => result.current.change("dismissed"));
    expect(renderHook(() => useAfterBattleView(7)).result.current.view).toBe("dismissed");
  });
});
