import "@testing-library/jest-dom/vitest";

if (!globalThis.PointerEvent) {
  class MockPointerEvent extends MouseEvent {
    pointerType: string;

    constructor(type: string, properties: PointerEventInit = {}) {
      super(type, properties);
      this.pointerType = properties.pointerType ?? "mouse";
    }
  }

  Object.defineProperty(globalThis, "PointerEvent", {
    configurable: true,
    value: MockPointerEvent,
  });
}

if (!globalThis.ResizeObserver) {
  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    value: class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  });
}

Object.defineProperties(HTMLElement.prototype, {
  hasPointerCapture: {
    configurable: true,
    value: () => false,
  },
  setPointerCapture: {
    configurable: true,
    value: () => undefined,
  },
  releasePointerCapture: {
    configurable: true,
    value: () => undefined,
  },
  scrollIntoView: {
    configurable: true,
    value: () => undefined,
  },
});
