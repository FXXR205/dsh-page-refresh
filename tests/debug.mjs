import { readFileSync } from 'node:fs'

class Element {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.children = []
    this.scrollTop = 0; this.scrollHeight = 100; this.clientHeight = 100; this.textContent = ''
  }
  getAttribute(n) { return Object.prototype.hasOwnProperty.call(this.attrs, n) ? this.attrs[n] : null }
  setAttribute(n, v) { this.attrs[n] = v }
  closest() { return null }
  querySelector(sel) { return this.__scroller && sel === '[data-conversation-scroll]' ? this.__scroller : null }
  appendChild(c) { this.children.push(c); return c }
  checkVisibility() { return true }
}
globalThis.Element = Element

const head = new Element('head')
const scroller = new Element('div')
const conv = new Element('div', { 'data-conversation-content': '', 'data-conversation-session': 'sess-1' })
conv.__scroller = scroller
const store = new Map()

globalThis.window = globalThis
globalThis.location = { reloadCount: 0, reload() { this.reloadCount += 1 } }
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0)
const sessionStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { console.log('DBG setItem', k, v); store.set(k, String(v)) },
  removeItem: (k) => store.delete(k),
}
globalThis.document = {
  head, activeElement: null,
  querySelector() { return null },
  querySelectorAll(sel) { return sel === '[data-conversation-content]' ? [conv] : [] },
  createElement: (t) => new Element(t),
  addEventListener() {},
}
const React = { createElement: (t, p, ...c) => ({ t, p, c }), Fragment: 'f', useState: (i) => [typeof i === 'function' ? i() : i, () => {}], useEffect: () => {}, useSyncExternalStore: () => undefined }
const fakeRequire = (n) => { if (n === 'react') return React; throw new Error(n) }

let loaded = null
globalThis.window.__ModuleLoader__ = { load({ id, factory }) { loaded = factory(fakeRequire) } }
const calls = { shortcuts: [] }
const ctx = {
  locale: { register: () => () => {}, bind: () => (k) => k },
  effect: (fn) => fn() || (() => {}),
  shortcuts: { register: (c) => { calls.shortcuts.push(c); return () => {} }, catalog: { getSnapshot: () => [] } },
  slots: { inject: (n, fn) => fn(), register: () => () => {} },
  contextMenus: { register: () => () => {} },
  layout: { panelInfo: { getSnapshot: () => ({ activePanelId: null }) } },
}

const src = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function('require', 'window', 'document', 'sessionStorage', 'requestAnimationFrame', src)(fakeRequire, globalThis, globalThis.document, sessionStorage, globalThis.requestAnimationFrame)
loaded.apply(ctx)

const cmd = calls.shortcuts[0]
console.log('DBG scroller instanceof Element =', scroller instanceof Element)
console.log('DBG conv getAttribute =', conv.getAttribute('data-conversation-session'))
console.log('DBG conv.querySelector =', conv.querySelector('[data-conversation-scroll]') === scroller)
scroller.scrollTop = 620; scroller.scrollHeight = 900; scroller.clientHeight = 200
const res = cmd.resolve({ modal: null, region: 'page', target: null })
console.log('DBG status =', res.status, 'has run =', typeof res.run)
res.run()
await new Promise(r => setTimeout(r, 150))
console.log('DBG store =', [...store.entries()], 'reload =', globalThis.location.reloadCount)
