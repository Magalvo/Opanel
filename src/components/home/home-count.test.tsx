import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { HomeCount, homeCountOptions } from "./home-count";

// One home count (WS-170 tests 1 to 4). The animation is canonical doc 0008.

const QUERY = "(prefers-reduced-motion: reduce)";

/** The person's reduced-motion setting, as `use-reduced-motion.test.tsx` stubs it. */
function reducedMotion(matches: boolean): void {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      Object.assign(new EventTarget(), {
        matches: query === QUERY && matches,
        media: query,
        onchange: null,
      }) as MediaQueryList,
  );
}

/** Every observed element is in view at once, so Count Up starts. */
function everythingInView(): void {
  vi.stubGlobal(
    "IntersectionObserver",
    class implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "0px";
      readonly scrollMargin = "0px";
      readonly thresholds: readonly number[] = [];
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe(target: Element): void {
        this.callback([{ target, isIntersecting: true } as IntersectionObserverEntry], this);
      }
      unobserve = (): void => undefined;
      disconnect = (): void => undefined;
      takeRecords = (): IntersectionObserverEntry[] => [];
    },
  );
}

function root(container: HTMLElement): HTMLElement {
  const element = container.querySelector<HTMLElement>("[data-home-count]");
  if (element === null) throw new Error("no [data-home-count]");
  return element;
}

/** The text assistive technology reads: everything not inside an aria-hidden element. */
function accessibleText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => {
    hidden.remove();
  });
  return copy.textContent;
}

function expectNoLiveRegion(element: HTMLElement): void {
  const live = '[aria-live], [role="status"], [role="alert"], [role="log"], [role="timer"]';
  expect(element.matches(live)).toBe(false);
  expect(element.querySelector(live)).toBeNull();
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("homeCountOptions (WS-170 test 1)", () => {
  it("is from 0, 0.4 seconds, count mode, easing out, on view, no replay, up, standard", () => {
    expect(homeCountOptions).toEqual({
      from: 0,
      duration: 0.4,
      mode: "count",
      easing: "easeOut",
      trigger: "view",
      replayOnHover: false,
      direction: "up",
      format: "standard",
    });
  });
});

describe("HomeCount (WS-170 test 2)", () => {
  it.each([12, 0])(
    "of %i: the accessible text is the number from the first render, the digits are hidden",
    (value) => {
      reducedMotion(false);
      const { container } = render(<HomeCount value={value} />);
      const count = root(container);

      expect(accessibleText(count)).toBe(String(value));
      const animation = count.querySelector("[data-home-count-animation]");
      expect(animation).not.toBeNull();
      expect(animation?.getAttribute("aria-hidden")).toBe("true");
      expect(animation?.textContent).toBe("0");
      expectNoLiveRegion(count);
    },
  );

  it("becomes the plain number when the count ends, read once", async () => {
    reducedMotion(false);
    everythingInView();
    const { container } = render(<HomeCount value={12} />);
    const count = root(container);

    await waitFor(
      () => {
        expect(count.querySelector("[data-home-count-animation]")).toBeNull();
      },
      { timeout: 3000 },
    );
    expect(count.textContent).toBe("12");
    expect(accessibleText(count)).toBe("12");
    expect(count.querySelector(".sr-only")).toBeNull();
    expectNoLiveRegion(count);
  });
});

describe("HomeCount with reduced motion (WS-170 test 3)", () => {
  it("shows the number and mounts no animation", () => {
    reducedMotion(true);
    const { container } = render(<HomeCount value={12} />);
    const count = root(container);

    expect(count.textContent).toBe("12");
    expect(count.querySelector("[data-home-count-animation]")).toBeNull();
    expect(count.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(count.querySelector(".tabular-nums")).toBeNull();
  });
});

describe("HomeCount when its number changes (WS-170 test 4)", () => {
  it("shows the new number at once and does not count again", () => {
    reducedMotion(false);
    const { container, rerender } = render(<HomeCount value={12} />);
    rerender(<HomeCount value={13} />);
    const count = root(container);

    expect(accessibleText(count)).toBe("13");
    expect(count.textContent).toBe("13");
    expect(count.querySelector("[data-home-count-animation]")).toBeNull();
  });

  it("stays the plain number when it changes back", () => {
    reducedMotion(false);
    const { container, rerender } = render(<HomeCount value={12} />);
    rerender(<HomeCount value={13} />);
    rerender(<HomeCount value={12} />);
    const count = root(container);

    expect(count.textContent).toBe("12");
    expect(count.querySelector("[data-home-count-animation]")).toBeNull();
  });
});
