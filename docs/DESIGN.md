# 设计原理与边界

本文记录实现依据，方便维护与二次开发。

## 1. 为什么需要它（技术视角）

DSH 自带的刷新入口有两个限制：

- 生产版桌面端没有 role 为 reload 的菜单项（只在 development 分支里加），Windows 菜单更被压缩到只剩 devtools + F12。
- 内置的 page.refresh 命令只刷新右侧栏聚焦的页面；在主对话页调用会返回 blocked，且原因在 registry/dom 层被吞掉，表现就是「按了没反应」。

而刷新动作本身没有门槛——插件市场的横幅、设置页的 HostReleasePrompt 都是直接 location.reload()。

## 2. 页面判定（resolve 三层）

桌面端 registry 对 Windows/macOS 置 priority = true，regions/modals 两道闸门被跳过，所以「只在对话页」只能写进 resolve：

1. context.modal !== null → pass。modalSelector 实际值含 [role="menu"]，即右键菜单打开时快捷键自然让路。
2. layout.panelInfo.activePanelId !== null → pass（正显示全局面板：插件管理、设置页等）。
3. DOM 兜底：存在 [data-conversation-content] 且其 closest([data-global-panel], [data-rightbar-col], [data-sidebar-right-session]) 为 null。右侧栏子代理对话复用同一组件也带这些标记，必须排除。

返回 pass 而非 blocked，避免吞掉别人想用的键。

## 3. 正文右键判据（方案 B）

在主对话正文滚动体 [data-conversation-scroll] 内，只要该点不落在以下元素上就接管：

- 交互/媒体元素：a / button / input / textarea / select / option / label / summary / [contenteditable] / [data-context-menu-trigger] / img / video / audio / canvas / svg / picture / pre / code / kbd / samp；
- 输入区座位 [data-conversation-region="composer"]；
- 右侧栏 / 全局面板 / 滚动体外；
- 存在选中文字（getSelection() 非折叠）。

命中后用 contextMenus.open({ kind:'pageRefresh', value:{ sessionId } }, { x, y }) 弹出宿主同一套 DOM 菜单，视觉/键位/悬停/键盘导航与「⋯ 更多操作」一致。

注意：早期版本曾用 document.caretRangeFromPoint 判断「是否在文字上」，但它会把光标吸附到最近一行文字，导致文字旁边/块间的空白被误判为「在文字上」，因此已弃用；现改为基于 elementFromPoint 的元素判定。

## 4. 键位怎么定

- page.refresh 的 Web 默认值正好是 primary+alt+KeyR，而注册校验会遍历全部 runtime×platform，任一平台重叠就整个 register 抛冲突。故 Web 侧用 primary+alt+shift（三修饰键），既避冲突又满足 Web 白名单。
- 桌面端 primary+alt+KeyR 全表空着；重叠判定要求修饰键集合完全相同才算撞，故与 page.refresh 的 primary+KeyR 不冲突。

## 5. 宿主 DOM 契约

- [data-conversation-content]：对话正文
- [data-conversation-scroll]：滚动体
- [data-conversation-region="composer"]：输入区座位
- [data-global-panel] / [data-rightbar-col] / [data-sidebar-right-session]：需排除的区域

## 6. 测试

tests/ 下七组 Node 检查（无需浏览器）：bindings（键位合法性）、manifest（client 声明识别）、run（apply 全链路 + resolve 三分支）、render（按钮/遮罩渲染）、contextmenu（右键判据）、restore（滚动恢复）、debug（刷新前写入滚动位置）。
