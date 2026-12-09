import { readFileSync } from 'node:fs'

class Element {
  constructor(tag = 'div', attrs = {}) {
    this.tagName = tag.toUpperCase(); this.attrs = attrs; this.children = []
    this.scrollTop = 0; this.scrollHeight = 100; this.clientHeight = 100; this.textContent = ''
  }
  getAttribute(n) { return Object.prototype.hasOwnProperty.call(this.attrs, n) ? this.attrs[n] : null }
  setAttribute(n, v) { this.attrs[n] = v }
  closest() { return null }
  querySelector() { return null }
  appendChild(c) { this.children.push(c); return c }
  checkVisibility() { return true }
}
globalThis.Element = Element
const store = new Map()
globalThis.window = globalThis
globalThis.location = { reloadCount: 0, reload() { this.reloadCount += 1 } }
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0)
const sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
const document = {
  head: new Element('head'),
  querySelectorAll: () => [],
  querySelector: () => null,
  createElement: (t) => new Element(t),
}
const React = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Fragment: 'f', useState: (i) => [typeof i === 'function' ? i() : i, () => {}], useEffect: () => {}, useSyncExternalStore: () => undefined,
}
function HostButton(props) { return { type: HostButton, props, children: props.children ?? [] } }
function HostTooltip(props) { return { type: HostTooltip, props, children: props.children ?? [] } }
function HostIcon() { return { type: HostIcon, props: {} } }
const prim = { Button: HostButton, Tooltip: HostTooltip, IconRefreshOutlineRegular: HostIcon }
const fakeRequire = (n) => {
  if (n === 'react') return React
  if (n === '@deepseek-ai/dsh-client-ui-primitives') return prim
  throw new Error(n)
}

const components = {}
const ctx = {
  locale: { register: () => () => {}, bind: () => (k) => ({ refreshPage: '刷新页面', refreshing: '正在刷新…' })[k] ?? k },
  effect: (fn) => fn() || (() => {}),
  shortcuts: { register: () => () => {}, catalog: { getSnapshot: () => [{ id: 'page-refresh.reload', keys: ['Ctrl', 'Alt', 'R'] }] } },
  slots: { inject: (name, fn) => fn(), register: (entry, component) => { components[entry.name] = component; return () => {} } },
  contextMenus: { register: () => () => {}, open: () => {}, close: () => {} },
  layout: { panelInfo: { getSnapshot: () => ({ activePanelId: null }) } },
}
let loaded = null
globalThis.window.__ModuleLoader__ = { load({ factory }) { loaded = factory(fakeRequire) } }
const src = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function('require', 'window', 'document', 'sessionStorage', 'requestAnimationFrame', src)(fakeRequire, globalThis, document, sessionStorage, globalThis.requestAnimationFrame)
loaded.apply(ctx)

const failures = []
const check = (cond, label) => { if (!cond) failures.push(label) }

const tip = components['conversation.session.header.utilities']({})
check(tip.type === HostTooltip, 'header button should be wrapped in host Tooltip')
const button = tip.children[0]
check(button && button.type === HostButton, 'inner control should be host Button')
check(button && button.props['aria-label'] === '刷新页面', 'aria-label should be localized')
check(button && typeof button.props.onClick === 'function', 'button should have onClick')
check(button && button.props.disabled === false, 'button should be enabled when idle')
const iconNode = button && button.props.icon
check(iconNode && iconNode.children && iconNode.children[0] && iconNode.children[0].type === HostIcon,
  'button should use host IconRefreshOutlineRegular')

button.props.onClick()
await new Promise((r) => setTimeout(r, 80))
check(components['shell.overlay']({}) !== null, 'overlay should render while refreshing')
check(globalThis.location.reloadCount === 1, 'reload should fire exactly once')

if (failures.length > 0) {
  console.log('FAIL')
  for (const f of failures) console.log('  ' + f)
  process.exit(1)
}
console.log('render: host Button + Tooltip + IconRefreshOutlineRegular, overlay + single reload OK')
