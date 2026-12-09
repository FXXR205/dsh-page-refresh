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

const store = new Map()
store.set('dsh.pageRefresh.scroll.sess-1', JSON.stringify({ top: 480, atBottom: false }))
const scroller = new Element('div')
scroller.scrollTop = 0
scroller.scrollHeight = 2000
scroller.clientHeight = 600
const conv = new Element('div', { 'data-conversation-content': '', 'data-conversation-session': 'sess-1' })
conv.__scroller = scroller

globalThis.window = globalThis
globalThis.location = { reload() {} }
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0)
const sessionStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
const document = {
  head: new Element('head'), activeElement: null,
  querySelector() { return null },
  querySelectorAll(sel) { return sel === '[data-conversation-content]' ? [conv] : [] },
  createElement: (t) => new Element(t),
  addEventListener() {},
}
const React = { createElement: (t, p, ...c) => ({ t, p, c }), Fragment: 'f', useState: (i) => [typeof i === 'function' ? i() : i, () => {}], useEffect: () => {}, useSyncExternalStore: () => undefined }
const fakeRequire = (n) => { if (n === 'react') return React; throw new Error(n) }
let loaded = null
globalThis.window.__ModuleLoader__ = { load({ factory }) { loaded = factory(fakeRequire) } }
const ctx = {
  locale: { register: () => () => {}, bind: () => (k) => k },
  effect: (fn) => fn() || (() => {}),
  shortcuts: { register: () => () => {}, catalog: { getSnapshot: () => [] } },
  slots: { inject: (n, fn) => fn(), register: () => () => {} },
  contextMenus: { register: () => () => {} },
  layout: { panelInfo: { getSnapshot: () => ({ activePanelId: null }) } },
}

const src = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function('require', 'window', 'document', 'sessionStorage', 'requestAnimationFrame', src)(fakeRequire, globalThis, document, sessionStorage, globalThis.requestAnimationFrame)
loaded.apply(ctx)
await new Promise(r => setTimeout(r, 120))
console.log('restored scrollTop =', scroller.scrollTop)
console.log('storage after restore =', JSON.stringify([...store.entries()]))

// atBottom 情况不应恢复
const store2 = new Map()
store2.set('dsh.pageRefresh.scroll.sess-2', JSON.stringify({ top: 900, atBottom: true }))
sessionStorage.getItem = (k) => (store2.has(k) ? store2.get(k) : null)
sessionStorage.removeItem = (k) => store2.delete(k)
const conv2 = new Element('div', { 'data-conversation-content': '', 'data-conversation-session': 'sess-2' })
const scroller2 = new Element('div')
scroller2.scrollTop = 0
conv2.__scroller = scroller2
document.querySelectorAll = (sel) => sel === '[data-conversation-content]' ? [conv2] : []
store.clear()
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0)
const src2 = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function('require', 'window', 'document', 'sessionStorage', 'requestAnimationFrame', src2)(fakeRequire, globalThis, document, sessionStorage, globalThis.requestAnimationFrame)
loaded.apply(ctx)
await new Promise(r => setTimeout(r, 120))
console.log('atBottom keeps scrollTop =', scroller2.scrollTop, 'cleared =', store2.has('dsh.pageRefresh.scroll.sess-2') === false)
