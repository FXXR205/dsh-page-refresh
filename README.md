# dsh-page-refresh

给 DSH Web 界面一个**随时可按**的「刷新页面」入口。

## 为什么需要它

DSH 本身的刷新入口有两个限制：

- 生产版桌面端没有 `role: "reload"` 的菜单项（`lib/main.js:21343-21353` 只在 development 分支里加），Windows 的菜单更被压成只剩 devtools + F12。
- 内置的 `page.refresh` 命令（`dsh-client-ui-sidebar-right/src/client/shortcuts.ts:67-99`）只刷新右侧栏聚焦的页面；在主对话页调用会返回 `blocked`，而且这个原因会被 `registry.ts:163-180` + `dom.ts:94` 丢掉，表现就是「按了没反应」。

而刷新动作本身没有任何门槛——插件市场的横幅、设置页的 HostReleasePrompt 都是直接 `globalThis.location.reload()`。

## 装了什么

| 入口 | 位置 | 生效条件 |
| --- | --- | --- |
| 快捷键 | 桌面端 `Ctrl+Alt+R`（macOS ⌘⌥R）；Web 端 `Ctrl+Alt+Shift+R` | 仅主对话页 |
| 头部按钮 | 对话标题栏右侧 utilities | 仅主对话页 |
| ⋯ 更多操作 | 对话标题栏 ⋯ 菜单 → 「刷新页面」 | 仅主对话页 |
| 正文右键 | 对话正文**空白处**右键 → 「刷新页面」 | 仅主对话页，且该处不是文字 / 图片 / 链接 / 代码 / 输入区 |

刷新前记录对话滚动位置，刷新后放回原处；停在底部时不记录，交给对话自身的吸底行为。草稿本来由核心持久化（`localStorage['dsh.conversation.<sessionId>']`），本插件不碰。

## 页面判定（为什么不是「有对话就算」）

`dsh-client-shortcuts/src/client/registry.ts:163` 对 Windows/macOS 桌面端置 `priority = true`，于是 regions 与 modals 两道闸门都被跳过——判定只能写进 resolve。三层：

1. `context.modal !== null` → 让路。`modalSelector` 实际值（从 `dsh-web-frontend` bundle 挖出）是 `'[role="dialog"][aria-modal="true"], [role="menu"]'`，也就是**右键菜单也算模态**。
2. `ctx.layout.panelInfo.getSnapshot().activePanelId !== null` → 让路（主面板正显示全局面板：插件管理、设置页等）。
3. DOM 兜底：存在 `[data-conversation-content]` 且它 `closest('[data-global-panel], [data-rightbar-col], [data-sidebar-right-session]')` 为 null。右侧栏的子代理聊天用 `variant: 'embedded'` 复用同一个组件，也带这个标记，必须排除。

返回 `{ status: 'pass' }` 而不是 `blocked`，避免吞掉别人也想用的键。

### 正文空白处右键的判定

正文右键只在**主对话正文的完全空白处**接管，其余一律让路（保持各自原有菜单/行为）：

1. 命中测试 `document.elementFromPoint(x, y)` 拿光标正下方的真实元素；不在主对话滚动体 `[data-conversation-scroll]` 内就让路（标题行、右侧栏子代理对话、全局面板都不算）。
2. 落点或祖先命中 `a / button / input / textarea / select / label / [contenteditable] / img / video / audio / canvas / svg / pre / code` 就让路（链接、控件、媒体、代码块不接管）。
3. 落在输入区座位 `[data-conversation-region="composer"]` 内就让路。
4. 有选中文字（`window.getSelection()` 非折叠）就让路，把原生「复制」让出来。
5. 除链接/按钮/输入框/图片视频/代码块等交互与媒体元素、以及有选中文字外，正文里**普通文字段落、块间空白都接管**（方案 B，宽松；只排除右侧栏/全局面板/输入区/滚动体外）。这里不用 `caretRangeFromPoint` 吸附判据——它会把光标吸到最近一行文字（v0.2.2）。
6. 事件已被别人 `preventDefault()`（图片/文件引用/代码块/交付物/面包屑的 `getTriggerProps`）就让路。

命中空白后用 `ctx.contextMenus.open({ kind: 'pageRefresh', value: { sessionId } }, { x, y })` 弹出宿主同一套 DOM 菜单（`dsh-client-ui-context-menu` 的共享弹层），所以视觉、键位提示、悬停、键盘导航都与「⋯ 更多操作」一致。

## 键位怎么定的

`page.refresh` 的 Web 默认值正好是 `primary+alt+KeyR`，而注册校验会遍历**全部 runtime×platform**（`registry.ts:88-103`），任一平台重叠就整个 register 抛 `Conflicting shortcut defaults`。所以 Web 侧加 `shift` 变三修饰键：既避开冲突，又满足 `isWebBindingAllowed` 的「≥3 修饰键」白名单（Web 下 1~2 修饰键几乎全禁）。

桌面侧的 `primary+alt+KeyR` 全表空着；`overlappingBindings`（`protocol.js:278-282`）要求修饰键集合完全相同才算撞，所以与 `page.refresh` 的 `primary+KeyR` 不冲突。

## 验证

`tests/` 里是七组可重跑的检查，全部跑在 Node 里（不需要浏览器）：

```
node tests/all.mjs
```

| 检查 | 验的是什么 |
| --- | --- |
| `bindings.mjs` | 用宿主**原样抽出**的 `shortcuts/lib/protocol.js`（`tests/fixtures/`）跑 `bindingIssue` / `isWebBindingAllowed` / `overlappingBindings`，确认五个平台的默认键既不撞保留键、也不撞 `page.refresh`；并带三条反证 |
| `manifest.mjs` | 复刻 `client-modules` 的 `resolveMeta` 判定：`dsh.client.platform === 'web'`、`exports['./client']` 可解析、entry id 与包名一致、宿主半侧可 import |
| `run.mjs` | apply 全链路：快捷键命令、默认键、regions/modals、resolve 三分支（主对话页 handled / 模态 pass / 全局面板 pass）、头部按钮、遮罩、⋯ 菜单与正文右键两处贡献 |
| `render.mjs` | 头部按钮走宿主 `Button` / `Tooltip` / `IconRefreshOutlineRegular`，及遮罩输出（aria-label、disabled、点击后 reload 只触发一次） |
| `contextmenu.mjs` | 正文右键空白判定：空白处开菜单并 preventDefault；文字 / 代码块 / 输入区 / 右侧栏 / 有选中 / 滚动体外 / 已 preventDefault 一律不开 |
| `restore.mjs` | 刷新后滚动位置恢复；停在底部时不恢复并清空记录 |
| `debug.mjs` | 刷新前的滚动位置写入 |

另外在真实的 `dsh web`（临时 web profile）上确认过：boot HTML 的预加载组合里出现了 `dsh-page-refresh/client.js`，说明 `client-modules` 已把本包识别成 client row。

## 已知边界

- **要重启 DSH 才生效**。新装的插件半区进不了已经跑起来的那个进程；`dsh-client-modules` 的 README 也把「替换 bootstrap 需要刷新页面」写成硬边界。
- 正文右键只在「完全空白」处生效：文字、图片、链接、代码块、输入区、右侧栏子代理对话一律不接管，保持各自原有行为。
- 快捷键在 `editable` 区域也放行（聊天框里也能按），这是刻意的；模态打开时一律让路。
- 刷新会丢掉的只有运行中的瞬时状态（未提交的流式输出、面板滚动位置等）。对话正文的草稿由核心持久化，不受影响。

## 安装

```
dsh plugin --profile desktop add link:<本目录绝对路径>
```

然后在生成出来的 `cordis.patch.yml` 里确认已插入本插件，重启 DSH 生效。

## 更新记录

- **v0.2.2（2026-12-09）**：正文右键判定切换为**方案 B（宽松）**——除交互/媒体元素与选中文字外，正文普通文字与空白处都接管（v0.2.1 的 A 太严、老爹实测「点哪都没反应」）。
- **v0.2.1（2026-12-09）**：正文右键「空白」判定改为严格方案 A（`elementFromPoint` 落在滚动体/纯布局容器才弹，落在含文字消息块一律让路，根治 caret 吸附误判）；「刷新页面」菜单项补上刷新图标（宿主 `contextMenu.icon` 槽 + `action.icon.key`）。
- **v0.2.0（2026-12-08）**：头部按钮改用宿主 `Button`/`Tooltip`/`IconRefreshOutlineRegular`；新增正文空白处右键；「右键菜单」文案更正为「⋯ 更多操作」。