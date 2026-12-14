import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});

const g = globalThis as unknown as Record<string, unknown>;
function def(key: string, value: unknown) {
  Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
}
def('window', dom.window);
def('document', dom.window.document);
def('navigator', dom.window.navigator);
def('localStorage', dom.window.localStorage);
def('HTMLElement', dom.window.HTMLElement);
def('Element', dom.window.Element);
def('Node', dom.window.Node);
def('MutationObserver', dom.window.MutationObserver);
def('getComputedStyle', dom.window.getComputedStyle.bind(dom.window));
def('requestAnimationFrame', dom.window.requestAnimationFrame.bind(dom.window));
def('cancelAnimationFrame', dom.window.cancelAnimationFrame.bind(dom.window));
g.IS_REACT_ACT_ENVIRONMENT = true;
