# SNAPSHOT

- 快照时间：2026-12-09 12:40（Asia/Shanghai）
- tag：v0.2.1-page-refresh-20261209
- 项目：dsh-page-refresh —— DSH Web GUI「刷新页面」插件（当前 0.2.1）
- 包含：README.md、package.json、cordis.patch.yml、lib/（client.js、index.js）、tests/（7 组测试 + fixtures）、SNAPSHOT.md、交接文档.md
- 不含：交接包-*.zip（打包件）、.tmp/（含本地 token，已排除）、tmpkeys/ 与 .ssh/（本机密钥）、fix-hosts-steampp.ps1、node_modules
- 安装：`dsh plugin --profile desktop add link:<本目录>`
- 测试：`node tests/all.mjs`（7 组）。注：本机沙箱里 all.mjs 自 spawn 会 EPERM，可逐个 `node tests/<file>.mjs` 验证
- 回档：`git clone git@ssh.github.com:FXXR205/dsh-page-refresh.git && git checkout v0.2.1-page-refresh-20261209`
- 现状：v0.2.1 —— 修复 v0.2.0 遗留两问题：①正文右键空白判定改为严格方案 A（不再 caret 吸附误判）；②菜单项补刷新图标。

