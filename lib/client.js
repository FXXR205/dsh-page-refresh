;(() => {
  const PLUGIN_ID = 'dsh-page-refresh'
  const NS = 'page-refresh'
  const COMMAND_ID = 'page-refresh.reload'
  const SCROLL_KEY = 'dsh.pageRefresh.scroll.'
  const MENU_TARGET = 'pageRefresh'

  // 页面判定用的 DOM 契约（均来自宿主源码，见 README 的「依据」一节）：
  //   [data-conversation-content]        ConversationContent.tsx:192-200
  //   [data-conversation-scroll]         同文件 204 行（滚动体）
  //   [data-conversation-region="composer"] 同文件 185 行（输入区座位，不属于正文空白）
  //   [data-global-panel]                AppFrame.tsx:48-53（切到全局面板时出现）
  //   [data-rightbar-col]                AppFrame.tsx:60-62（右侧栏列）
  //   [data-sidebar-right-session]       RightbarRoot.tsx:24（右侧栏各会话，未选中带 hidden）
  const CONVERSATION = '[data-conversation-content]'
  const SCROLLER = '[data-conversation-scroll]'
  const COMPOSER = '[data-conversation-region="composer"]'
  const NOT_MAIN_CONVERSATION = '[data-global-panel], [data-rightbar-col], [data-sidebar-right-session]'
  // 这些元素上的右键一律让路（文字另由 caret 位置判定）：链接、控件、媒体、代码块。
  const INTERACTIVE = 'a,button,input,textarea,select,option,label,summary,[contenteditable="true"],[contenteditable=""],[data-context-menu-trigger],img,video,audio,canvas,svg,picture,pre,code,kbd,samp'

  const ZH = { refreshPage: '刷新页面', refreshing: '正在刷新…' }
  const EN = { refreshPage: 'Refresh page', refreshing: 'Refreshing…' }

  const STYLE = [
    '.dsh-pr-button{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;',
    'border:0;border-radius:6px;background:transparent;color:inherit;cursor:pointer;opacity:.65;transition:opacity .12s,background .12s}',
    '.dsh-pr-button:hover:not(:disabled){opacity:1;background:rgba(127,127,127,.14)}',
    '.dsh-pr-button:active:not(:disabled){transform:rotate(-25deg)}',
    '.dsh-pr-button:disabled{opacity:.35;cursor:default}',
    '.dsh-pr-icon{transition:transform .25s ease}',
    '.dsh-pr-spin{display:inline-flex;align-items:center;justify-content:center;animation:dsh-pr-spin .9s linear infinite}',
    '.dsh-pr-button:disabled .dsh-pr-icon{animation:dsh-pr-spin .9s linear infinite}',
    '@keyframes dsh-pr-spin{to{transform:rotate(360deg)}}',
    '.dsh-pr-overlay{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;gap:10px;',
    'background:rgba(0,0,0,.18);backdrop-filter:blur(1px);font:13px/1.4 system-ui,sans-serif;color:#fff;pointer-events:all}',
    '.dsh-pr-spinner{width:18px;height:18px;border-radius:50%;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;',
    'animation:dsh-pr-spin .8s linear infinite}',
  ].join('')

  /** 主对话页的对话正文节点；右侧栏的 embedded 对话与全局面板下的隐藏副本都不算。 */
  function mainConversation() {
    let nodes
    try { nodes = document.querySelectorAll(CONVERSATION) } catch { return null }
    for (const node of nodes) {
      if (!(node instanceof Element)) continue
      if (node.closest(NOT_MAIN_CONVERSATION) !== null) continue
      return node
    }
    return null
  }

  /** 指针下的真实元素：优先用命中测试，拿不到再退回事件目标。 */
  function elementUnderPoint(event) {
    let el = null
    if (typeof document !== 'undefined' && typeof document.elementFromPoint === 'function'
      && typeof event.clientX === 'number' && typeof event.clientY === 'number') {
      try { el = document.elementFromPoint(event.clientX, event.clientY) } catch {}
    }
    if (!el && event.target instanceof Element) el = event.target
    return el instanceof Element ? el : null
  }

  /**
   * 只有落在主对话正文、且该点确实是「完全空白」时才返回坐标。
   * 文字 / 图片 / 链接 / 控件 / 代码块 / 输入区 / 右侧栏 / 有选中文字 —— 一律返回 null（让路）。
   */
  const TEXT_BLOCK = 'p,span,li,ul,ol,h1,h2,h3,h4,h5,h6,blockquote,td,th,dd,dt,figcaption,strong,em,b,i,u,s,small,sub,sup,mark,label,a'

  /** 含文字的消息块判定：自身是文字标签、自身有可见文字、或子树里有文字标签。 */
  function textBearing(el) {
    if (el.closest(TEXT_BLOCK) !== null) return true
    if ((el.textContent || '').replace(/[ \t\r\n]/g, '') !== '') return true
    if (typeof el.querySelector === 'function' && el.querySelector(TEXT_BLOCK) !== null) return true
    return false
  }

  function blankPointAt(event) {
    if (!(typeof event.clientX === 'number' && typeof event.clientY === 'number')) return null
    const node = mainConversation()
    if (node === null) return null
    const el = elementUnderPoint(event)
    if (el === null) return null
    if (el.closest(NOT_MAIN_CONVERSATION) !== null) return null
    if (el.closest(COMPOSER) !== null) return null
    const scroller = node.querySelector(SCROLLER)
    const root = scroller instanceof Element ? scroller : node
    if (!(el === root || root.contains(el))) return null
    if (el.closest(INTERACTIVE) !== null) return null
    try {
      const selection = typeof window !== 'undefined' && typeof window.getSelection === 'function' ? window.getSelection() : null
      if (selection && selection.isCollapsed === false && String(selection) !== '') return null
    } catch {}
    // 方案 A：只有滚动体本身或纯布局容器才算空白；落在含文字的消息块上一律让路。
    if (el !== root && textBearing(el)) return null
    return { x: event.clientX, y: event.clientY, sessionId: node.getAttribute('data-conversation-session') }
  }

  /** 刷新瞬间的状态源：给按钮与遮罩共用，顺便挡住连点。 */
  let refreshing = false
  const listeners = new Set()
  function subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } }
  function snapshot() { return refreshing }
  function publish() { for (const listener of listeners) { try { listener() } catch {} } }

  function installStyles() {
    if (document.querySelector('style[data-page-refresh-style]') !== null) return
    const style = document.createElement('style')
    style.setAttribute('data-page-refresh-style', '')
    style.textContent = STYLE
    document.head.appendChild(style)
  }

  /** 刷新前记下滚动位置；停在底部时不记，交给对话自身的吸底行为。 */
  function saveScroll() {
    restoring = false
    const node = mainConversation()
    if (node === null) return
    const sessionId = node.getAttribute('data-conversation-session')
    const scroller = node.querySelector(SCROLLER)
    if (!sessionId || !(scroller instanceof Element)) return
    const span = scroller.scrollHeight - scroller.clientHeight
    const atBottom = span <= 0 || scroller.scrollTop >= span - 8
    try {
      sessionStorage.setItem(SCROLL_KEY + sessionId, JSON.stringify({ top: scroller.scrollTop, atBottom }))
    } catch {}
  }

  /** 刷新后把滚动位置放回去，直到内容高度够长或超时。 */
  let restoring = true
  function restoreScroll() {
    const started = Date.now()
    const step = () => {
      if (!restoring) return
      const node = mainConversation()
      const sessionId = node === null ? null : node.getAttribute('data-conversation-session')
      if (sessionId) {
        let saved = null
        try { saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY + sessionId) || 'null') } catch {}
        if (saved === null) return
        const scroller = node.querySelector(SCROLLER)
        if (saved.atBottom !== true && typeof saved.top === 'number' && saved.top > 0 && scroller instanceof Element) {
          if (scroller.scrollHeight - scroller.clientHeight >= saved.top - 4) {
            scroller.scrollTop = saved.top
            try { sessionStorage.removeItem(SCROLL_KEY + sessionId) } catch {}
            return
          }
        } else {
          try { sessionStorage.removeItem(SCROLL_KEY + sessionId) } catch {}
          return
        }
      }
      if (Date.now() - started < 6000) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  window.__ModuleLoader__.load({
    id: PLUGIN_ID,
    factory: (require) => {
      const module = { exports: {} }
      const exports = module.exports
      Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

      const loaded = require('react')
      const React = loaded && typeof loaded.createElement === 'function' ? loaded : loaded.default
      const h = React.createElement

      // 宿主设计系统基础件（静态表模块，运行时可 require）。拿不到就整个退回自绘按钮。
      let UI = null
      try { UI = require('@deepseek-ai/dsh-client-ui-primitives') } catch (error) {
        console.error('[dsh-page-refresh] 宿主 UI 基础件不可用，退回自绘按钮', error)
      }

      /** 词典与翻译；注册失败也不影响按钮和快捷键。 */
      let t = (key) => ZH[key] ?? key

      /** 当前键位提示，取自已生效的快捷键目录。 */
      function shortcutHint(catalog) {
        try {
          const row = catalog.find(entry => entry.id === COMMAND_ID)
          if (row && Array.isArray(row.keys) && row.keys.length > 0) return ' (' + row.keys.join(' + ') + ')'
        } catch {}
        return ''
      }

      function useRefreshing() {
        const [value, setValue] = React.useState(snapshot())
        React.useEffect(() => {
          setValue(snapshot())
          return subscribe(() => setValue(snapshot()))
        }, [])
        return value
      }

      /** 兜底图标：宿主图标不可用时才用（手绘 16px，锯齿明显）。 */
      function fallbackIcon() {
        return h('svg', {
          className: 'dsh-pr-icon', width: 16, height: 16, viewBox: '0 0 16 16',
          fill: 'none', stroke: 'currentColor', strokeWidth: 1.5,
          strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false',
        }, h('path', { d: 'M13.5 8a5.5 5.5 0 1 1-1.8-4.1' }), h('path', { d: 'M13.6 2.4v2.6h-2.6' }))
      }

      /** 刷新图标：优先宿主 IconRefreshOutlineRegular，与标题栏其它按钮同一套图形。 */
      function refreshIcon() {
        if (UI && typeof UI.IconRefreshOutlineRegular === 'function') return h(UI.IconRefreshOutlineRegular, null)
        return fallbackIcon()
      }

      exports.inject = ['slots', 'shortcuts', 'contextMenus', 'locale', 'layout']

      exports.apply = function apply(ctx) {
        installStyles()

        try {
          ctx.locale.register(NS, 'zh', ZH)
          ctx.locale.register(NS, 'en', EN)
          const bound = ctx.locale.bind(NS)
          if (typeof bound === 'function') t = (key, params) => bound(key, params)
        } catch (error) {
          console.error('[dsh-page-refresh] 词典注册失败，改用内置中文', error)
        }

        /** 桌面端 registry 会无视 regions 与 modals，判定只能写在这里。 */
        function onConversationPage(context) {
          if (context.modal !== null) return false
          try {
            const panel = ctx.layout.panelInfo.getSnapshot()
            if (panel.activePanelId !== null) return false
          } catch {}
          const node = mainConversation()
          if (node === null) return false
          if (typeof node.checkVisibility === 'function' && node.checkVisibility({ checkVisibilityCSS: true }) === false) return false
          return true
        }

        function requestRefresh() {
          if (refreshing) return
          refreshing = true
          publish()
          saveScroll()
          // 先让遮罩画出来再 reload；后台标签页 rAF 不跑时由定时器兜底。
          let fired = false
          const reload = () => {
            if (fired) return
            fired = true
            try { globalThis.location.reload() } catch (error) { console.error('[dsh-page-refresh] reload 失败', error) }
          }
          if (typeof requestAnimationFrame === 'function') {
            requestAnimationFrame(() => requestAnimationFrame(reload))
            setTimeout(reload, 120)
          } else {
            setTimeout(reload, 0)
          }
        }

        try {
          ctx.effect(() => ctx.shortcuts.register({
            id: COMMAND_ID,
            label: () => t('refreshPage'),
            aliases: ['refresh', 'reload', 'page'],
            defaults: {
              'desktop:windows': { code: 'KeyR', modifiers: ['primary', 'alt'] },
              'desktop:macos': { code: 'KeyR', modifiers: ['primary', 'alt'] },
              'desktop:linux': { code: 'KeyR', modifiers: ['primary', 'alt'] },
              'web:windows': { code: 'KeyR', modifiers: ['primary', 'alt', 'shift'] },
              'web:macos': { code: 'KeyR', modifiers: ['primary', 'alt', 'shift'] },
            },
            regions: ['page', 'editable'],
            modals: [],
            resolve: (context) => onConversationPage(context)
              ? { status: 'handled', run: requestRefresh }
              : { status: 'pass' },
          }), 'dsh-page-refresh: 刷新页面快捷键')
        } catch (error) {
          console.error('[dsh-page-refresh] 快捷键注册失败（按钮与右键菜单仍然可用）', error)
        }

        try {
          ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
            name: 'conversation.session.header.utilities',
            id: 'page-refresh',
            order: 30,
          }, function RefreshButton() {
            const busy = useRefreshing()
            const hint = shortcutHint(ctx.shortcuts.catalog.getSnapshot())
            const label = t('refreshPage')
            const iconNode = h('span', {
              className: busy ? 'dsh-pr-spin' : undefined,
              style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
            }, refreshIcon())
            const common = {
              type: 'button',
              'data-page-refresh-button': '',
              'aria-label': label,
              'aria-busy': busy ? 'true' : undefined,
              disabled: busy,
              onClick: requestRefresh,
            }
            // 与旁边 ⋯ 按钮完全同款：宿主 Button size="sm" + Tooltip。
            if (UI && typeof UI.Button === 'function') {
              const button = h(UI.Button, { ...common, size: 'sm', icon: iconNode })
              if (typeof UI.Tooltip === 'function') {
                return h(UI.Tooltip, { label: label + hint, side: 'bottom', align: 'end', portal: true }, button)
              }
              return button
            }
            return h('button', { ...common, className: 'dsh-pr-button', title: label + hint }, refreshIcon())
          }))
        } catch (error) {
          console.error('[dsh-page-refresh] 头部按钮注册失败', error)
        }

        try {
          ctx.slots.inject('shell.overlay', () => ctx.slots.register({
            name: 'shell.overlay',
            id: 'page-refresh',
          }, function RefreshOverlay() {
            if (!useRefreshing()) return null
            return h('div', {
              className: 'dsh-pr-overlay', 'data-page-refresh-overlay': '', role: 'status', 'aria-live': 'polite',
            }, h('span', { className: 'dsh-pr-spinner', 'aria-hidden': 'true' }), h('span', { className: 'dsh-pr-text' }, t('refreshing')))
          }))
        } catch (error) {
          console.error('[dsh-page-refresh] 遮罩注册失败', error)
        }

        // 菜单项左侧的刷新图标（宿主 contextMenu.icon 槽按 action.icon.key 匹配）。
        try {
          ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
            name: 'contextMenu.icon',
            key: 'page-refresh.action',
          }, function PageRefreshActionIcon() { return refreshIcon() }))
        } catch (error) {
          console.error('[dsh-page-refresh] 菜单图标注册失败', error)
        }

        // 「⋯ 更多操作」里的「刷新页面」（发现性入口，保留）。
        try {
          ctx.effect(() => ctx.contextMenus.register({
            id: 'page-refresh.reload',
            target: 'sessionHeader',
            order: 500,
            resolve: () => [{
              id: 'reload',
              label: t('refreshPage'),
              icon: { key: 'page-refresh.action' },
              separatorBefore: true,
              run: requestRefresh,
            }],
          }), 'dsh-page-refresh: 标题栏更多操作菜单')
        } catch (error) {
          console.error('[dsh-page-refresh] 更多操作菜单注册失败', error)
        }

        // 正文空白处右键：走宿主同一套 DOM 菜单，只一条「刷新页面」+ 键位提示。
        try {
          ctx.effect(() => ctx.contextMenus.register({
            id: 'page-refresh.body',
            target: MENU_TARGET,
            order: 500,
            resolve: () => [{
              id: 'reload',
              label: t('refreshPage'),
              icon: { key: 'page-refresh.action' },
              commandId: COMMAND_ID,
              run: requestRefresh,
            }],
          }), 'dsh-page-refresh: 正文右键菜单')
        } catch (error) {
          console.error('[dsh-page-refresh] 正文右键菜单注册失败', error)
        }

        try {
          ctx.effect(() => {
            if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return () => {}
            const onBodyContextMenu = (event) => {
              if (event.defaultPrevented) return
              const blank = blankPointAt(event)
              if (blank === null) return
              event.preventDefault()
              event.stopPropagation()
              try {
                ctx.contextMenus.open(
                  { kind: MENU_TARGET, value: { sessionId: blank.sessionId || '' } },
                  { x: blank.x, y: blank.y },
                )
              } catch (error) { console.error('[dsh-page-refresh] 打开正文右键菜单失败', error) }
            }
            document.addEventListener('contextmenu', onBodyContextMenu)
            return () => document.removeEventListener('contextmenu', onBodyContextMenu)
          }, 'dsh-page-refresh: 正文右键接管')
        } catch (error) {
          console.error('[dsh-page-refresh] 正文右键接管失败', error)
        }

        restoreScroll()
      }

      return module.exports
    },
  })
})()
