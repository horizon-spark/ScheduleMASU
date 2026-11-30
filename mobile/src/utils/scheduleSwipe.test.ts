import { describe, expect, it } from "vitest";
import { getSwipeTargetPage } from "./scheduleSwipe";

describe("getSwipeTargetPage", () => {
  it("switches to the next day at the beginning of a forward swipe", () => {
    expect(
      getSwipeTargetPage({
        startPage: 2,
        position: 2,
        offset: 0.1,
        lastPage: 5,
      }),
    ).toBe(3);
  });

  it("switches to the previous day at the beginning of a backward swipe", () => {
    expect(
      getSwipeTargetPage({
        startPage: 2,
        position: 1,
        offset: 0.9,
        lastPage: 5,
      }),
    ).toBe(1);
  });

  it("keeps the current day while the finger has barely moved", () => {
    expect(
      getSwipeTargetPage({
        startPage: 2,
        position: 2,
        offset: 0.01,
        lastPage: 5,
      }),
    ).toBe(2);
  });

  it("returns to the original day when the swipe is cancelled", () => {
    expect(
      getSwipeTargetPage({
        startPage: 2,
        position: 2,
        offset: 0.02,
        lastPage: 5,
      }),
    ).toBe(2);
  });

  it("does not go before the first or after the last day", () => {
    expect(
      getSwipeTargetPage({
        startPage: 0,
        position: 0,
        offset: -0.2,
        lastPage: 5,
      }),
    ).toBe(0);
    expect(
      getSwipeTargetPage({
        startPage: 5,
        position: 5,
        offset: 0.2,
        lastPage: 5,
      }),
    ).toBe(5);
  });
});
