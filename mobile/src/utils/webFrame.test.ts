import { describe, expect, it } from "vitest";
import { getWebFrameLayout } from "./webFrame";

describe("getWebFrameLayout", () => {
  it("uses fullscreen on a phone viewport", () => {
    const layout = getWebFrameLayout(390, 844);

    expect(layout.framed).toBe(false);
    expect(layout.screen).toEqual({
      left: 0,
      top: 0,
      width: 390,
      height: 844,
    });
  });

  it("uses fullscreen on a landscape phone viewport", () => {
    const layout = getWebFrameLayout(844, 390);

    expect(layout.framed).toBe(false);
  });

  it("fits a phone frame into a laptop viewport", () => {
    const layout = getWebFrameLayout(1366, 768);

    expect(layout.framed).toBe(true);
    expect(layout.frame.height).toBeLessThanOrEqual(768 - 48);
    expect(layout.frame.width).toBeLessThanOrEqual(1366 - 48);
    expect(layout.screen.left).toBeGreaterThanOrEqual(0);
    expect(layout.screen.top).toBeGreaterThanOrEqual(0);
    expect(layout.screen.height / layout.screen.width).toBeGreaterThan(1.5);
  });

  it("caps the frame size on a large desktop", () => {
    const layout = getWebFrameLayout(1920, 1080);

    expect(layout.framed).toBe(true);
    expect(layout.screen.width).toBe(430);
    expect(layout.screen.height).toBe(860);
    expect(layout.screen.top).toBe((1080 - 860) / 2);
  });

  it("keeps a readable minimum width on short laptop screens", () => {
    const layout = getWebFrameLayout(1024, 600);

    expect(layout.framed).toBe(true);
    expect(layout.screen.width).toBe(320);
    expect(layout.frame.height).toBeLessThanOrEqual(600 - 48);
  });
});
