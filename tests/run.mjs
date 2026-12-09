import { readFileSync } from 'node:fs'

const calls = { shortcuts: [], slots: [], contextMenus: [], locale: [], effects: [] }

class Element {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = tag.toUpperCase()
    this.attrs = attrs
    this.children = []
    this.parentElement = null
    this.scrollTop = 0
    this.scrollHeight = 100
    this.clientHeight = 100
    this.textContent = ''
  }
  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null }
  setAttribute(name, value) { this.attrs[name] = value }
  closest() { return null }
  querySelector(sel) { return this.__scroller && sel === '[data-conversation-scroll]' ? this.__scroller : null }
  appendChild(child) { this.children.push(child); child.parentElement = this; return child }
  checkVisibility() { return true }
  matches() { return false }
}
globalThis.Element = Element

const head = new Element('head')
const scroller = new Element('div')
scroller.scrollTop = 0
const conv = new Element('div', { 'data-conversation-content': '', 'data-conversation-session': 'sess-1' })
conv.__scroller = scroller

const store = new Map()
const layoutState = { activePanelId: null }

globalThis.window = globalThis
globalThis.location = { reloadCount: 0, reload() { this.reloadCount += 1 } }
globalThis.requestAnimationFrame = (fn) => { const id = setTimeout(() => fn(0), 0); return id }
globalThis.sessionStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}
globalThis.document = {
  head,
  activeElement: null,
  querySelector(sel) { return null },
  querySelectorAll(sel) { return sel === '[data-conversation-content]' ? [conv] : [] },
  createElement: (tag) => new Element(tag),
  addEventListener() {},
}

const React = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  Fragment: 'fragment',
  useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
  useEffect: () => {},
  useSyncExternalStore: () => undefined,
}
function fakeRequire(name) {
  if (name === 'react') return React
  if (name === 'react/jsx-runtime') return { jsx: React.createElement, jsxs: React.createElement }
  throw new Error('unexpected require: ' + name)
}

let loadedModule = null
globalThis.window.__ModuleLoader__ = { load({ id, factory }) { loadedModule = { id, module: factory(fakeRequire) } } }

const ctx = {
  locale: {
    register(ns, lang, dict) { calls.locale.push({ ns, lang, keys: Object.keys(dict) }); return () => {} },
    bind(ns) { return (key) => (key === 'refreshPage' ? '刷新页面' : key === 'refreshing' ? '正在刷新…' : key) },
  },
  effect(fn, label) { calls.effects.push(label); return fn() || (() => {}) },
  shortcuts: {
    register(command) { calls.shortcuts.push(command); return () => {} },
    catalog: { getSnapshot: () => [{ id: 'page-refresh.reload', keys: ['Ctrl', 'Alt', 'R'] }] },
  },
  slots: {
    inject(name, fn) { calls.slots.push(name); return fn() },
    register(entry, component) { return () => {} },
  },
  contextMenus: { register(entry) { calls.contextMenus.push(entry); return () => {} } },
  layout: { panelInfo: { getSnapshot: () => ({ ...layoutState }) } },
}

const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function('require', 'window', 'document', 'sessionStorage', 'requestAnimationFrame', source)(
  fakeRequire, globalThis, globalThis.document, globalThis.sessionStorage, globalThis.requestAnimationFrame)

if (loadedModule === null) throw new Error('module loader was never called')
const mod = loadedModule.module
if (typeof mod.apply !== 'function') throw new Error('exports.apply missing')
if (!Array.isArray(mod.inject)) throw new Error('exports.inject missing')

mod.apply(ctx)

const out = []
const cmd = calls.shortcuts[0]
out.push('plugin id = ' + loadedModule.id)
out.push('inject = ' + mod.inject.join(', '))
out.push('locale dicts = ' + JSON.stringify(calls.locale))
out.push('effects = ' + JSON.stringify(calls.effects))
out.push('slot injections = ' + JSON.stringify(calls.slots))
out.push('context menus = ' + calls.contextMenus.map(m => m.target + '/' + m.id).join(', '))
out.push('shortcut id = ' + (cmd && cmd.id))
out.push('defaults = ' + JSON.stringify(cmd && cmd.defaults))
out.push('regions = ' + JSON.stringify(cmd && cmd.regions) + ', modals = ' + JSON.stringify(cmd && cmd.modals))

out.push('resolve(main conversation) = ' + cmd.resolve({ modal: null, region: 'page', target: null }).status)
out.push('resolve(modal open) = ' + cmd.resolve({ modal: 'settings', region: 'page', target: null }).status)
layoutState.activePanelId = 'plugin-manager'
out.push('resolve(global panel) = ' + cmd.resolve({ modal: null, region: 'page', target: null }).status)
layoutState.activePanelId = null

out.push('header button component = ' + (typeof calls.slots.length))
out.push('menu actions = ' + JSON.stringify(calls.contextMenus[0].resolve({}).map(a => a.id + ':' + a.label)))

scroller.scrollTop = 620
scroller.scrollHeight = 900
scroller.clientHeight = 200
const handled = cmd.resolve({ modal: null, region: 'page', target: null })
handled.run()
await new Promise((resolve) => setTimeout(resolve, 120))
out.push('saved scroll = ' + store.get('dsh.pageRefresh.scroll.sess-1'))
out.push('reload count = ' + globalThis.location.reloadCount)

console.log(out.join('\n'))
