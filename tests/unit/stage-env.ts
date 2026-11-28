/**
 * jsdom does not lay anything out, so the Stageshow kit needs three shims to
 * mount there: an intersection observer that reports "on screen", a resize
 * observer that reports a box, and a media query list. Hit-testing and layout
 * measurements are stubbed with plausible values — enough to render and assert
 * on the markup, not enough to judge the animation.
 */
import { vi } from "vitest";

class ResizeObserverStub {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(target: Element) {
    this.callback(
      [{ target, contentRect: target.getBoundingClientRect() } as unknown as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
  unobserve() {}
  disconnect() {}
}

class IntersectionObserverStub {
  constructor(private readonly callback: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.callback(
      [{ isIntersecting: true, target, intersectionRatio: 1 } as unknown as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

export function installStageEnvironment() {
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  const originalElementsFromPoint = document.elementsFromPoint;

  HTMLElement.prototype.getBoundingClientRect = () =>
    ({ width: 760, height: 470, top: 0, left: 0, right: 760, bottom: 470, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
  document.elementsFromPoint = () => [];

  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  vi.stubGlobal("IntersectionObserver", IntersectionObserverStub);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));

  return () => {
    vi.unstubAllGlobals();
    HTMLElement.prototype.getBoundingClientRect = originalRect;
    document.elementsFromPoint = originalElementsFromPoint;
  };
}
