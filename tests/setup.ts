import '@angular/compiler';
import { getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';

const minimalDocument = {
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelectorAll: () => [],
  querySelector: () => null,
  createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {}, click: () => {} }),
  head: { appendChild: () => {} },
  body: { appendChild: () => {}, removeChild: () => {} },
  documentElement: {},
};

if (typeof globalThis.document === 'undefined') {
  (globalThis as unknown as { document: unknown }).document = minimalDocument;
}
if (typeof globalThis.window === 'undefined') {
  (globalThis as unknown as { window: unknown }).window = {
    innerHeight: 800,
    devicePixelRatio: 2,
    document: minimalDocument,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

const testBed = getTestBed();
if (!testBed.platform) {
  testBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
    teardown: { destroyAfterEach: true },
  });
}
