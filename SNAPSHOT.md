# SNAPSHOT

- 快照时间：2026-12-09 12:45（Asia/Shanghai）
- tag：v0.2.2-page-refresh-20261209
- 项目：dsh-page-refresh —— DSH Web GUI「刷新页面」插件（当前 0.2.2）
- 包含：README.md、package.json、cordis.patch.yml、lib/（client.js、index.js）、tests/（7 组测试 + fixtures）、SNAPSHOT.md、交接文档.md
- 不含：交接包-*.zip（打包件）、.tmp/（含本地 token，已排除）、tmpkeys/ 与 .ssh/（本机密钥）、fix-hosts-steampp.ps1、node_modules
- 安装：`dsh plugin --profile desktop add link:<本目录>`
- 测试：`node tests/all.mjs`（7 组）。注：本机沙箱里 all.mjs 自 spawn 会 EPERM，可逐个 `node tests/<file>.mjs` 验证
- 回档：`git clone git@ssh.github.com:FXXR205/dsh-page-refresh.git && git checkout v0.2.2-page-refresh-20261209`
- 现状：v0.2.2 —— 正文右键判定切换为**方案 B（宽松）**（普通文字/空白都接管，仅排除交互与媒体元素、输入区、右侧栏、选中文字）；v0.2.1 的菜单图标、头部按钮等保留。

