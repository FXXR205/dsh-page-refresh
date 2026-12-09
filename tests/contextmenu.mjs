import { readFileSync } from 'node:fs'

class Element {
  constructor(tag = 'div', opts = {}) {
    this.tagName = tag.toUpperCase()
    this.nodeType = 1
    this.__opts = opts
    this.parentElement = null
    this.children = []
    this.textContent = ''
    this.scrollTop = 0
    this.scrollHeight = 100
    this.clientHeight = 100
  }
  getAttribute(n) { return this.__opts.attrs && Object.prototype.hasOwnProperty.call(this.__opts.attrs, n) ? this.__opts.attrs[n] : null }
  setAttribute(n, v) { this.__opts.attrs = this.__opts.attrs || {}; this.__opts.attrs[n] = v }
  appendChild(c) { this.children.push(c); c.parentElement = this; return c }
  checkVisibility() { return true }
  contains(o) { let p = o; while (p) { if (p === this) return true; p = p.parentElement } return false }
  closest(sel) {
    if (this.__opts.match && this.__opts.match(sel)) return this
    return this.parentElement ? this.parentElement.closest(sel) : null
  }
  querySelector(sel) { return this.__opts.query ? this.__opts.query(sel) : null }
}
globalThis.Element = Element

const body = new Element('div', { attrs: { 'data-conversation-content': '', 'data-conversation-session': 'sess-1' }, match: () => false })
const scroller = new Element('div', { attrs: { 'data-conversation-scroll': '' }, match: () => false })
scroller.parentElement = body
body.__opts.query = (sel) => sel === '[data-conversation-scroll]' ? scroller : null

const hooks = {
  elementAt: () => null,
  caretAt: () => null,
  selection: { isCollapsed: true, toString: () => '' },
}

const store = new Map()
globalThis.window = globalThis
globalThis.getSelection = () => hooks.selection
globalThis.location = { reloadCount: 0, reload() { this.reloadCount += 1 } }
globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0)
const sessionStorage = { getItem: (k) => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }
const listeners = {}
const document = {
  head: new Element('head'),
  activeElement: null,
  addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn) },
  removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter((f) => f !== fn) },
  createElement: (t) => new Element(t),
  querySelector: () => null,
  querySelectorAll: (sel) => sel === '[data-conversation-content]' ? [body] : [],
  elementFromPoint: (x, y) => hooks.elementAt(x, y),
  caretRangeFromPoint: (x, y) => hooks.caretAt(x, y),
}
globalThis.document = document

const React = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Fragment: 'f',
  useState: (i) => [typeof i === 'function' ? i() : i, () => {}],
  useEffect: () => {},
  useSyncExternalStore: () => undefined,
}
function HostButton(props) { return { type: HostButton, props, children: props.children } }
function HostTooltip(props) { return { type: HostTooltip, props, children: props.children } }
function HostIcon() { return { type: HostIcon, props: {} } }
const prim = { Button: HostButton, Tooltip: HostTooltip, IconRefreshOutlineRegular: HostIcon }
const fakeRequire = (n) => {
  if (n === 'react') return React
  if (n === '@deepseek-ai/dsh-client-ui-primitives') return prim
  throw new Error('unexpected require: ' + n)
}

let loaded = null
globalThis.window.__ModuleLoader__ = { load({ factory }) { loaded = factory(fakeRequire) } }
const contributions = []
const opens = []
const slotRegs = []
const ctx = {
  locale: { register: () => () => {}, bind: () => (k) => ({ refreshPage: '刷新页面', refreshing: '正在刷新…' })[k] ?? k },
  effect: (fn) => { const cleanup = fn(); return typeof cleanup === 'function' ? cleanup : () => {} },
  shortcuts: { register: () => () => {}, catalog: { getSnapshot: () => [{ id: 'page-refresh.reload', keys: ['Ctrl', 'Alt', 'R'] }] } },
  slots: { inject: (n, fn) => fn(), register: (opts) => { slotRegs.push(opts); return () => {} } },
  contextMenus: {
    register: (entry) => { contributions.push(entry); return () => {} },
    open: (target, point) => { opens.push({ target, point }) },
    close: () => {},
  },
  layout: { panelInfo: { getSnapshot: () => ({ activePanelId: null }) } },
}

const src = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
new Function('require', 'window', 'document', 'sessionStorage', 'requestAnimationFrame', 'getSelection', src)(
  fakeRequire, globalThis, document, sessionStorage, globalThis.requestAnimationFrame, globalThis.getSelection)
loaded.apply(ctx)

const failures = []
const check = (cond, label) => { if (!cond) failures.push(label) }

// 1) 两个菜单贡献都在：⋯ 菜单 + 正文右键
const header = contributions.find((c) => c.target === 'sessionHeader')
const bodyContrib = contributions.find((c) => c.target === 'pageRefresh')
check(header !== undefined, 'missing sessionHeader contribution')
check(bodyContrib !== undefined, 'missing pageRefresh contribution')
check(bodyContrib !== undefined && bodyContrib.id !== header.id, 'contribution ids should differ per target')

// 2) 正文贡献的 action 带 commandId（右侧显示键位）
const actions = bodyContrib.resolve({})
check(actions.length === 1, 'pageRefresh should yield exactly one action')
check(actions[0].id === 'reload', 'action id should be reload')
check(actions[0].commandId === 'page-refresh.reload', 'action must carry commandId for shortcut hint')
check(typeof actions[0].run === 'function', 'action must expose run')
check(actions[0].icon && actions[0].icon.key === 'page-refresh.action', 'action must carry icon.key for menu icon')
check(slotRegs.some((s) => s.name === 'contextMenu.icon' && s.key === 'page-refresh.action'), 'contextMenu.icon slot must be registered with matching key')

// 3) 抓取 document 上的 contextmenu 处理器
const handler = (listeners['contextmenu'] || [])[0]
check(typeof handler === 'function', 'contextmenu listener was not installed')

const gap = new Element('div', { match: () => false })
gap.parentElement = scroller
const fire = (opts = {}) => {
  const ev = { clientX: 11, clientY: 22, defaultPrevented: false, target: opts.target ?? gap,
    preventDefault() { this.defaultPrevented = true }, stopPropagation() {} }
  handler(ev)
  return ev
}
const reset = () => { opens.length = 0; hooks.elementAt = () => gap; hooks.caretAt = () => null; hooks.selection = { isCollapsed: true, toString: () => '' } }

// 4) 空白处：开菜单 + preventDefault
reset()
let ev = fire()
check(opens.length === 1, 'blank point should open menu once')
check(opens.length === 1 && opens[0].target.kind === 'pageRefresh', 'open target kind should be pageRefresh')
check(opens.length === 1 && opens[0].target.value.sessionId === 'sess-1', 'open target should carry sessionId')
check(opens.length === 1 && opens[0].point.x === 11 && opens[0].point.y === 22, 'open point should equal pointer coords')
check(ev.defaultPrevented === true, 'blank point should preventDefault to suppress native menu')

// 5) 文字块上：也接管（方案 B 宽松；普通文字不再是让路条件）
reset(); const txt = new Element('p', { match: (sel) => sel.split(',').map((s) => s.trim()).includes('p') }); txt.textContent = '你好'; txt.parentElement = scroller; hooks.elementAt = () => txt
fire(); check(opens.length === 1, 'plain text block should open under plan B')

// 5b) 吸附不误判：命中纯布局空白、即便 caret 吸附到最近文字，也应弹出
reset(); hooks.caretAt = () => ({ startContainer: { nodeType: 3, textContent: '你好' } })
fire(); check(opens.length === 1, 'pure-layout blank with nearby caret text must still open (no caret snapping)')

// 6) 代码块 pre 上：不开
reset(); const pre = new Element('pre', { match: (sel) => sel.includes('pre') }); pre.parentElement = scroller; hooks.elementAt = () => pre
fire(); check(opens.length === 0, 'code block point must not open')

// 7) 输入区（composer）里：不开
reset(); const composer = new Element('div', { match: (sel) => sel === '[data-conversation-region="composer"]' }); composer.parentElement = scroller; hooks.elementAt = () => composer
fire(); check(opens.length === 0, 'composer point must not open')

// 8) 右侧栏/全局面板：不开
reset(); const side = new Element('div', { match: (sel) => sel.includes('data-global-panel') }); side.parentElement = scroller; hooks.elementAt = () => side
fire(); check(opens.length === 0, 'right sidebar point must not open')

// 9) 有选中文字：不开
reset(); hooks.selection = { isCollapsed: false, toString: () => 'abc' }
fire(); check(opens.length === 0, 'point with selection must not open')

// 10) 不在主对话滚动体内：不开
reset(); const outside = new Element('div'); outside.parentElement = null; hooks.elementAt = () => outside
fire(); check(opens.length === 0, 'element outside scroller must not open')

// 11) 事件已被别人 preventDefault：不开
reset(); handler({ clientX: 1, clientY: 2, defaultPrevented: true, target: gap, preventDefault() {}, stopPropagation() {} })
check(opens.length === 0, 'already-prevented event must not open')

if (failures.length > 0) {
  console.log('FAIL')
  for (const f of failures) console.log('  ' + f)
  process.exit(1)
}
console.log('context-menu: all checks passed (plan B: blank+text open; code/composer/sidebar/selection/outside/prevented skipped)')
