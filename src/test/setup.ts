import "@testing-library/jest-dom";

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;

const memoryStorage: Record<string, string> = {};
const storageMock: Storage = {
  get length() {
    return Object.keys(memoryStorage).length;
  },
  clear() {
    Object.keys(memoryStorage).forEach((k) => delete memoryStorage[k]);
  },
  getItem(key: string) {
    return Object.prototype.hasOwnProperty.call(memoryStorage, key)
      ? memoryStorage[key]
      : null;
  },
  key(index: number) {
    return Object.keys(memoryStorage)[index] ?? null;
  },
  removeItem(key: string) {
    delete memoryStorage[key];
  },
  setItem(key: string, value: string) {
    memoryStorage[key] = String(value);
  },
};

Object.defineProperty(globalThis, "localStorage", {
  value: storageMock,
  configurable: true,
});
Object.defineProperty(window, "localStorage", {
  value: storageMock,
  configurable: true,
});

if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      media: "",
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

if (typeof window.URL.createObjectURL !== "function") {
  window.URL.createObjectURL = () => "blob:geopulse-mock";
}
if (typeof window.URL.revokeObjectURL !== "function") {
  window.URL.revokeObjectURL = () => {};
}
if (typeof HTMLCanvasElement !== "undefined") {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
}
